import { FrameworkError } from '../protocol/FrameworkError.js';
import type { ResponseMessage } from '../protocol/Message.js';
import type { RuntimePrimitives } from '../protocol/RuntimePrimitives.js';
import { address, validateRequest } from '../protocol/validation.js';
import type { AbstractRouter } from '../routing/AbstractRouter.js';
import type { AbstractTransport } from '../transport/AbstractTransport.js';
import type { DispatchEndpoint } from '../transport/DispatchEndpoint.js';
import { MessageDispatcher } from './MessageDispatcher.js';
import { OperationRegistry } from './OperationRegistry.js';
import { assertMinimalPolicy, errorResponse } from './validation.js';

export interface ClientEndpointContext {
  readonly source: string;
  readonly replyTo?: string;
}

export interface RouterDispatcherOptions {
  readonly router: AbstractRouter;
  readonly registry: OperationRegistry;
  readonly transports: ReadonlyMap<string, AbstractTransport>;
  readonly runtime: RuntimePrimitives;
}

/** Ingress establishes provenance and cannot be replaced by a subclass method. */
export class RouterDispatcher {
  readonly #identity: string;
  readonly #registry: OperationRegistry;
  readonly #runtime: RuntimePrimitives;
  readonly #messages: MessageDispatcher;

  constructor(options: RouterDispatcherOptions) {
    this.#identity = options.router.identity;
    this.#registry = options.registry;
    if (options.router.config !== this.#registry.provider.component(this.#identity)) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Router and dispatcher must share a configuration snapshot');
    }
    this.#runtime = options.runtime;
    this.#messages = new MessageDispatcher({
      transports: options.transports,
      limits: options.registry.provider.config.limits,
      runtime: options.runtime,
    });
    const dependencies = this.#registry.provider.component(this.#identity).dependencies;
    for (const policy of this.#registry.provider.config.operations) {
      if (!policy.allowedCallers.includes(this.#identity)) continue;
      assertMinimalPolicy(policy);
      if (!dependencies.includes(policy.binding)) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Router target is not a declared dependency');
      }
      this.#messages.assertAvailable(policy);
    }
  }

  clientEndpoint(context: ClientEndpointContext): DispatchEndpoint {
    let source: string;
    let replyTo: string | undefined;
    try {
      if (context === null || typeof context !== 'object' || Array.isArray(context)) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid client endpoint context');
      }
      source = address(context.source);
      replyTo = context.replyTo === undefined ? undefined : address(context.replyTo);
      if (!source.startsWith('client://') || (replyTo !== undefined && !replyTo.startsWith('client://'))) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid client endpoint address');
      }
    } catch {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid trusted client endpoint context');
    }
    // Capture values so mutating a caller-owned context object cannot redirect a response.
    const dispatch = async (input: unknown): Promise<ResponseMessage> => {
      const limits = this.#registry.provider.config.limits;
      const incoming = validateRequest(input, limits, this.#runtime.now());
      // Ingress owns all provenance metadata. Policy is never copied from a client field.
      const request = validateRequest({
        ...incoming,
        routing: {
          source,
          destination: incoming.routing.destination,
          operation: incoming.routing.operation,
          operationVersion: incoming.routing.operationVersion,
          ...(replyTo === undefined ? {} : { replyTo }),
        },
        transit: { traceId: this.#runtime.nextId(), attempt: 0, hopCount: 1 },
      }, limits, this.#runtime.now());
      try {
        const policy = this.#registry.resolve(request);
        assertMinimalPolicy(policy);
        if (!policy.allowedCallers.includes(this.#identity)
          || !this.#registry.provider.component(this.#identity).dependencies.includes(policy.binding)) {
          throw new FrameworkError('POLICY_DENIED', 'Router is not allowed to invoke this operation');
        }
        return await this.#messages.dispatch(policy, request);
      } catch (error) {
        return errorResponse(request, error, this.#runtime, limits);
      }
    };
    return Object.freeze({ dispatch });
  }
}
