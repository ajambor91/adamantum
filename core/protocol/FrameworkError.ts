export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'CONFIGURATION_ERROR'
  | 'OPERATION_NOT_FOUND'
  | 'POLICY_DENIED'
  | 'DEADLINE_EXCEEDED'
  | 'HOP_LIMIT_EXCEEDED'
  | 'UNSUPPORTED_CAPABILITY'
  | 'TRANSPORT_ERROR'
  | 'INTERNAL_ERROR';

export class FrameworkError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message);
    this.name = 'FrameworkError';
  }
}
