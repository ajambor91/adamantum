import type { ErrorCode } from './ErrorCode.js';
export const SafeErrorMessages: Readonly<Record<ErrorCode, string>> = Object.freeze({
  VALIDATION_ERROR: 'Message or operation input is invalid',
  CONFIGURATION_ERROR: 'Required runtime configuration is unavailable',
  OPERATION_NOT_FOUND: 'Operation is not registered',
  POLICY_DENIED: 'Operation is denied by policy',
  DEADLINE_EXCEEDED: 'Message deadline exceeded',
  HOP_LIMIT_EXCEEDED: 'Message hop limit exceeded',
  UNSUPPORTED_CAPABILITY: 'Required capability is unavailable',
  TRANSPORT_ERROR: 'Transport request failed',
  INTERNAL_ERROR: 'Operation failed',
});

