import { InFlightLimiter } from './InFlightLimiter.js';
import { once } from 'node:events';
import WebSocket from 'ws';
import type { RawData } from 'ws';
import { AbstractTransport, EnvelopeValidator, JsonMessageCodec, Request, MessageType, TransportError, DeadlineExceededError, ConfigurationError, UnsupportedCapabilityError, createResponse, ErrorCode } from '@adamantum/core';
import type { DispatchEndpoint, RequestMessage, ResponseMessage } from '@adamantum/core';
import { LoopbackPeerAddress } from './LoopbackPeerAddress.js';
import { PeerConfig } from './PeerConfig.js';
import type { PeerOptions } from './PeerOptions.js';
import { PendingRequestRegistry } from './PendingRequestRegistry.js';
/** Both directions use the same bounded channel; receivers are assigned by trusted composition. */
export class WebSocketPeer extends AbstractTransport {
  readonly capabilities = Object.freeze({ request:true, send:true, durable:false });
  readonly config: PeerConfig;
  readonly #socket: WebSocket;
  readonly #admission: InFlightLimiter;
  readonly #pending: PendingRequestRegistry;
  readonly #heartbeat: ReturnType<typeof setInterval>;
  #alive = true;
  #closed = false;
  #inFlight = 0;
  constructor(socket: WebSocket, readonly binding: string, readonly receiver: DispatchEndpoint,
    options: PeerOptions = {}, readonly reconnectUrl?: string, admission?: InFlightLimiter) {
    super();this.#socket = socket;this.config = new PeerConfig(options);
    if (!binding || typeof receiver?.dispatch !== 'function') throw new ConfigurationError('Invalid WS receiver or binding');
    this.#admission = admission ?? new InFlightLimiter(this.config.maxInFlight);
    this.#pending = new PendingRequestRegistry(this.config.maxPending);
    socket.on('message',(data,isBinary) => { void this.receive(data,isBinary); });
    socket.on('pong',() => { this.#alive = true; });
    socket.on('error',() => { this.close(); });
    socket.on('close',() => { this.close(); });
    this.#heartbeat = setInterval(() => {
      if (socket.readyState !== WebSocket.OPEN) return;
      if (!this.#alive) { this.close();return; }
      this.#alive = false;socket.ping();
    },this.config.heartbeatMs);
    this.#heartbeat.unref();
  }
  static async connect(url: string, binding: string, receiver: DispatchEndpoint, options: PeerOptions = {}): Promise<WebSocketPeer> {
    const address = new LoopbackPeerAddress(url).url;
    const config = new PeerConfig(options);
    for (let attempt = 0; attempt < config.connectAttempts; attempt++) {
      const socket = new WebSocket(address,{ maxPayload:config.limits.maxMessageBytes,perMessageDeflate:false,followRedirects:false,handshakeTimeout:config.timeoutMs });
      const peer = new WebSocketPeer(socket,binding,receiver,options,address);
      try { await once(socket,'open');return peer; }
      catch { peer.close();if (attempt + 1 < config.connectAttempts) await new Promise(resolve=>setTimeout(resolve,config.backoffMs * 2 ** attempt)); }
    }
    throw new TransportError('WS peer connection failed');
  }
  /** Explicit rebind: returns a fresh capability. Pending/side effects are never replayed. */
  async reconnect(): Promise<WebSocketPeer> {
    if (!this.reconnectUrl) throw new UnsupportedCapabilityError('Accepted peers cannot initiate reconnect');
    this.close();return WebSocketPeer.connect(this.reconnectUrl,this.binding,this.receiver,this.config);
  }
  get pendingCount(): number { return this.#pending.size; }
  hasBinding(binding: string): boolean { return binding === this.binding; }
  close(): void {
    if (this.#closed) return;
    this.#closed = true;clearInterval(this.#heartbeat);
    this.#pending.rejectAll(new TransportError('WS peer disconnected'));
    this.#socket.terminate();
  }
  async request(binding: string, input: RequestMessage): Promise<ResponseMessage> {
    if (!this.hasBinding(binding)) throw new TransportError('Unknown WS binding');
    const request = new EnvelopeValidator(this.config.limits).request(input,Date.now());
    const text = JSON.stringify(request);
    this.assertWritable(Buffer.byteLength(text));
    const pending = this.#pending.add(request,Math.max(1,Math.min(this.config.timeoutMs,request.header.expiresAt-Date.now())));
    try { this.#socket.send(text,error=>{ if (error) this.#pending.reject(request.header.messageId,new TransportError('WS send failed')); }); }
    catch { this.#pending.reject(request.header.messageId,new TransportError('WS send failed')); }
    return pending;
  }
  private assertWritable(bytes = 0): void {
    if (this.#closed || this.#socket.readyState !== WebSocket.OPEN) throw new TransportError('WS peer unavailable');
    if (this.#socket.bufferedAmount + bytes > this.config.maxBufferedBytes) throw new UnsupportedCapabilityError('WS backpressure limit reached');
  }
  private async receive(data: RawData, isBinary: boolean): Promise<void> {
    if (this.#closed) return;
    try {
      if (isBinary) throw new TransportError('Only JSON text frames are supported');
      const bytes = Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as ArrayBuffer);
      if (bytes.byteLength > this.config.limits.maxMessageBytes) throw new TransportError('WS frame limit reached');
      const text = new TextDecoder('utf-8',{fatal:true}).decode(bytes);
      const runtime = {now:()=>Date.now(),nextId:()=>globalThis.crypto.randomUUID()};
      const model = new JsonMessageCodec(runtime,this.config.limits).decode(text);
      const wire = model.toWire();
      if (wire.header.type !== MessageType.Request) {
        const response = wire as ResponseMessage;
        const entry = this.#pending.get(response.header.correlationId);
        if (!entry) return; // A late/unsolicited reply cannot complete a different request.
        const request = entry.request;
        if (Date.now() >= request.header.expiresAt) { this.#pending.reject(request.header.messageId,new DeadlineExceededError());return; }
        if (response.header.messageId === request.header.messageId || response.routing.source !== request.routing.destination || response.routing.destination !== request.routing.source || response.routing.operation !== request.routing.operation || response.routing.operationVersion !== request.routing.operationVersion) throw new TransportError('Unrelated WS reply');
        this.#pending.resolve(response.header.correlationId,response);return;
      }
      if (!(model instanceof Request) || this.#inFlight >= this.config.maxInFlight) throw new UnsupportedCapabilityError('WS incoming limit reached');
      const release = this.#admission.acquire();
      this.#inFlight++;
      try {
        const request = model.toWire();let response: ResponseMessage;
        try { response = new EnvelopeValidator(this.config.limits).response(await this.receiver.dispatch(request)); }
        catch { response = createResponse(request,null,runtime,{code:ErrorCode.INTERNAL_ERROR,message:'Operation failed'},this.config.limits); }
        const text = JSON.stringify(response);this.assertWritable(Buffer.byteLength(text));this.#socket.send(text);
      } finally { this.#inFlight--;release(); }
    } catch { this.close(); }
  }
}
