import type { ResponseMessage } from '../protocol/Message.js';

/** The entire surface a runtime binding may expose. */
export interface DispatchEndpoint {
  dispatch(message: unknown): Promise<ResponseMessage>;
}
