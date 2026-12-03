import { FrameworkError } from '../protocol/index.js';
import type { RequestMessage, ResponseMessage } from '../protocol/index.js';

/** The entire surface a runtime binding may expose. */
export interface DispatchEndpoint {
  dispatch(message: unknown): Promise<ResponseMessage>;
}

export interface TransportCapabilities {
  readonly request: boolean;
  readonly send: boolean;
  readonly durable: boolean;
}

export abstract class AbstractTransport {
  abstract readonly capabilities: TransportCapabilities;
  abstract hasBinding(binding: string): boolean;
  abstract request(binding: string, message: RequestMessage): Promise<ResponseMessage>;

  /** Awaited best-effort delivery, never a durable enqueue. */
  async send(binding: string, message: RequestMessage): Promise<void> {
    if (this.capabilities.send !== true || this.capabilities.request !== true) {
      throw new FrameworkError('UNSUPPORTED_CAPABILITY', 'Transport does not support send');
    }
    await this.request(binding, message);
  }
}
