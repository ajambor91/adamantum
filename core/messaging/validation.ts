import type { OperationPolicy } from '../config/OperationPolicy.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import type { RequestMessage,ResponseMessage } from '../protocol/Message.js';
import type { MessageLimits } from '../protocol/MessageLimits.js';
import type { RuntimePrimitives } from '../protocol/RuntimePrimitives.js';
import { ErrorCode } from '../protocol/constants/ErrorCode.js';
import { createResponse } from '../protocol/createResponse.js';
import { DeadlineExceededError } from '../protocol/exceptions/DeadlineExceededError.js';
import { PolicyDeniedError } from '../protocol/exceptions/PolicyDeniedError.js';
import type { AbstractTransport } from '../transport/AbstractTransport.js';

const safeMessages: Readonly<Record<ErrorCode, string>> = Object.freeze({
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

export function errorResponse(
  request: RequestMessage,
  error: unknown,
  runtime: RuntimePrimitives,
  limits: MessageLimits,
): ResponseMessage {
  const code = error instanceof FrameworkError && Object.hasOwn(safeMessages, error.code)
    ? error.code
    : ErrorCode.INTERNAL_ERROR;
  return createResponse(request, null, runtime, { code, message: safeMessages[code] }, limits);
}

export function assertMinimalPolicy(policy: OperationPolicy): void {
  // Repeated at every receiver; adding a module flag cannot enable an unimplemented path.
  if (policy.access !== 'public' || policy.signing !== 'none'
    || policy.delivery !== 'direct' || policy.response !== 'inline'
    || policy.persistence !== 'none') {
    throw new PolicyDeniedError('Operation requires an unsupported policy');
  }
}

export function assertDeadline(request: RequestMessage, runtime: RuntimePrimitives): void {
  if (runtime.now() >= request.header.expiresAt) {
    throw new DeadlineExceededError('Message deadline exceeded');
  }
}

export function validTransport(value: unknown): value is AbstractTransport {
  if (value === null || typeof value !== 'object') return false;
  try {
    const transport = value as Partial<AbstractTransport>;
    return typeof transport.hasBinding === 'function' && typeof transport.request === 'function'
      && transport.capabilities !== null && typeof transport.capabilities === 'object'
      && typeof transport.capabilities.request === 'boolean'
      && typeof transport.capabilities.send === 'boolean'
      && typeof transport.capabilities.durable === 'boolean';
  } catch {
    return false;
  }
}
