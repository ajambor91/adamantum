export interface ComponentConfig {
  readonly outbound?: readonly string[];
  readonly identity: string;
  /** Logical dependency IDs; binding objects belong to Env, never Config. */
  readonly dependencies: readonly string[];
}
