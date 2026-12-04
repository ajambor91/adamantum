import { MessageLimitBounds } from '@adamantum/core';
import { ConfigurationError, DEFAULT_LIMITS } from '@adamantum/core';
import type { MessageLimits } from '@adamantum/core';
import { NodeRpcDefaults } from './NodeRpcDefaults.js';
export class HttpRpcConfig {
  readonly limits: MessageLimits;
  constructor(limits: MessageLimits = DEFAULT_LIMITS,
    readonly timeoutMs: number = NodeRpcDefaults.TimeoutMs,
    readonly maxPending: number = NodeRpcDefaults.MaxPending) {
    this.limits = Object.freeze({ ...limits });
    const valid = (value: number, max: number) => Number.isSafeInteger(value) && value > 0 && value <= max;
    if (!valid(this.limits.maxMessageBytes, MessageLimitBounds.maxMessageBytes) || !valid(this.limits.maxJsonDepth,MessageLimitBounds.maxJsonDepth) || !valid(this.limits.maxHops,MessageLimitBounds.maxHops) || !valid(this.limits.maxLifetimeMs,MessageLimitBounds.maxLifetimeMs) || !valid(timeoutMs,86_400_000) || !valid(maxPending,1024)) throw new ConfigurationError('Invalid HTTP resource limits');
    Object.freeze(this);
  }
}
