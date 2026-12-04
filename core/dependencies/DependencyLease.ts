export interface DependencyLease<T = unknown> {
  readonly value: T;
  readonly dispose?: () => void | Promise<void>;
}
