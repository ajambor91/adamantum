import { MessageType } from './constants/MessageType.js';
import { JsonContentType,PayloadSchemaVersion,ProtocolVersion } from './constants/ProtocolVersion.js';
import type { ErrorCode } from './FrameworkError.js';
import type { JsonValue } from './JsonValue.js';
import type { RequestMessage,ResponseMessage } from './Message.js';
import type { MessageLimits } from './MessageLimits.js';
import { DEFAULT_LIMITS } from './MessageLimits.js';
import type { RuntimePrimitives } from './RuntimePrimitives.js';
import { parseJson } from './validation.js';

export function createResponse(
  request: RequestMessage,
  data: JsonValue,
  runtime: RuntimePrimitives,
  error?: { readonly code: ErrorCode; readonly message: string },
  limits: MessageLimits = DEFAULT_LIMITS,
): ResponseMessage {
  const now = runtime.now();
  return parseJson({
    header: {
      version: ProtocolVersion,
      type: error ? MessageType.Error : MessageType.Response,
      messageId: runtime.nextId(),
      correlationId: request.header.messageId,
      createdAt: now,
      expiresAt: Math.max(now, request.header.expiresAt),
    },
    routing: {
      source: request.routing.destination,
      destination: request.routing.source,
      operation: request.routing.operation,
      operationVersion: request.routing.operationVersion,
    },
    payload: { schemaVersion: PayloadSchemaVersion, contentType: JsonContentType, data: error ? { ...error } : data },
    transit: { ...request.transit },
  }, limits) as unknown as ResponseMessage;
}
