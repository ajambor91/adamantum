import type { RequestContext } from '../service/RequestContext.js';
import type { DependencyToken } from './DependencyToken.js';
import type { DependencyDefinition } from './DependencyDefinition.js';
import type { DependencyLease } from './DependencyLease.js';
export abstract class AbstractDependencyProvider<T = unknown> {
  abstract readonly token: DependencyToken<T>;
  abstract readonly kind: DependencyDefinition['provider'];
  abstract readonly capabilities: Readonly<Record<string, boolean>>;
  abstract validate(): void;
  abstract acquire(context: RequestContext): Promise<DependencyLease<T>>;
}
