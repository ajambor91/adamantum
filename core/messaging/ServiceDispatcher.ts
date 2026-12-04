import { DependencyRegistry } from '../dependencies/DependencyRegistry.js';
import { DependencyResolver } from '../dependencies/DependencyResolver.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import type { ResponseMessage } from '../protocol/Message.js';
import type { RuntimePrimitives } from '../protocol/RuntimePrimitives.js';
import { ErrorCode } from '../protocol/constants/ErrorCode.js';
import { createResponse } from '../protocol/createResponse.js';
import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { OperationNotFoundError } from '../protocol/exceptions/OperationNotFoundError.js';
import { PolicyDeniedError } from '../protocol/exceptions/PolicyDeniedError.js';
import { ValidationError } from '../protocol/exceptions/ValidationError.js';
import { parseJson,validateRequest,validateResponse } from '../protocol/validation.js';
import type { AbstractService } from '../service/AbstractService.js';
import { registeredServiceHandlers } from '../service/AbstractService.js';
import type { RegisteredHandler } from '../service/RegisteredHandler.js';
import type { RequestContext } from '../service/RequestContext.js';
import type { DispatchEndpoint } from '../transport/DispatchEndpoint.js';
import { OperationRegistry } from './OperationRegistry.js';
import { assertDeadline,assertMinimalPolicy,errorResponse } from './validation.js';

export interface ServiceDispatcherOptions {
  readonly service: AbstractService;
  readonly registry: OperationRegistry;
  readonly dependencies?: DependencyRegistry;
  readonly runtime: RuntimePrimitives;
}

/** The runtime wraps a service with this dispatcher; the subclass is never an endpoint. */
export class ServiceDispatcher {
  readonly #identity: string;
  readonly #registry: OperationRegistry;
  readonly #resolver: DependencyResolver;
  readonly #handlers: ReadonlyMap<string, RegisteredHandler>;
  readonly #runtime: RuntimePrimitives;

  constructor(options: ServiceDispatcherOptions) {
    this.#identity = options.service.identity;
    this.#registry = options.registry;
    if (options.service.config !== this.#registry.provider.component(this.#identity)) {
      throw new ConfigurationError('Service and dispatcher must share a configuration snapshot');
    }
    this.#runtime = options.runtime;
    this.#resolver = new DependencyResolver(options.dependencies ?? new DependencyRegistry(), options.runtime, this.#registry.provider.config.limits);
    const handlers = new Map<string, RegisteredHandler>();
    for (const handler of registeredServiceHandlers(options.service)) {
      handlers.set(JSON.stringify([handler.operation, handler.version]), handler);
    }
    this.#handlers = handlers;
    const policies = this.#registry.forComponent(this.#identity);
    for (const policy of policies) {
      assertMinimalPolicy(policy);
      if (!handlers.has(JSON.stringify([policy.operation, policy.version]))) {
        throw new ConfigurationError('Configured operation has no service handler');
      }
      this.#resolver.validate(handlers.get(JSON.stringify([policy.operation, policy.version]))!.dependencies, policy.dependencies, options.service.config.dependencies);
    }
    for (const handler of handlers.values()) {
      if (!policies.some((policy) => policy.operation === handler.operation && policy.version === handler.version)) {
        throw new ConfigurationError('Service handler has no trusted operation policy');
      }
    }
  }

  /** Caller identity is assigned by the trusted adapter, never read from the envelope. */
  endpoint(callerIdentity: string): DispatchEndpoint {
    const dispatch = async (input: unknown): Promise<ResponseMessage> => {
      const request = validateRequest(input, this.#registry.provider.config.limits, this.#runtime.now());
      try {
        const policy = this.#registry.resolve(request);
        assertMinimalPolicy(policy);
        if (policy.binding !== this.#identity || !policy.allowedCallers.includes(callerIdentity)) {
          throw new PolicyDeniedError('Caller is not allowed to invoke this operation');
        }
        const handler = this.#handlers.get(JSON.stringify([policy.operation, policy.version]));
        if (handler === undefined) {
          throw new OperationNotFoundError('Operation handler is unavailable');
        }
        let parsedInput;
        try {
          parsedInput = parseJson(handler.parseInput(request.payload.data), this.#registry.provider.config.limits);
        } catch {
          throw new ValidationError('Operation input is invalid');
        }
        const context: RequestContext = Object.freeze({
          callerIdentity,
          messageId: request.header.messageId,
          traceId: request.transit.traceId,
          source: request.routing.source,
          ...(request.routing.replyTo === undefined ? {} : { replyTo: request.routing.replyTo }),
          policyVersion: this.#registry.provider.config.version,
          operation: policy.operation,
          expiresAt: request.header.expiresAt,
          hopCount: request.transit.hopCount,
        });
        assertDeadline(request, this.#runtime);
        const scope = await this.#resolver.resolve(handler.dependencies, policy.dependencies, context);
        try {
        let output: unknown;
        try {
          output = await handler.invoke(parsedInput, context, scope.dependencies);
        } catch {
          // Handler exceptions may contain credentials or business data, including FrameworkError.
          throw new FrameworkError(ErrorCode.INTERNAL_ERROR, 'Operation failed');
        }
        assertDeadline(request, this.#runtime);
        let parsedOutput;
        try {
          parsedOutput = parseJson(handler.parseOutput(output), this.#registry.provider.config.limits);
        } catch {
          throw new FrameworkError(ErrorCode.INTERNAL_ERROR, 'Operation produced an invalid response');
        }
        const response = createResponse(request, parsedOutput, this.#runtime, undefined,
          this.#registry.provider.config.limits);
        return validateResponse(response, this.#registry.provider.config.limits);
        } finally { await scope.close(); }
      } catch (error) {
        return errorResponse(request, error, this.#runtime, this.#registry.provider.config.limits);
      }
    };
    return Object.freeze({ dispatch });
  }
}
