import type { JsonValue } from '../protocol/JsonValue.js';
import { DependencyToken } from '../dependencies/DependencyToken.js';
import type { AbstractDatabaseAdapter } from './AbstractDatabaseAdapter.js';
import { parseJson } from '../protocol/validation.js';
export const DATABASE_CONTRACT = 'database.v1';
export const databaseToken = new DependencyToken<AbstractDatabaseAdapter>(DATABASE_CONTRACT, (value): value is AbstractDatabaseAdapter => {
  if (!value || typeof value !== 'object') return false;
  const d = value as Partial<AbstractDatabaseAdapter>;
  return typeof d.execute === 'function' && typeof d.capabilities?.durable === 'boolean' && typeof d.capabilities?.atomicBatch === 'boolean';
}, (database, access) => Object.freeze({ capabilities: Object.freeze({ ...database.capabilities }), async execute(operation: string, input: JsonValue) {
  access.assertAllowed(operation);
  const output = await database.execute(operation, parseJson(input, access.limits));
  access.assertActive();
  return parseJson(output, access.limits);
} }));
