export interface MessageLimits {
  readonly maxMessageBytes: number;
  readonly maxJsonDepth: number;
  readonly maxHops: number;
  readonly maxLifetimeMs: number;
}

export const DEFAULT_LIMITS: MessageLimits = Object.freeze({
  maxMessageBytes: 65_536,
  maxJsonDepth: 32,
  maxHops: 16,
  maxLifetimeMs: 60_000,
});
