import type { MessagePayloadDto } from './MessagePayloadDto.js';
import type { MessageRoutingDto } from './MessageRoutingDto.js';
import type { MessageTransitDto } from './MessageTransitDto.js';
import type { ResponseHeaderDto } from './ResponseHeaderDto.js';
export interface ResponseMessageDto {
  readonly header: ResponseHeaderDto;
  readonly routing: MessageRoutingDto;
  readonly payload: MessagePayloadDto;
  readonly transit: MessageTransitDto;
}
