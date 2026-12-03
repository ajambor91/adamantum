export interface OperationPolicy {
  readonly destination: string;
  readonly operation: string;
  readonly version: number;
  readonly access: 'public' | 'authenticated' | 'authorized' | 'system';
  readonly signing: 'none' | 'authorization-jwt';
  readonly delivery: 'direct' | 'queued';
  readonly dataAccess: 'none' | 'direct' | 'gateway';
  readonly persistence: 'none' | 'metadata' | 'reliable';
  readonly response: 'inline' | 'egress';
  readonly transport: string;
  readonly binding: string;
  readonly allowedCallers: readonly string[];
  readonly database?: string;
}
