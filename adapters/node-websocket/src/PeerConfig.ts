import { MessageLimitBounds } from '@adamantum/core';
import { ConfigurationError, DEFAULT_LIMITS } from '@adamantum/core';
import type { MessageLimits } from '@adamantum/core';
import type { PeerOptions } from './PeerOptions.js';
import { WebSocketDefaults } from './WebSocketDefaults.js';
export class PeerConfig {
  readonly limits: MessageLimits;
  readonly maxPending: number;
  readonly maxInFlight: number;
  readonly maxBufferedBytes: number;
  readonly timeoutMs: number;
  readonly heartbeatMs: number;
  readonly connectAttempts: number;
  readonly backoffMs: number;
  constructor(options: PeerOptions = {}) {
    this.limits = Object.freeze({ ...(options.limits ?? DEFAULT_LIMITS) });
    const valid = (value: number, max: number) => Number.isSafeInteger(value) && value > 0 && value <= max;
    if (!valid(this.limits.maxMessageBytes, MessageLimitBounds.maxMessageBytes) || !valid(this.limits.maxJsonDepth, MessageLimitBounds.maxJsonDepth) || !valid(this.limits.maxHops, MessageLimitBounds.maxHops) || !valid(this.limits.maxLifetimeMs, MessageLimitBounds.maxLifetimeMs)) throw new ConfigurationError('Invalid WS message limits');
    this.maxPending = options.maxPending ?? WebSocketDefaults.MaxPending;
    this.maxInFlight = options.maxInFlight ?? WebSocketDefaults.MaxInFlight;
    this.maxBufferedBytes = options.maxBufferedBytes ?? this.limits.maxMessageBytes * 2;
    this.timeoutMs = options.timeoutMs ?? WebSocketDefaults.TimeoutMs;
    this.heartbeatMs = options.heartbeatMs ?? WebSocketDefaults.HeartbeatMs;
    this.connectAttempts = options.connectAttempts ?? WebSocketDefaults.ConnectAttempts;
    this.backoffMs = options.backoffMs ?? WebSocketDefaults.BackoffMs;
    if (!valid(this.maxPending,1024) || !valid(this.maxInFlight,1024) || !valid(this.maxBufferedBytes,16_777_216) || !valid(this.timeoutMs,86_400_000) || !valid(this.heartbeatMs,60_000) || !valid(this.connectAttempts,5) || !valid(this.backoffMs,1000)) throw new ConfigurationError('Invalid WS resource limits');
    Object.freeze(this);
  }
}
