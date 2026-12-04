export interface RequestContext {
  readonly callerIdentity: string;
  readonly messageId: string;
  readonly traceId: string;
  readonly source: string;
  readonly replyTo?: string;
  readonly policyVersion: string;
  readonly operation: string;
  readonly expiresAt: number;
  readonly hopCount: number;
}
