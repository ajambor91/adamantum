import { FrameworkError } from '../protocol/FrameworkError.js';
import { exactKeys, identifier, jsonObject, parseJson } from '../protocol/validation.js';
import type { ComponentConfig } from './ComponentConfig.js';
import type { FrameworkConfig } from './FrameworkConfig.js';
import { assertAcyclic, bad, component, messageLimits, modules, policy } from './validation.js';

/** A validated, immutable configuration snapshot local to one composition root. */
export class ConfigProvider {
  readonly config: FrameworkConfig;

  constructor(input: unknown) {
    try {
      const object = jsonObject(parseJson(input, { maxMessageBytes: 1_048_576, maxJsonDepth: 32 }), 'config');
      exactKeys(object, ['version', 'components', 'operations'], ['modules', 'limits']);
      if (!Array.isArray(object.components) || object.components.length === 0) bad('Components are required');
      if (!Array.isArray(object.operations) || object.operations.length === 0) bad('Operations are required');
      const components = Object.freeze(object.components.map(component));
      if (new Set(components.map((entry) => entry.identity)).size !== components.length) {
        bad('Duplicate component identity');
      }
      assertAcyclic(components);
      const operations = Object.freeze(object.operations.map((entry: unknown) => policy(entry, components)));
      const keys = operations.map((entry) => JSON.stringify([entry.destination, entry.operation, entry.version]));
      if (new Set(keys).size !== keys.length) bad('Duplicate operation identity');
      this.config = Object.freeze({
        version: identifier(object.version, 'config version'),
        modules: modules(object.modules),
        limits: messageLimits(object.limits),
        components,
        operations,
      });
      Object.freeze(this);
    } catch (error) {
      if (error instanceof FrameworkError && error.code === 'CONFIGURATION_ERROR') throw error;
      if (error instanceof FrameworkError) bad(error.message);
      bad('Invalid configuration');
    }
  }

  component(identity: string): ComponentConfig {
    const found = this.config.components.find((entry) => entry.identity === identity);
    if (!found) bad('Component identity is not declared');
    return found;
  }
}
