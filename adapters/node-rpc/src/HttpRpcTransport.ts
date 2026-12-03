import { AbstractTransport, DEFAULT_LIMITS, EnvelopeValidator, TransportError, DeadlineExceededError, ConfigurationError, UnsupportedCapabilityError } from '@adamantum/core';
import type { MessageLimits, RequestMessage, ResponseMessage } from '@adamantum/core';
import { LoopbackEndpoint } from './LoopbackEndpoint.js';
import { NodeRpcDefaults } from './NodeRpcDefaults.js';
export class HttpRpcTransport extends AbstractTransport {
  readonly capabilities = Object.freeze({request:true,send:true,durable:false});
  readonly #bindings: ReadonlyMap<string,string>;
  #active = 0;
  constructor(bindings: ReadonlyMap<string,string>, readonly limits: MessageLimits = DEFAULT_LIMITS, readonly timeoutMs: number = NodeRpcDefaults.TimeoutMs, readonly maxPending: number = NodeRpcDefaults.MaxPending) {
    super(); if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > limits.maxLifetimeMs || !Number.isSafeInteger(maxPending) || maxPending < 1 || maxPending > 1024) throw new ConfigurationError('Invalid HTTP resource limits');
    this.#bindings = new Map([...bindings].map(([binding,url])=>[binding,new LoopbackEndpoint(url).url]));
  }
  get pendingCount(): number { return this.#active; }
  hasBinding(binding: string): boolean { return this.#bindings.has(binding); }
  async request(binding: string, input: RequestMessage): Promise<ResponseMessage> {
    const url = this.#bindings.get(binding);if (!url) throw new TransportError('Unknown HTTP binding');
    const request = new EnvelopeValidator(this.limits).request(input,Date.now());
    if (this.#active >= this.maxPending) throw new UnsupportedCapabilityError('HTTP pending limit reached');
    this.#active++;const controller = new AbortController();let timedOut = false;
    const timer = setTimeout(()=>{timedOut=true;controller.abort();},Math.min(this.timeoutMs,request.header.expiresAt-Date.now()));
    try {
      const response = await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(request),signal:controller.signal,redirect:'error'});
      if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'application/json' || !response.body) throw new TransportError('HTTP RPC rejected');
      const reader=response.body.getReader(), chunks: Uint8Array[]=[];let bytes=0;
      try {while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>this.limits.maxMessageBytes)throw new TransportError('HTTP response too large');chunks.push(chunk.value);}}finally{await reader.cancel();reader.releaseLock();}
      if(Date.now()>=request.header.expiresAt)throw new DeadlineExceededError();
      const text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
      const result=new EnvelopeValidator(this.limits).response(text);
      if(result.header.correlationId!==request.header.messageId || result.header.messageId===request.header.messageId || result.routing.source!==request.routing.destination || result.routing.destination!==request.routing.source || result.routing.operation!==request.routing.operation || result.routing.operationVersion!==request.routing.operationVersion)throw new TransportError('Unrelated HTTP response');
      return result;
    } catch(error){if(timedOut)throw new DeadlineExceededError();if(error instanceof TransportError || error instanceof DeadlineExceededError)throw error;throw new TransportError('HTTP request failed');}
    finally {clearTimeout(timer);this.#active--;}
  }
}
