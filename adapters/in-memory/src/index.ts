import { randomUUID } from 'node:crypto';
import {
  AbstractDatabaseAdapter,
  AbstractTransport,
  DEFAULT_LIMITS,
  FrameworkError,
  identifier,
  parseJson,
  type DispatchEndpoint,
  type JsonValue,
  type MessageLimits,
  type RequestMessage,
  type ResponseMessage,
  type RuntimePrimitives,
  type Schema,
} from '@adamantum/core';

function configuredIdentifier(value: unknown): string {
  try {
    return identifier(value);
  } catch {
    throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid configured operation or binding ID');
  }
}

function protectConfiguration(instance: object): void {
  Object.defineProperties(instance, {
    config: { writable: false, configurable: false },
    capabilities: { writable: false, configurable: false },
  });
}

/** Node integration primitives; IDs are identifiers, never authorization credentials. */
export function createInMemoryRuntime(): RuntimePrimitives {
  return Object.freeze({ now: () => Date.now(), nextId: () => randomUUID() });
}

/** Fixed, local endpoint bindings. No endpoint is resolved from an address or URL. */
export class InMemoryTransport extends AbstractTransport {
  readonly capabilities = Object.freeze({ request: true, send: true, durable: false });
  readonly config: Readonly<{ kind: 'in-memory'; limits: MessageLimits }>;
  readonly #bindings: ReadonlyMap<string, DispatchEndpoint>;

  constructor(bindings: ReadonlyMap<string, DispatchEndpoint>, limits: MessageLimits = DEFAULT_LIMITS) {
    super();
    this.config = Object.freeze({ kind: 'in-memory', limits: Object.freeze({ ...limits }) });
    parseJson(null, this.config.limits);
    if (bindings == null || typeof bindings[Symbol.iterator] !== 'function') {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Endpoint bindings must be a map');
    }
    const snapshot = new Map<string, DispatchEndpoint>();
    for (const [name, endpoint] of bindings) {
      configuredIdentifier(name);
      if (typeof endpoint?.dispatch !== 'function') {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid in-memory endpoint binding');
      }
      snapshot.set(name, Object.freeze({ dispatch: endpoint.dispatch.bind(endpoint) }));
    }
    this.#bindings = snapshot;
    protectConfiguration(this);
  }

  hasBinding(binding: string): boolean {
    return this.#bindings.has(binding);
  }

  async request(binding: string, message: RequestMessage): Promise<ResponseMessage> {
    const endpoint = this.#bindings.get(binding);
    if (!endpoint) {
      throw new FrameworkError('TRANSPORT_ERROR', 'In-memory binding unavailable');
    }
    // Crossing the adapter boundary copies data, just as a serialized transport would.
    let response: ResponseMessage;
    try {
      response = await endpoint.dispatch(parseJson(message, this.config.limits));
    } catch (error) {
      if (error instanceof FrameworkError) throw error;
      throw new FrameworkError('TRANSPORT_ERROR', 'In-memory endpoint failed');
    }
    return parseJson(response, this.config.limits) as unknown as ResponseMessage;
  }
}

export interface FakeDatabaseOperation {
  execute(parameters: JsonValue): Promise<JsonValue>;
}

/** Keep schema parsing inside the registered operation while preserving handler types. */
export function databaseOperation<I extends JsonValue, O extends JsonValue>(definition: {
  readonly input: Schema<I>;
  readonly output: Schema<O>;
  readonly handler: (input: I) => O | Promise<O>;
}, limits: MessageLimits = DEFAULT_LIMITS): FakeDatabaseOperation {
  if (typeof definition?.input?.parse !== 'function' || typeof definition?.output?.parse !== 'function'
    || typeof definition?.handler !== 'function') {
    throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid database operation definition');
  }
  const snapshot = Object.freeze({ ...limits });
  parseJson(null, snapshot);
  const parseInput = definition.input.parse.bind(definition.input);
  const parseOutput = definition.output.parse.bind(definition.output);
  const invoke = definition.handler;
  return Object.freeze({
    async execute(parameters: JsonValue): Promise<JsonValue> {
      const input = parseJson(parseInput(parseJson(parameters, snapshot)), snapshot) as I;
      const result = await invoke(input);
      return parseJson(parseOutput(parseJson(result, snapshot)), snapshot);
    },
  });
}

/** Test fake: registered operation IDs only, volatile state, no transaction guarantees. */
export class FakeDatabaseAdapter extends AbstractDatabaseAdapter {
  readonly capabilities = Object.freeze({ durable: false, atomicBatch: false });
  readonly config: Readonly<{ kind: 'fake'; limits: MessageLimits }>;
  readonly #operations: ReadonlyMap<string, FakeDatabaseOperation>;

  constructor(operations: ReadonlyMap<string, FakeDatabaseOperation>, limits: MessageLimits = DEFAULT_LIMITS) {
    super();
    this.config = Object.freeze({ kind: 'fake', limits: Object.freeze({ ...limits }) });
    parseJson(null, this.config.limits);
    if (operations == null || typeof operations[Symbol.iterator] !== 'function') {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Database operations must be a map');
    }
    const snapshot = new Map<string, FakeDatabaseOperation>();
    for (const [name, operation] of operations) {
      configuredIdentifier(name);
      if (typeof operation?.execute !== 'function') {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid fake database operation');
      }
      snapshot.set(name, Object.freeze({ execute: operation.execute.bind(operation) }));
    }
    this.#operations = snapshot;
    protectConfiguration(this);
  }

  async execute(operation: string, parameters: JsonValue): Promise<JsonValue> {
    const registered = this.#operations.get(operation);
    if (!registered) {
      throw new FrameworkError('POLICY_DENIED', 'Database operation is not registered');
    }
    return parseJson(await registered.execute(parseJson(parameters, this.config.limits)), this.config.limits);
  }
}
