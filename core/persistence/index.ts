import type { JsonValue } from '../protocol/index.js';

export interface DatabaseCapabilities {
  readonly durable: boolean;
  readonly atomicBatch: boolean;
}

export type DatabaseAccessMode = 'direct' | 'gateway';

/** Captured per invocation; adapters may propagate it but cannot extend the deadline. */
export interface DatabaseExecutionContext {
  readonly messageId: string;
  readonly traceId: string;
  readonly expiresAt: number;
  readonly hopCount: number;
}

/** Execute named, registered operations. This is deliberately not a raw SQL API. */
export abstract class AbstractDatabaseAdapter {
  readonly accessMode: DatabaseAccessMode = 'direct';
  abstract readonly capabilities: DatabaseCapabilities;
  abstract execute(
    operation: string,
    parameters: JsonValue,
    context?: DatabaseExecutionContext,
  ): Promise<JsonValue>;
}
