import type { JsonValue } from './JsonValue.js';
import type { RequestMessage,ResponseMessage } from './Message.js';
import type { MessageLimits } from './MessageLimits.js';
import { DEFAULT_LIMITS } from './MessageLimits.js';
import { EnvelopeValidator } from './validators/EnvelopeValidator.js';
import { JsonValidator } from './validators/JsonValidator.js';
export { address,exactKeys,identifier,jsonObject,positiveInteger } from './validators/validationHelpers.js';
export function parseJson(value: unknown, limits: Pick<MessageLimits, 'maxMessageBytes' | 'maxJsonDepth'> = DEFAULT_LIMITS): JsonValue { return new JsonValidator(limits).parse(value); }
export function validateRequest(value: unknown, limits: MessageLimits, now: number): RequestMessage { return new EnvelopeValidator(limits).request(value, now); }
export function validateResponse(value: unknown, limits: MessageLimits): ResponseMessage { return new EnvelopeValidator(limits).response(value); }
