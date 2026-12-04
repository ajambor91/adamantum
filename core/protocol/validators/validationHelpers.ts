import { AddressScheme, AddressLimits } from '../constants/AddressScheme.js';
import { ValidationError } from '../exceptions/ValidationError.js';

export function invalid(message: string): never {
  throw new ValidationError(message);
}

/** UTF-8 length without a platform-specific TextEncoder or Buffer dependency. */
export function utf8Length(value: string): number {
  let bytes = 0;
  for (const character of value) {
    const point = character.codePointAt(0) ?? 0;
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return bytes;
}

export function jsonObject(value: unknown, label = 'value'): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    invalid(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

export function exactKeys(
  object: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): void {
  for (const key of required) {
    if (!Object.hasOwn(object, key)) invalid(`Missing field: ${key}`);
  }
  for (const key of Object.keys(object)) {
    if (!required.includes(key) && !optional.includes(key)) invalid('Unknown field');
  }
}

export function identifier(value: unknown, label = 'identifier'): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(value)) {
    invalid(`Invalid ${label}`);
  }
  return value;
}

export function positiveInteger(value: unknown, label: string, allowZero = false): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (allowZero ? 0 : 1)) {
    invalid(`Invalid ${label}`);
  }
  return value;
}

export function address(value: unknown): string {
  if (typeof value !== 'string' || value.length > AddressLimits.MaxLength ||
      !new RegExp('^(?:' + Object.values(AddressScheme).join('|') + ')[a-zA-Z0-9][a-zA-Z0-9._:/-]*$').test(value)) {
    invalid('Invalid logical address');
  }
  return value;
}

