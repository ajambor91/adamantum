import { UnsupportedCapabilityError } from '../protocol/exceptions/UnsupportedCapabilityError.js';
import type { RequestMessage,ResponseMessage } from '../protocol/Message.js';
import type { TransportCapabilities } from './TransportCapabilities.js';

export abstract class AbstractTransport {
  abstract readonly capabilities: TransportCapabilities;
  abstract hasBinding(binding: string): boolean;
  abstract request(binding: string, message: RequestMessage): Promise<ResponseMessage>;

  /** Awaited best-effort delivery, never a durable enqueue. */
  async send(binding: string, message: RequestMessage): Promise<void> {
    if (this.capabilities.send !== true || this.capabilities.request !== true) {
      throw new UnsupportedCapabilityError('Transport does not support send');
    }
    await this.request(binding, message);
  }
}
