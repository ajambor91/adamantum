import type { AbstractMessage } from '../messages/AbstractMessage.js';
export abstract class AbstractMessageCodec {
  abstract encode(message: AbstractMessage): string;
  abstract decode(input: string): AbstractMessage;
}
