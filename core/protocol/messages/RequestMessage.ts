import type { RequestMessage as RequestDto } from '../Message.js';
import type { MessageLimits } from '../MessageLimits.js';
import { EnvelopeValidator } from '../validators/EnvelopeValidator.js';
import { AbstractMessage } from './AbstractMessage.js';
export class RequestMessage extends AbstractMessage<RequestDto> {
  constructor(wire: unknown, limits: MessageLimits, now: number) { super(new EnvelopeValidator(limits).request(wire, now)); Object.freeze(this); }
}
