import type { JsonValue } from '../protocol/JsonValue.js';

export interface DatabaseCapabilities {
  readonly durable: boolean;
  readonly atomicBatch: boolean;
}

/** Execute named, registered operations. This is deliberately not a raw SQL API. */
export abstract class AbstractDatabaseAdapter {
  abstract readonly capabilities: DatabaseCapabilities;
  abstract execute(operation: string, parameters: JsonValue): Promise<JsonValue>;
}
