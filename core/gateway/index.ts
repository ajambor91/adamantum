import { FrameworkError, identifier } from '../protocol/index.js';
import type { JsonValue, Schema } from '../protocol/index.js';
import { AbstractComponent } from '../runtime/index.js';

export interface GatewayOperationDefinition<Input extends JsonValue, Output extends JsonValue> {
  readonly operation: string;
  readonly version: number;
  readonly input: Schema<Input>;
  readonly output: Schema<Output>;
}

export interface RegisteredGatewayOperation {
  readonly operation: string;
  readonly version: number;
  readonly parseInput: (input: JsonValue) => unknown;
  readonly parseOutput: (output: unknown) => unknown;
}

const operations = new WeakMap<object, Map<string, RegisteredGatewayOperation>>();
const key = (operation: string, version: number): string => JSON.stringify([operation, version]);

/** Infrastructure schemas are inherited; database selection and enforcement remain composed. */
export abstract class AbstractGateway<Env = unknown> extends AbstractComponent<Env> {
  protected defineOperation<Input extends JsonValue, Output extends JsonValue>(
    definition: GatewayOperationDefinition<Input, Output>,
  ): void {
    try {
      identifier(definition.operation, 'gateway operation');
      if (!Number.isSafeInteger(definition.version) || definition.version < 1
        || typeof definition.input?.parse !== 'function' || typeof definition.output?.parse !== 'function') {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid gateway operation definition');
      }
    } catch {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid gateway operation definition');
    }
    let registered = operations.get(this);
    if (registered === undefined) {
      registered = new Map();
      operations.set(this, registered);
    }
    const operationKey = key(definition.operation, definition.version);
    if (registered.has(operationKey)) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Duplicate gateway operation definition');
    }
    const parseInput = definition.input.parse.bind(definition.input);
    const parseOutput = definition.output.parse.bind(definition.output);
    registered.set(operationKey, Object.freeze({
      operation: definition.operation,
      version: definition.version,
      parseInput,
      parseOutput,
    }));
  }
}

/** @internal The public package entry point exposes only the class and definition type. */
export function registeredGatewayOperations(gateway: object): readonly RegisteredGatewayOperation[] {
  return Object.freeze([...(operations.get(gateway)?.values() ?? [])]);
}
