import type { JsonValue } from '../protocol/JsonValue.js';
import type { RequestContext } from './RequestContext.js';

export interface RegisteredHandler {
  readonly operation: string;
  readonly version: number;
  readonly parseInput: (input: JsonValue) => unknown;
  readonly invoke: (input: JsonValue, context: RequestContext) => Promise<unknown>;
  readonly parseOutput: (output: unknown) => unknown;
}
