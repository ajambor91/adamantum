import { ConfigurationError } from '@adamantum/core';
export class LoopbackPeerAddress {
  readonly url: string;
  constructor(input: string) {
    try {
      const url = new URL(input);
      if (url.protocol !== 'ws:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.search || url.hash) throw new Error();
      this.url = url.href;Object.freeze(this);
    } catch { throw new ConfigurationError('Only configured loopback WS peers are supported'); }
  }
}
