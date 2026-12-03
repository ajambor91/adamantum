import type { DispatchEndpoint,MessageLimits,RequestMessage,ResponseMessage } from '@adamantum/core';
import { AbstractTransport,DEFAULT_LIMITS,ErrorCode,FrameworkError,parseJson } from '@adamantum/core';
import { configuredIdentifier,protectConfiguration } from './configuration.js';

/** Fixed, local endpoint bindings. No endpoint is resolved from an address or URL. */
export class InMemoryTransport extends AbstractTransport {
  readonly capabilities = Object.freeze({ request: true, send: true, durable: false });
  readonly config: Readonly<{ kind: 'in-memory'; limits: MessageLimits }>;
  readonly #bindings: ReadonlyMap<string, DispatchEndpoint>;

  constructor(bindings: ReadonlyMap<string, DispatchEndpoint>, limits: MessageLimits = DEFAULT_LIMITS) {
    super();
    this.config = Object.freeze({ kind: 'in-memory', limits: Object.freeze({ ...limits }) });
    parseJson(null, this.config.limits);
    if (bindings == null || typeof bindings[Symbol.iterator] !== 'function') {
      throw new FrameworkError(ErrorCode.CONFIGURATION_ERROR, 'Endpoint bindings must be a map');
    }
    const snapshot = new Map<string, DispatchEndpoint>();
    for (const [name, endpoint] of bindings) {
      configuredIdentifier(name);
      if (typeof endpoint?.dispatch !== 'function') {
        throw new FrameworkError(ErrorCode.CONFIGURATION_ERROR, 'Invalid in-memory endpoint binding');
      }
      snapshot.set(name, Object.freeze({ dispatch: endpoint.dispatch.bind(endpoint) }));
    }
    this.#bindings = snapshot;
    protectConfiguration(this);
  }

  hasBinding(binding: string): boolean {
    return this.#bindings.has(binding);
  }

  async request(binding: string, message: RequestMessage): Promise<ResponseMessage> {
    const endpoint = this.#bindings.get(binding);
    if (!endpoint) {
      throw new FrameworkError(ErrorCode.TRANSPORT_ERROR, 'In-memory binding unavailable');
    }
    // Crossing the adapter boundary copies data, just as a serialized transport would.
    let response: ResponseMessage;
    try {
      response = await endpoint.dispatch(parseJson(message, this.config.limits));
    } catch (error) {
      if (error instanceof FrameworkError) throw error;
      throw new FrameworkError(ErrorCode.TRANSPORT_ERROR, 'In-memory endpoint failed');
    }
    return parseJson(response, this.config.limits) as unknown as ResponseMessage;
  }
}
