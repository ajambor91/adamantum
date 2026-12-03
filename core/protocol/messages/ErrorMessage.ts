import { MessageType } from '../constants/MessageType.js';
import { ValidationError } from '../exceptions/ValidationError.js';
import type { ResponseMessage as ResponseDto } from '../Message.js';
import type { MessageLimits } from '../MessageLimits.js';
import { EnvelopeValidator } from '../validators/EnvelopeValidator.js';
import { AbstractMessage } from './AbstractMessage.js';
export class ErrorMessage extends AbstractMessage<ResponseDto> {
  constructor(wire: unknown, limits: MessageLimits) {
    const dto = new EnvelopeValidator(limits).response(wire);
    if (dto.header.type !== MessageType.Error) throw new ValidationError('Expected error message');
    super(dto); Object.freeze(this);
  }
}
