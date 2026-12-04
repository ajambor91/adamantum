import type { RuntimePrimitives } from '@adamantum/core';
import { randomUUID } from 'node:crypto';

/** Node integration primitives; IDs are identifiers, never authorization credentials. */
export function createInMemoryRuntime(): RuntimePrimitives {
  return Object.freeze({ now: () => Date.now(), nextId: () => randomUUID() });
}
