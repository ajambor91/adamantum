import type { DependencySpec } from '../dependencies/DependencySpec.js';
import type { JsonValue } from '../protocol/JsonValue.js';
import type { RequestContext } from './RequestContext.js';

export interface RegisteredHandler {
  readonly operation: string;
  readonly version: number;
  readonly parseInput: (input: JsonValue) => unknown;
  readonly dependencies: DependencySpec;
  readonly invoke: (input: JsonValue, context: RequestContext, dependencies: Readonly<Record<string, unknown>>) => Promise<unknown>;
  readonly parseOutput: (output: unknown) => unknown;
}
