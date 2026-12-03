import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import type { RequestContext } from '../service/RequestContext.js';
import { AbstractDependencyProvider } from './AbstractDependencyProvider.js';
import { DependencyProviderKind } from './DependencyDefinition.js';
import type { DependencyLease } from './DependencyLease.js';
import type { DependencyToken } from './DependencyToken.js';
export class FactoryDependencyProvider<T> extends AbstractDependencyProvider<T> {
  readonly kind = DependencyProviderKind.Factory;
  readonly capabilities: Readonly<Record<string, boolean>>;
  readonly #factory: (context: RequestContext) => DependencyLease<T> | Promise<DependencyLease<T>>;
  constructor(readonly token: DependencyToken<T>, factory: (context: RequestContext) => DependencyLease<T> | Promise<DependencyLease<T>>,
    capabilities: Readonly<Record<string, boolean>> = {}) {
    super(); this.#factory = factory; this.capabilities = Object.freeze({ ...capabilities }); this.validate(); Object.freeze(this);
  }
  validate(): void {
    if (typeof this.#factory !== 'function') throw new ConfigurationError('Invalid dependency factory');
  }
  async acquire(context: RequestContext): Promise<DependencyLease<T>> { return this.#factory(context); }
}
