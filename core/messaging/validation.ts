import { OperationPolicyValues } from '../config/OperationPolicyValues.js';
import { SafeErrorMessages } from '../protocol/constants/SafeErrorMessages.js';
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


export function errorResponse(
  request: RequestMessage,
  error: unknown,
  runtime: RuntimePrimitives,
  limits: MessageLimits,
): ResponseMessage {
  const code = error instanceof FrameworkError && Object.hasOwn(SafeErrorMessages, error.code)
    ? error.code
    : ErrorCode.INTERNAL_ERROR;
  return createResponse(request, null, runtime, { code, message: SafeErrorMessages[code] }, limits);
}

export function assertMinimalPolicy(policy: OperationPolicy): void {
  // Repeated at every receiver; adding a module flag cannot enable an unimplemented path.
  if (policy.access !== OperationPolicyValues.Access.Public || policy.signing !== OperationPolicyValues.Signing.None
    || policy.delivery !== OperationPolicyValues.Delivery.Direct || policy.response !== OperationPolicyValues.Response.Inline
    || policy.persistence !== OperationPolicyValues.Persistence.None) {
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
