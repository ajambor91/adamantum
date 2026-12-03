import type { AbstractDatabaseAdapter } from '../persistence/index.js';
import { FrameworkError, identifier } from '../protocol/index.js';
import type { JsonValue, Schema } from '../protocol/index.js';
import { AbstractComponent } from '../runtime/index.js';

export interface RequestContext {
  readonly callerIdentity: string;
  readonly messageId: string;
  readonly traceId: string;
  readonly source: string;
  readonly replyTo?: string;
  readonly policyVersion: string;
  readonly operation: string;
  readonly expiresAt: number;
  readonly database?: AbstractDatabaseAdapter;
}

export interface OperationDefinition<Input extends JsonValue, Output extends JsonValue> {
  readonly operation: string;
  readonly version: number;
  readonly input: Schema<Input>;
  readonly output: Schema<Output>;
  readonly handler: (input: Input, context: RequestContext) => Output | Promise<Output>;
}

export interface RegisteredHandler {
  readonly operation: string;
  readonly version: number;
  readonly parseInput: (input: JsonValue) => unknown;
  readonly invoke: (input: JsonValue, context: RequestContext) => Promise<unknown>;
  readonly parseOutput: (output: unknown) => unknown;
}

// Not a method on a subclass: overriding dispatch cannot bypass the runtime boundary.
const handlers = new WeakMap<object, Map<string, RegisteredHandler>>();
const handlerKey = (operation: string, version: number): string => JSON.stringify([operation, version]);

export abstract class AbstractService<Env = unknown> extends AbstractComponent<Env> {
  protected defineOperation<Input extends JsonValue, Output extends JsonValue>(
    definition: OperationDefinition<Input, Output>,
  ): void {
    try {
      identifier(definition.operation, 'operation');
    } catch {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid operation handler name');
    }
    if (!Number.isSafeInteger(definition.version) || definition.version < 1
      || typeof definition.handler !== 'function'
      || typeof definition.input?.parse !== 'function'
      || typeof definition.output?.parse !== 'function') {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid operation handler definition');
    }
    let registered = handlers.get(this);
    if (registered === undefined) {
      registered = new Map();
      handlers.set(this, registered);
    }
    const key = handlerKey(definition.operation, definition.version);
    if (registered.has(key)) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Duplicate operation handler');
    }
    const parseInput = definition.input.parse.bind(definition.input);
    const invoke = definition.handler;
    const parseOutput = definition.output.parse.bind(definition.output);
    registered.set(key, Object.freeze({
      operation: definition.operation,
      version: definition.version,
      parseInput: (input: JsonValue) => parseInput(input),
      invoke: async (input: JsonValue, context: RequestContext) => invoke(input as Input, context),
      parseOutput: (output: unknown) => parseOutput(output),
    }));
  }
}

/** @internal Runtime access. Not re-exported by the package public entry point. */
export function registeredServiceHandlers(service: object): readonly RegisteredHandler[] {
  return Object.freeze([...(handlers.get(service)?.values() ?? [])]);
}
