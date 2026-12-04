import type { MessagePayloadDto } from './MessagePayloadDto.js';
import type { MessageRoutingDto } from './MessageRoutingDto.js';
import type { MessageTransitDto } from './MessageTransitDto.js';
import type { RequestHeaderDto } from './RequestHeaderDto.js';
export interface RequestMessageDto {
  readonly header: RequestHeaderDto;
  readonly routing: MessageRoutingDto;
  readonly payload: MessagePayloadDto;
  readonly transit: MessageTransitDto;
}
