import { DeadlineExceededError, TransportError, UnsupportedCapabilityError } from '@adamantum/core';
import type { RequestMessage, ResponseMessage } from '@adamantum/core';
import type { PendingRequest } from './PendingRequest.js';
export class PendingRequestRegistry {
  readonly #pending = new Map<string, PendingRequest>();
  constructor(readonly limit: number) {}
  get size(): number { return this.#pending.size; }
  get(id: string): PendingRequest | undefined { return this.#pending.get(id); }
  add(request: RequestMessage, timeoutMs: number): Promise<ResponseMessage> {
    if (this.#pending.size >= this.limit) throw new UnsupportedCapabilityError('WS pending limit reached');
    if (this.#pending.has(request.header.messageId)) throw new TransportError('Duplicate pending ID');
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => this.reject(request.header.messageId,new DeadlineExceededError()),timeoutMs);
      this.#pending.set(request.header.messageId,{request,resolve,reject,timer});
    });
  }
  resolve(id: string, value: ResponseMessage): void { const entry = this.take(id);entry?.resolve(value); }
  reject(id: string, error: Error): void { const entry = this.take(id);entry?.reject(error); }
  rejectAll(error: Error): void { for (const id of this.#pending.keys()) this.reject(id,error); }
  private take(id: string): PendingRequest | undefined {
    const entry = this.#pending.get(id);
    if (entry) { clearTimeout(entry.timer);this.#pending.delete(id); }
    return entry;
  }
}
