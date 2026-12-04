import type { OperationPolicyValues } from './OperationPolicyValues.js';
import type { DependencyDefinition } from '../dependencies/DependencyDefinition.js';
export interface OperationPolicy {
  readonly destination: string;
  readonly operation: string;
  readonly version: number;
  readonly access: typeof OperationPolicyValues.Access[keyof typeof OperationPolicyValues.Access];
  readonly signing: typeof OperationPolicyValues.Signing[keyof typeof OperationPolicyValues.Signing];
  readonly delivery: typeof OperationPolicyValues.Delivery[keyof typeof OperationPolicyValues.Delivery];
  readonly dependencies: Readonly<Record<string, DependencyDefinition>>;
  readonly persistence: typeof OperationPolicyValues.Persistence[keyof typeof OperationPolicyValues.Persistence];
  readonly response: typeof OperationPolicyValues.Response[keyof typeof OperationPolicyValues.Response];
  readonly transport: string;
  readonly binding: string;
  readonly allowedCallers: readonly string[];
}
