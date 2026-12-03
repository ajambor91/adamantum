import { ErrorCode } from '../constants/ErrorCode.js';
import { MessageType } from '../constants/MessageType.js';
import { JsonContentType,PayloadSchemaVersion,ProtocolVersion } from '../constants/ProtocolVersion.js';
import { DeadlineExceededError } from '../exceptions/DeadlineExceededError.js';
import { FrameworkError } from '../FrameworkError.js';
import type { Message,RequestMessage,ResponseMessage } from '../Message.js';
import type { MessageLimits } from '../MessageLimits.js';
import { JsonValidator } from './JsonValidator.js';
import { address,exactKeys,identifier,invalid,jsonObject,positiveInteger,utf8Length } from './validationHelpers.js';
export class EnvelopeValidator {
 constructor(readonly limits: MessageLimits) {}
 parse(value: unknown, response: boolean): Message {
 const limits = this.limits;
 const parseJson = (value: unknown, limits: MessageLimits) => new JsonValidator(limits).parse(value);
  let decoded: unknown = value;
  if (typeof value === 'string') {
    if (value.length > limits.maxMessageBytes || utf8Length(value) > limits.maxMessageBytes) {
      invalid('Message exceeds byte limit');
    }
    try {
      decoded = JSON.parse(value) as unknown;
    } catch {
      invalid('Malformed JSON');
    }
  }
  const copy = parseJson(decoded, limits);
  const root = jsonObject(copy, 'envelope');
  exactKeys(root, ['header', 'routing', 'payload', 'transit']);
  const header = jsonObject(root.header, 'header');
  exactKeys(header, ['version', 'type', 'messageId', 'createdAt', 'expiresAt',
    ...(response ? ['correlationId'] : [])]);
  if (header.version !== ProtocolVersion) invalid('Unsupported protocol version');
  if (response ? header.type !== MessageType.Response && header.type !== MessageType.Error : header.type !== MessageType.Request) {
    invalid('Unsupported message type');
  }
  identifier(header.messageId, 'message ID');
  if (response) identifier(header.correlationId, 'correlation ID');
  const createdAt = positiveInteger(header.createdAt, 'createdAt', true);
  const expiresAt = positiveInteger(header.expiresAt, 'expiresAt');
  if (expiresAt < createdAt || (!response && expiresAt === createdAt) ||
      expiresAt - createdAt > limits.maxLifetimeMs) invalid('Invalid message lifetime');
  const routing = jsonObject(root.routing, 'routing');
  exactKeys(routing, ['source', 'destination', 'operation', 'operationVersion'], ['replyTo']);
  address(routing.source);
  address(routing.destination);
  identifier(routing.operation, 'operation');
  positiveInteger(routing.operationVersion, 'operation version');
  if (routing.replyTo !== undefined) address(routing.replyTo);
  const payload = jsonObject(root.payload, 'payload');
  exactKeys(payload, ['schemaVersion', 'contentType', 'data']);
  if (payload.schemaVersion !== PayloadSchemaVersion || payload.contentType !== JsonContentType) {
    invalid('Unsupported payload format');
  }
  const transit = jsonObject(root.transit, 'transit');
  exactKeys(transit, ['traceId', 'attempt', 'hopCount']);
  identifier(transit.traceId, 'trace ID');
  positiveInteger(transit.attempt, 'attempt', true);
  positiveInteger(transit.hopCount, 'hop count', true);
  // The structure was checked field by field; parseJson created a frozen copy.
  return copy as unknown as Message;

 }
 request(value: unknown, now: number): RequestMessage { const limits = this.limits;
  const message = this.parse(value, false) as RequestMessage;
  if (message.header.createdAt > now) invalid('Message timestamp is in the future');
  if (message.header.expiresAt <= now) {
    throw new DeadlineExceededError('Message deadline exceeded');
  }
  if (message.transit.hopCount >= limits.maxHops) {
    throw new FrameworkError(ErrorCode.HOP_LIMIT_EXCEEDED, 'Message hop limit exceeded');
  }
  return message;

 }
 response(value: unknown): ResponseMessage { return this.parse(value, true) as ResponseMessage; }
}
