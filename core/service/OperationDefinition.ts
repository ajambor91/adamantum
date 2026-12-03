import type { JsonValue } from '../protocol/JsonValue.js';
import type { Schema } from '../protocol/Schema.js';
import type { RequestContext } from './RequestContext.js';

export interface OperationDefinition<Input extends JsonValue, Output extends JsonValue> {
  readonly operation: string;
  readonly version: number;
  readonly input: Schema<Input>;
  readonly output: Schema<Output>;
  readonly handler: (input: Input, context: RequestContext) => Output | Promise<Output>;
}
