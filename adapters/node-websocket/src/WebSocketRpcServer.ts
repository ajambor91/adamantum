import { InFlightLimiter } from './InFlightLimiter.js';
import { once } from 'node:events';
import { WebSocketServer } from 'ws';
import type { DispatchEndpoint } from '@adamantum/core';
import { ConfigurationError } from '@adamantum/core';
import { PeerConfig } from './PeerConfig.js';
import type { PeerOptions } from './PeerOptions.js';
import { WebSocketDefaults } from './WebSocketDefaults.js';
import { WebSocketPeer } from './WebSocketPeer.js';
export class WebSocketRpcServer {
  readonly #admission: InFlightLimiter;
  readonly #peers = new Set<WebSocketPeer>();
  #server: WebSocketServer | undefined;
  readonly config: PeerConfig;
  constructor(readonly binding: string, readonly receiver: DispatchEndpoint, readonly options: PeerOptions = {}, readonly onPeer?: (peer: WebSocketPeer) => void) {
    this.config = new PeerConfig(options);
    this.#admission = new InFlightLimiter(this.config.maxInFlight * WebSocketDefaults.MaxPeers);
    if (!binding || typeof receiver?.dispatch !== 'function') throw new ConfigurationError('Invalid WS receiver');
  }
  async start(): Promise<string> {
    if (this.#server) throw new ConfigurationError('WS listener already started');
    const server = new WebSocketServer({host:WebSocketDefaults.Host,port:0,path:WebSocketDefaults.Path,perMessageDeflate:false,maxPayload:this.config.limits.maxMessageBytes,
      verifyClient:(info: {origin: string})=>!info.origin });
    this.#server = server;
    server.on('connection',socket=>{
      if (this.#peers.size >= WebSocketDefaults.MaxPeers) { socket.terminate();return; }
      const peer = new WebSocketPeer(socket,this.binding,this.receiver,this.config,undefined,this.#admission);
      this.#peers.add(peer);socket.on('close',()=>this.#peers.delete(peer));
      try { this.onPeer?.(peer); } catch { peer.close(); }
    });
    await once(server,'listening');
    const address = server.address();if (!address || typeof address === 'string') throw new ConfigurationError('WS address unavailable');
    return `ws://${WebSocketDefaults.Host}:${address.port}${WebSocketDefaults.Path}`;
  }
  async close(): Promise<void> {
    const server = this.#server;if (!server) return;
    this.#server = undefined;for (const peer of this.#peers) peer.close();this.#peers.clear();
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
