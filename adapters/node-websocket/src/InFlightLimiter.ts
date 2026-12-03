import { UnsupportedCapabilityError } from '@adamantum/core';
/** Holds capacity until work completes, even after its socket has disconnected. */
export class InFlightLimiter {
  #active = 0;
  constructor(readonly limit: number) {}
  acquire(): () => void {
    if (this.#active >= this.limit) throw new UnsupportedCapabilityError('WS execution capacity reached');
    this.#active++;
    let released = false;
    return () => { if (!released) { released = true;this.#active--; } };
  }
}
