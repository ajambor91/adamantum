import { ConfigurationError } from '@adamantum/core';
/** Development-only profile. This restriction is not a production authentication mechanism. */
export class LoopbackEndpoint {
  readonly url: string;
  constructor(input: string) {
    try {
      const url = new URL(input);
      if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.search || url.hash) throw new Error();
      this.url = url.href; Object.freeze(this);
    } catch { throw new ConfigurationError('Only configured loopback HTTP endpoints are supported'); }
  }
}
