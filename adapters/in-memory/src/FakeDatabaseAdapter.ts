import type { JsonValue,MessageLimits } from '@adamantum/core';
import { AbstractDatabaseAdapter,DEFAULT_LIMITS,ErrorCode,FrameworkError,parseJson } from '@adamantum/core';
import { configuredIdentifier,protectConfiguration } from './configuration.js';
import type { FakeDatabaseOperation } from './databaseOperation.js';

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
      throw new FrameworkError(ErrorCode.CONFIGURATION_ERROR, 'Database operations must be a map');
    }
    const snapshot = new Map<string, FakeDatabaseOperation>();
    for (const [name, operation] of operations) {
      configuredIdentifier(name);
      if (typeof operation?.execute !== 'function') {
        throw new FrameworkError(ErrorCode.CONFIGURATION_ERROR, 'Invalid fake database operation');
      }
      snapshot.set(name, Object.freeze({ execute: operation.execute.bind(operation) }));
    }
    this.#operations = snapshot;
    protectConfiguration(this);
  }

  async execute(operation: string, parameters: JsonValue): Promise<JsonValue> {
    const registered = this.#operations.get(operation);
    if (!registered) {
      throw new FrameworkError(ErrorCode.POLICY_DENIED, 'Database operation is not registered');
    }
    return parseJson(await registered.execute(parseJson(parameters, this.config.limits)), this.config.limits);
  }
}
