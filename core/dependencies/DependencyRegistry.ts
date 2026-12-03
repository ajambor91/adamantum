import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { identifier } from '../protocol/validation.js';
import { AbstractDependencyProvider } from './AbstractDependencyProvider.js';
export class DependencyRegistry {
  readonly #providers: ReadonlyMap<string, AbstractDependencyProvider>;
  constructor(entries: ReadonlyMap<string, AbstractDependencyProvider> = new Map()) {
    const tokens = new Map();
    const providers = new Map(entries);
    for (const [binding, provider] of providers) {
      identifier(binding, 'dependency binding');
      if (!(provider instanceof AbstractDependencyProvider)) throw new ConfigurationError('Invalid dependency provider');
      provider.validate();
      if (Object.values(provider.capabilities).some(value => typeof value !== 'boolean')) throw new ConfigurationError('Invalid provider capabilities');
      const previous = tokens.get(provider.token.id);
      if (previous && previous !== provider.token) throw new ConfigurationError('Ambiguous dependency contract');
      tokens.set(provider.token.id, provider.token);
    }
    this.#providers = providers; Object.freeze(this);
  }
  get(binding: string): AbstractDependencyProvider {
    const provider = this.#providers.get(binding);
    if (!provider) throw new ConfigurationError('Dependency binding unavailable');
    return provider;
  }
}
