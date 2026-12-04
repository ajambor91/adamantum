import type { OperationPolicy } from '../config/OperationPolicy.js';
import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { TransportError } from '../protocol/exceptions/TransportError.js';
import { UnsupportedCapabilityError } from '../protocol/exceptions/UnsupportedCapabilityError.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import type { RequestMessage,ResponseMessage } from '../protocol/Message.js';
import type { MessageLimits } from '../protocol/MessageLimits.js';
import type { RuntimePrimitives } from '../protocol/RuntimePrimitives.js';
import { validateResponse } from '../protocol/validation.js';
import type { AbstractTransport } from '../transport/AbstractTransport.js';
import { assertDeadline,assertMinimalPolicy,validTransport } from './validation.js';

export interface MessageDispatcherOptions {
  readonly transports: ReadonlyMap<string, AbstractTransport>;
  readonly limits: MessageLimits;
  readonly runtime: RuntimePrimitives;
}

/** Transport selection comes exclusively from the trusted registry policy. */
export class MessageDispatcher {
  readonly #transports: ReadonlyMap<string, AbstractTransport>;
  readonly #limits: MessageLimits;
  readonly #runtime: RuntimePrimitives;

  constructor(options: MessageDispatcherOptions) {
    this.#transports = new Map(options.transports);
    this.#limits = options.limits;
    this.#runtime = options.runtime;
  }

  assertAvailable(policy: OperationPolicy): void {
    const transport = this.#transports.get(policy.transport);
    if (!validTransport(transport)) {
      throw new ConfigurationError('Configured transport adapter is invalid');
    }
    let hasBinding: unknown;
    try {
      hasBinding = transport.hasBinding(policy.binding);
    } catch {
      throw new ConfigurationError('Configured transport binding is unavailable');
    }
    if (hasBinding !== true) {
      throw new ConfigurationError('Configured transport binding is unavailable');
    }
    if (transport.capabilities.request !== true) {
      throw new UnsupportedCapabilityError('Inline response requires request capability');
    }
  }

  async dispatch(policy: OperationPolicy, request: RequestMessage): Promise<ResponseMessage> {
    assertMinimalPolicy(policy);
    this.assertAvailable(policy);
    assertDeadline(request, this.#runtime);
    const transport = this.#transports.get(policy.transport);
    if (transport === undefined) {
      throw new ConfigurationError('Configured transport is unavailable');
    }
    let result: unknown;
    try {
      result = await transport.request(policy.binding, request);
    } catch (error) {
      if (error instanceof FrameworkError) throw error;
      throw new TransportError('Transport request failed');
    }
    assertDeadline(request, this.#runtime);
    let response: ResponseMessage;
    try {
      response = validateResponse(result, this.#limits);
    } catch {
      throw new TransportError('Transport returned an invalid response');
    }
    if (response.header.correlationId !== request.header.messageId
      || response.header.messageId === request.header.messageId
      || response.routing.source !== request.routing.destination
      || response.routing.destination !== request.routing.source
      || response.routing.operation !== request.routing.operation
      || response.routing.operationVersion !== request.routing.operationVersion) {
      throw new TransportError('Transport returned an unrelated response');
    }
    return response;
  }
}
