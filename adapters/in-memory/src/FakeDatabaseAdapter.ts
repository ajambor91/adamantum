import { configuredIdentifier, protectConfiguration } from './configuration.js';
import type { FakeDatabaseOperation } from './databaseOperation.js';
import { AbstractDatabaseAdapter, DEFAULT_LIMITS, FrameworkError, parseJson } from '@adamantum/core';
import type { JsonValue, MessageLimits } from '@adamantum/core';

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
