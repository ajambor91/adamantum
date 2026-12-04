import { MessageType } from '../constants/MessageType.js';
import type { MessageLimits } from '../MessageLimits.js';
import { DEFAULT_LIMITS } from '../MessageLimits.js';
import { AbstractMessage } from '../messages/AbstractMessage.js';
import { ErrorMessage } from '../messages/ErrorMessage.js';
import { RequestMessage } from '../messages/RequestMessage.js';
import { ResponseMessage } from '../messages/ResponseMessage.js';
import type { RuntimePrimitives } from '../RuntimePrimitives.js';
import { EnvelopeValidator } from '../validators/EnvelopeValidator.js';
import { JsonValidator } from '../validators/JsonValidator.js';
import { AbstractMessageCodec } from './AbstractMessageCodec.js';
/** UTF-8 bytes are bounded/decoded by transport; this codec owns the JSON text profile. */
export class JsonMessageCodec extends AbstractMessageCodec {
  constructor(readonly runtime: RuntimePrimitives, readonly limits: MessageLimits = DEFAULT_LIMITS) { super(); }
  encode(message: AbstractMessage): string {
    const wire = new JsonValidator(this.limits).parse(message.toWire());
    const validator = new EnvelopeValidator(this.limits);
    try { return JSON.stringify(validator.response(wire)); } catch { return JSON.stringify(validator.request(wire, this.runtime.now())); }
  }
  decode(input: string): AbstractMessage {
    const validator = new EnvelopeValidator(this.limits);
    let dto;
    try { dto = validator.response(input); } catch { return new RequestMessage(input, this.limits, this.runtime.now()); }
    return dto.header.type === MessageType.Error ? new ErrorMessage(dto, this.limits) : new ResponseMessage(dto, this.limits);
  }
}
