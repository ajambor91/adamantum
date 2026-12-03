import type { MessageLimits } from '@adamantum/core';
export interface PeerOptions {
  readonly limits?: MessageLimits;
  readonly maxPending?: number;
  readonly maxInFlight?: number;
  readonly maxBufferedBytes?: number;
  readonly timeoutMs?: number;
  readonly heartbeatMs?: number;
  readonly connectAttempts?: number;
  readonly backoffMs?: number;
}
