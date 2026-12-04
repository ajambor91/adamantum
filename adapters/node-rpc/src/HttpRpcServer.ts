import { HttpRpcConfig } from './HttpRpcConfig.js';
import {createServer} from 'node:http';
import type {Server, IncomingMessage, ServerResponse} from 'node:http';
import {DEFAULT_LIMITS, EnvelopeValidator, ConfigurationError} from '@adamantum/core';
import type {DispatchEndpoint, MessageLimits} from '@adamantum/core';
import {NodeRpcDefaults} from './NodeRpcDefaults.js';
/** One dedicated trusted receiver per listener, fixed by the local composition root. */
export class HttpRpcServer {
  readonly #server: Server;
  #active=0;
  readonly config: HttpRpcConfig;
  get limits(): MessageLimits { return this.config.limits; }
  constructor(readonly endpoint: DispatchEndpoint, limits: MessageLimits = DEFAULT_LIMITS) {
    this.config = new HttpRpcConfig(limits);
    if(typeof endpoint?.dispatch!=='function')throw new ConfigurationError('Invalid HTTP receiver');
    this.#server=createServer({requestTimeout:NodeRpcDefaults.TimeoutMs,headersTimeout:NodeRpcDefaults.TimeoutMs,maxHeaderSize:8192},(req,res)=>{void this.receive(req,res);});
    this.#server.maxConnections=NodeRpcDefaults.MaxPending;
  }
  async start(): Promise<string> {
    if(this.#server.listening)throw new ConfigurationError('HTTP listener already started');
    await new Promise<void>((resolve,reject)=>{this.#server.once('error',reject);this.#server.listen(0,NodeRpcDefaults.Host,()=>{this.#server.off('error',reject);resolve();});});
    const address=this.#server.address();if(!address || typeof address==='string')throw new ConfigurationError('HTTP listener unavailable');
    return `http://${NodeRpcDefaults.Host}:${address.port}${NodeRpcDefaults.Path}`;
  }
  async close(): Promise<void> {
    if(!this.#server.listening)return;
    await new Promise<void>((resolve,reject)=>{this.#server.close(error=>error?reject(error):resolve());this.#server.closeAllConnections();});
  }
  private async receive(req: IncomingMessage,res: ServerResponse): Promise<void> {
    const reject=(status:number)=>{res.writeHead(status,{'content-type':'application/json',connection:'close'});res.end('{"error":"Request rejected"}');};
    if(req.url!==NodeRpcDefaults.Path){reject(404);return;}
    if(req.method!=='POST'){reject(405);return;}
    if(req.headers['content-type']?.split(';')[0]?.trim()!=='application/json'){reject(415);return;}
    if(this.#active>=NodeRpcDefaults.MaxPending){reject(429);return;}
    this.#active++;
    try {
      const chunks:Buffer[]=[];let bytes=0;
      for await(const chunk of req){const buffer=Buffer.from(chunk);bytes+=buffer.byteLength;if(bytes>this.limits.maxMessageBytes){reject(413);return;}chunks.push(buffer);}
      const text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
      const request=new EnvelopeValidator(this.limits).request(text,Date.now());
      const response=new EnvelopeValidator(this.limits).response(await this.endpoint.dispatch(request));
      res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(response));
    } catch {if(!res.headersSent)reject(400);else res.destroy();}
    finally{this.#active--;}
  }
}
