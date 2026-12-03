import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { identifier } from '../protocol/validation.js';

export function bad(message: string): never {
  throw new ConfigurationError(message);
}

export function strings(value: unknown, label: string, nonempty = false): readonly string[] {
  if (!Array.isArray(value) || (nonempty && value.length === 0)) bad(`Invalid ${label}`);
  const result = value.map((entry: unknown) => identifier(entry, label));
  if (new Set(result).size !== result.length) bad(`Duplicate ${label}`);
  return Object.freeze(result);
}

