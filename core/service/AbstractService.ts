import type { DependencySpec, ResolvedDependencies } from '../dependencies/DependencySpec.js';
import { DependencyToken } from '../dependencies/DependencyToken.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import type { JsonValue } from '../protocol/JsonValue.js';
import { identifier } from '../protocol/validation.js';
import { AbstractComponent } from '../runtime/AbstractComponent.js';
import type { OperationDefinition } from './OperationDefinition.js';
import type { RegisteredHandler } from './RegisteredHandler.js';
import type { RequestContext } from './RequestContext.js';

export abstract class AbstractService<Env = unknown> extends AbstractComponent<Env> {
  protected defineOperation<Input extends JsonValue, Output extends JsonValue, D extends DependencySpec>(
    definition: OperationDefinition<Input, Output, D>,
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
    if (!definition.dependencies || typeof definition.dependencies !== 'object' || Array.isArray(definition.dependencies) || Object.values(definition.dependencies).some(token => !(token instanceof DependencyToken))) throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid dependency declaration');
    const dependencies = Object.freeze({ ...definition.dependencies });
    const parseInput = definition.input.parse.bind(definition.input);
    const invoke = definition.handler;
    const parseOutput = definition.output.parse.bind(definition.output);
    registered.set(key, Object.freeze({
      dependencies,
      operation: definition.operation,
      version: definition.version,
      parseInput: (input: JsonValue) => parseInput(input),
      // Erasure bridge: resolver validates aliases/contracts before invocation.
      invoke: async (input: JsonValue, context: RequestContext, deps: Readonly<Record<string, unknown>>) => invoke(input as Input, context, deps as ResolvedDependencies<D>),
      parseOutput: (output: unknown) => parseOutput(output),
    }));
  }
}

// Not a method on a subclass: overriding dispatch cannot bypass the runtime boundary.
const handlers = new WeakMap<object, Map<string, RegisteredHandler>>();

const handlerKey = (operation: string, version: number): string => JSON.stringify([operation, version]);

/** @internal Runtime access. Not re-exported by the package public entry point. */
export function registeredServiceHandlers(service: object): readonly RegisteredHandler[] {
  return Object.freeze([...(handlers.get(service)?.values() ?? [])]);
}

