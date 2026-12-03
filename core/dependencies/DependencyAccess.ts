import type { MessageLimits } from '../protocol/MessageLimits.js';
import type { RequestContext } from '../service/RequestContext.js';
export interface DependencyAccess {
  readonly limits: MessageLimits;
  readonly context: RequestContext;
  readonly allowedOperations: readonly string[];
  assertActive(): void;
  assertAllowed(operation: string): void;
}
