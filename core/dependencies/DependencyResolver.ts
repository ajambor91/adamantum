import { DEFAULT_LIMITS } from '../protocol/MessageLimits.js';
import type { MessageLimits } from '../protocol/MessageLimits.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import type { RuntimePrimitives } from '../protocol/RuntimePrimitives.js';
import type { RequestContext } from '../service/RequestContext.js';
import type { DependencyDefinition } from './DependencyDefinition.js';
import type { DependencySpec } from './DependencySpec.js';
import { DependencyRegistry } from './DependencyRegistry.js';
import { DependencyScope } from './DependencyScope.js';
/** Runtime-only coordinator. Business handlers receive the result, never this resolver. */
export class DependencyResolver {
  constructor(readonly registry: DependencyRegistry, readonly runtime: RuntimePrimitives, readonly limits: MessageLimits = DEFAULT_LIMITS) {}
  validate(spec: DependencySpec, bindings: Readonly<Record<string, DependencyDefinition>>, declared: readonly string[]): void {
    if (Object.keys(spec).length !== Object.keys(bindings).length) throw new FrameworkError('CONFIGURATION_ERROR', 'Dependency aliases do not match');
    for (const [alias, token] of Object.entries(spec)) {
      const definition = bindings[alias];
      if (!definition || !declared.includes(definition.binding)) throw new FrameworkError('CONFIGURATION_ERROR', 'Undeclared operation dependency');
      const provider = this.registry.get(definition.binding);
      if (provider.token !== token || definition.contract !== token.id || provider.kind !== definition.provider) throw new FrameworkError('CONFIGURATION_ERROR', 'Dependency contract/provider mismatch');
      for (const [capability, required] of Object.entries(definition.capabilities)) {
        if (provider.capabilities[capability] !== required) throw new FrameworkError('UNSUPPORTED_CAPABILITY', 'Dependency capability unavailable');
      }
      provider.validate();
    }
  }
  async resolve(spec: DependencySpec, definitions: Readonly<Record<string, DependencyDefinition>>, context: RequestContext) {
    const scope = new DependencyScope();
    const dependencies: Record<string, unknown> = {};
    const assertActive = () => {
      if (!scope.active) throw new FrameworkError('POLICY_DENIED', 'Dependency scope is closed');
      if (this.runtime.now() >= context.expiresAt) throw new FrameworkError('DEADLINE_EXCEEDED', 'Dependency deadline exceeded');
    };
    try {
      for (const [alias, token] of Object.entries(spec)) {
        assertActive();
        const definition = definitions[alias];
        if (!definition) throw new FrameworkError('CONFIGURATION_ERROR', 'Missing dependency alias');
        const lease = await this.registry.get(definition.binding).acquire(context);
        if (!lease || (lease.dispose !== undefined && typeof lease.dispose !== 'function')) throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid dependency lease');
        scope.add(lease.dispose?.bind(lease));
        assertActive();
        dependencies[alias] = token.createScope(lease.value, Object.freeze({ context, limits: this.limits, allowedOperations: definition.allowedOperations, assertActive,
          assertAllowed: (operation: string) => { assertActive(); if (!definition.allowedOperations.includes(operation)) throw new FrameworkError('POLICY_DENIED', 'Dependency operation denied'); },
        }));
      }
      return { dependencies: Object.freeze(dependencies), close: () => scope.close() };
    } catch (error) { await scope.close(); throw error; }
  }
}
