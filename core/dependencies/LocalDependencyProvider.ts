import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { AbstractDependencyProvider } from './AbstractDependencyProvider.js';
import { DependencyProviderKind } from './DependencyDefinition.js';
import type { DependencyToken } from './DependencyToken.js';
export class LocalDependencyProvider<T> extends AbstractDependencyProvider<T> {
  readonly kind = DependencyProviderKind.Local;
  readonly capabilities: Readonly<Record<string, boolean>>;
  readonly #value: T;
  constructor(readonly token: DependencyToken<T>, value: T, capabilities: Readonly<Record<string, boolean>> = {}) {
    super(); this.#value = value; this.capabilities = Object.freeze({ ...capabilities }); this.validate(); Object.freeze(this);
  }
  validate(): void {
    try { if (this.token.validate(this.#value)) return; } catch { /* Invalid resource validators never leak their diagnostics. */ }
    throw new ConfigurationError('Invalid local dependency');
  }
  async acquire() { return Object.freeze({ value: this.#value }); }
}
