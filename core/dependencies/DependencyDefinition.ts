export const DependencyProviderKind = { Local: 'local', Factory: 'factory' } as const;
export interface DependencyDefinition {
  readonly contract: string;
  readonly provider: typeof DependencyProviderKind[keyof typeof DependencyProviderKind];
  readonly binding: string;
  readonly allowedOperations: readonly string[];
  readonly capabilities: Readonly<Record<string, boolean>>;
}
