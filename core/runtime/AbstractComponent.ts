import type { ComponentConfig } from '../config/ComponentConfig.js';
import type { ConfigProvider } from '../config/ConfigProvider.js';
import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import type { Schema } from '../protocol/Schema.js';

/** A runtime-scoped component. Request state is passed to handlers separately. */
export abstract class AbstractComponent<Env = unknown> {
  readonly identity: string;
  readonly config: ComponentConfig;
  protected readonly env: Env;

  constructor(provider: ConfigProvider, identity: string, env: unknown, schema: Schema<Env>) {
    this.config = provider.component(identity);
    this.identity = this.config.identity;
    try {
      const parsed = schema.parse(env);
      // Freeze the Env container only: adapters and live bindings own their lifecycle.
      this.env = parsed !== null && typeof parsed === 'object'
        ? Object.freeze(parsed)
        : parsed;
    } catch {
      throw new ConfigurationError('Invalid component environment');
    }
    Object.defineProperty(this, 'identity', { writable: false, configurable: false });
    Object.defineProperty(this, 'config', { writable: false, configurable: false });
  }
}
