import type { Message } from '../Message.js';
export abstract class AbstractMessage<T extends Message = Message> {
  readonly #wire: T;
  protected constructor(wire: T) { this.#wire = wire; }
  toWire(): T { return this.#wire; }
}
