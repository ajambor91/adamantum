import type { DependencySpec, ResolvedDependencies } from '../dependencies/DependencySpec.js';
import type { JsonValue } from '../protocol/JsonValue.js';
import type { Schema } from '../protocol/Schema.js';
import type { RequestContext } from './RequestContext.js';

export interface OperationDefinition<Input extends JsonValue, Output extends JsonValue, D extends DependencySpec = Record<string, never>> {
  readonly operation: string;
  readonly version: number;
  readonly input: Schema<Input>;
  readonly output: Schema<Output>;
  readonly dependencies: D;
  readonly handler: (input: Input, context: RequestContext, dependencies: ResolvedDependencies<D>) => Output | Promise<Output>;
}
