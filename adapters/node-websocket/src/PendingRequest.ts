import type { RequestMessage, ResponseMessage } from '@adamantum/core';
export interface PendingRequest {
  readonly request: RequestMessage;
  readonly resolve: (response: ResponseMessage) => void;
  readonly reject: (error: Error) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}
