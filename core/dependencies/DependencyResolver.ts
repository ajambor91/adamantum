import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { DeadlineExceededError } from '../protocol/exceptions/DeadlineExceededError.js';
import { PolicyDeniedError } from '../protocol/exceptions/PolicyDeniedError.js';
import { UnsupportedCapabilityError } from '../protocol/exceptions/UnsupportedCapabilityError.js';
import type { MessageLimits } from '../protocol/MessageLimits.js';
import { DEFAULT_LIMITS } from '../protocol/MessageLimits.js';
import type { RuntimePrimitives } from '../protocol/RuntimePrimitives.js';
import type { RequestContext } from '../service/RequestContext.js';
import type { DependencyDefinition } from './DependencyDefinition.js';
import { DependencyRegistry } from './DependencyRegistry.js';
import { DependencyScope } from './DependencyScope.js';
import type { DependencySpec } from './DependencySpec.js';
/** Runtime-only coordinator. Business handlers receive the result, never this resolver. */
export class DependencyResolver {
  constructor(readonly registry: DependencyRegistry, readonly runtime: RuntimePrimitives, readonly limits: MessageLimits = DEFAULT_LIMITS) {}
  validate(spec: DependencySpec, bindings: Readonly<Record<string, DependencyDefinition>>, declared: readonly string[]): void {
    if (Object.keys(spec).length !== Object.keys(bindings).length) throw new ConfigurationError('Dependency aliases do not match');
    for (const [alias, token] of Object.entries(spec)) {
      const definition = bindings[alias];
      if (!definition || !declared.includes(definition.binding)) throw new ConfigurationError('Undeclared operation dependency');
      const provider = this.registry.get(definition.binding);
      if (provider.token !== token || definition.contract !== token.id || provider.kind !== definition.provider) throw new ConfigurationError('Dependency contract/provider mismatch');
      for (const [capability, required] of Object.entries(definition.capabilities)) {
        if (provider.capabilities[capability] !== required) throw new UnsupportedCapabilityError('Dependency capability unavailable');
      }
      provider.validate();
    }
  }
  async resolve(spec: DependencySpec, definitions: Readonly<Record<string, DependencyDefinition>>, context: RequestContext) {
    const scope = new DependencyScope();
    const dependencies: Record<string, unknown> = {};
    const assertActive = () => {
      if (!scope.active) throw new PolicyDeniedError('Dependency scope is closed');
      if (this.runtime.now() >= context.expiresAt) throw new DeadlineExceededError('Dependency deadline exceeded');
    };
    try {
      for (const [alias, token] of Object.entries(spec)) {
        assertActive();
        const definition = definitions[alias];
        if (!definition) throw new ConfigurationError('Missing dependency alias');
        const lease = await this.registry.get(definition.binding).acquire(context);
        if (!lease || (lease.dispose !== undefined && typeof lease.dispose !== 'function')) throw new ConfigurationError('Invalid dependency lease');
        scope.add(lease.dispose?.bind(lease));
        assertActive();
        dependencies[alias] = token.createScope(lease.value, Object.freeze({ context, limits: this.limits, allowedOperations: definition.allowedOperations, assertActive,
          assertAllowed: (operation: string) => { assertActive(); if (!definition.allowedOperations.includes(operation)) throw new PolicyDeniedError('Dependency operation denied'); },
        }));
      }
      return { dependencies: Object.freeze(dependencies), close: () => scope.close() };
    } catch (error) { await scope.close(); throw error; }
  }
}
