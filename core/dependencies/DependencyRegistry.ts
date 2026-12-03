import { FrameworkError } from '../protocol/FrameworkError.js';
import { identifier } from '../protocol/validation.js';
import { AbstractDependencyProvider } from './AbstractDependencyProvider.js';
export class DependencyRegistry {
  readonly #providers: ReadonlyMap<string, AbstractDependencyProvider>;
  constructor(entries: ReadonlyMap<string, AbstractDependencyProvider> = new Map()) {
    const tokens = new Map();
    const providers = new Map(entries);
    for (const [binding, provider] of providers) {
      identifier(binding, 'dependency binding');
      if (!(provider instanceof AbstractDependencyProvider)) throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid dependency provider');
      provider.validate();
      if (Object.values(provider.capabilities).some(value => typeof value !== 'boolean')) throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid provider capabilities');
      const previous = tokens.get(provider.token.id);
      if (previous && previous !== provider.token) throw new FrameworkError('CONFIGURATION_ERROR', 'Ambiguous dependency contract');
      tokens.set(provider.token.id, provider.token);
    }
    this.#providers = providers; Object.freeze(this);
  }
  get(binding: string): AbstractDependencyProvider {
    const provider = this.#providers.get(binding);
    if (!provider) throw new FrameworkError('CONFIGURATION_ERROR', 'Dependency binding unavailable');
    return provider;
  }
}
