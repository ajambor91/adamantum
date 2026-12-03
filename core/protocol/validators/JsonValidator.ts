import type { JsonValue } from '../JsonValue.js';
import type { MessageLimits } from '../MessageLimits.js';
import { DEFAULT_LIMITS } from '../MessageLimits.js';
import { invalid,utf8Length } from './validationHelpers.js';
export class JsonValidator {
 constructor(readonly limits: Pick<MessageLimits, 'maxMessageBytes' | 'maxJsonDepth'> = DEFAULT_LIMITS) {}
 parse(value: unknown): JsonValue {
 const limits = this.limits;
  if (!Number.isSafeInteger(limits.maxMessageBytes) || limits.maxMessageBytes < 1 ||
      !Number.isSafeInteger(limits.maxJsonDepth) || limits.maxJsonDepth < 1) {
    invalid('Invalid JSON limits');
  }
  let bytes = 0;
  const active = new Set<object>();
  const charge = (amount: number): void => {
    bytes += amount;
    if (bytes > limits.maxMessageBytes) invalid('Message exceeds byte limit');
  };
  const visit = (item: unknown, depth: number): JsonValue => {
    if (depth > limits.maxJsonDepth) invalid('JSON exceeds depth limit');
    if (item === null || typeof item === 'boolean' || typeof item === 'string') {
      // Check length before allocating an escaped representation of a large string.
      if (typeof item === 'string' && item.length > limits.maxMessageBytes) {
        invalid('Message exceeds byte limit');
      }
      charge(utf8Length(JSON.stringify(item)));
      return item;
    }
    if (typeof item === 'number') {
      if (!Number.isFinite(item)) invalid('JSON numbers must be finite');
      charge(JSON.stringify(item).length);
      return item;
    }
    if (typeof item !== 'object') invalid('Expected JSON data');
    if (active.has(item)) invalid('Cyclic JSON is not supported');
    if (Object.getOwnPropertySymbols(item).length !== 0) invalid('JSON cannot contain symbols');
    active.add(item);
    try {
      if (Array.isArray(item)) {
        if (Object.getPrototypeOf(item) !== Array.prototype || item.length > limits.maxMessageBytes) {
          invalid('Invalid JSON array');
        }
        if (Object.getOwnPropertyNames(item).length !== item.length + 1) {
          invalid('JSON arrays must be dense and have no custom properties');
        }
        charge(2 + Math.max(0, item.length - 1));
        const result: JsonValue[] = [];
        for (let index = 0; index < item.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
          if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
            invalid('JSON cannot contain accessors or sparse arrays');
          }
          result.push(visit(descriptor.value, depth + 1));
        }
        return Object.freeze(result);
      }
      const prototype: unknown = Object.getPrototypeOf(item);
      if (prototype !== Object.prototype && prototype !== null) invalid('Expected a plain JSON object');
      const keys = Object.getOwnPropertyNames(item);
      charge(2 + Math.max(0, keys.length - 1));
      const result: Record<string, JsonValue> = {};
      for (const key of keys) {
        if (key === '__proto__' || key === 'prototype' || key === 'constructor') {
          invalid('Reserved JSON key');
        }
        if (key.length > limits.maxMessageBytes) invalid('Message exceeds byte limit');
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
          invalid('JSON cannot contain accessors or hidden properties');
        }
        charge(utf8Length(JSON.stringify(key)) + 1);
        result[key] = visit(descriptor.value, depth + 1);
      }
      return Object.freeze(result);
    } finally {
      active.delete(item);
    }
  };
  return visit(value, 0);

 }
}
