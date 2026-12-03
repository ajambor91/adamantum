import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { identifier } from '../protocol/validation.js';
import type { DependencyAccess } from './DependencyAccess.js';
/** A trusted local contract plus its scope strategy; never deserialized from a message. */
export class DependencyToken<T> {
  readonly id: string;
  readonly validate: (value: unknown) => value is T;
  readonly #scope: (value: unknown, access: DependencyAccess) => unknown;
  constructor(id: string, validate: (value: unknown) => value is T,
    scope: (value: T, access: DependencyAccess) => T) {
    this.id = identifier(id, 'dependency contract');
    if (typeof validate !== 'function' || typeof scope !== 'function') throw new ConfigurationError('Invalid dependency contract');
    this.validate = validate;
    this.#scope = (value, access) => {
      if (!validate(value)) throw new ConfigurationError('Dependency contract mismatch');
      return scope(value, access);
    };
    Object.freeze(this);
  }
  createScope(value: unknown, access: DependencyAccess): T {
    const scoped = this.#scope(value, access);
    if (!this.validate(scoped)) throw new ConfigurationError('Invalid dependency scope');
    return scoped;
  }
}
