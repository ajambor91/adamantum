import { ErrorCode } from '../protocol/constants/ErrorCode.js';
import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import { exactKeys,identifier,jsonObject,parseJson } from '../protocol/validation.js';
import type { ComponentConfig } from './ComponentConfig.js';
import { bad } from './configurationHelpers.js';
import type { FrameworkConfig } from './FrameworkConfig.js';
import { ComponentConfigValidator } from './validators/ComponentConfigValidator.js';
import { ComponentGraphValidator } from './validators/ComponentGraphValidator.js';
import { MessageLimitsValidator } from './validators/MessageLimitsValidator.js';
import { ModuleConfigValidator } from './validators/ModuleConfigValidator.js';
import { OperationPolicyValidator } from './validators/OperationPolicyValidator.js';

/** A validated, immutable configuration snapshot local to one composition root. */
export class ConfigProvider {
  readonly config: FrameworkConfig;

  constructor(input: unknown) {
    try {
      const object = jsonObject(parseJson(input, { maxMessageBytes: 1_048_576, maxJsonDepth: 32 }), 'config');
      exactKeys(object, ['version', 'components', 'operations'], ['modules', 'limits']);
      if (!Array.isArray(object.components) || object.components.length === 0) bad('Components are required');
      if (!Array.isArray(object.operations) || object.operations.length === 0) bad('Operations are required');
      const components = Object.freeze(object.components.map(value => new ComponentConfigValidator().parse(value)));
      if (new Set(components.map((entry) => entry.identity)).size !== components.length) {
        bad('Duplicate component identity');
      }
      for (const component of components) if (component.outbound?.some(id => !components.some(target => target.identity === id))) throw new ConfigurationError('Unknown outbound target');
      new ComponentGraphValidator().parse(components);
      const operations = Object.freeze(object.operations.map((entry: unknown) => new OperationPolicyValidator().parse(entry, components)));
      const keys = operations.map((entry) => JSON.stringify([entry.destination, entry.operation, entry.version]));
      if (new Set(keys).size !== keys.length) bad('Duplicate operation identity');
      this.config = Object.freeze({
        version: identifier(object.version, 'config version'),
        modules: new ModuleConfigValidator().parse(object.modules),
        limits: new MessageLimitsValidator().parse(object.limits),
        components,
        operations,
      });
      Object.freeze(this);
    } catch (error) {
      if (error instanceof FrameworkError && error.code === ErrorCode.CONFIGURATION_ERROR) throw error;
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
