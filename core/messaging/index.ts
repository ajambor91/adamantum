import type { ConfigProvider, GatewayOperationPolicy, OperationPolicy } from '../config/index.js';
import { registeredGatewayOperations } from '../gateway/index.js';
import type { AbstractGateway, RegisteredGatewayOperation } from '../gateway/index.js';
import type { AbstractDatabaseAdapter, DatabaseAccessMode, DatabaseExecutionContext } from '../persistence/index.js';
import {
  address,
  createResponse,
  FrameworkError,
  parseJson,
  validateRequest,
  validateResponse,
} from '../protocol/index.js';
import type {
  ErrorCode,
  JsonValue,
  MessageLimits,
  RequestMessage,
  ResponseMessage,
  RuntimePrimitives,
} from '../protocol/index.js';
import type { AbstractRouter } from '../routing/index.js';
import { registeredServiceHandlers } from '../service/index.js';
import type { AbstractService, RegisteredHandler, RequestContext } from '../service/index.js';
import type { AbstractTransport, DispatchEndpoint } from '../transport/index.js';

const operationKey = (destination: string, operation: string, version: number): string =>
  JSON.stringify([destination, operation, version]);

/** A snapshot of trusted operation metadata shared by ingress and service. */
export class OperationRegistry {
  readonly provider: ConfigProvider;
  readonly #operations = new Map<string, OperationPolicy>();

  constructor(provider: ConfigProvider) {
    this.provider = provider;
    for (const policy of provider.config.operations) {
      const key = operationKey(policy.destination, policy.operation, policy.version);
      if (this.#operations.has(key)) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Duplicate operation policy');
      }
      this.#operations.set(key, policy);
    }
    Object.freeze(this);
  }

  resolve(request: RequestMessage): OperationPolicy {
    const policy = this.#operations.get(operationKey(
      request.routing.destination, request.routing.operation, request.routing.operationVersion,
    ));
    if (policy === undefined) {
      throw new FrameworkError('OPERATION_NOT_FOUND', 'Operation is not registered');
    }
    return policy;
  }

  forComponent(identity: string): readonly OperationPolicy[] {
    return Object.freeze([...this.#operations.values()].filter((policy) => policy.binding === identity));
  }
}

const safeMessages: Readonly<Record<ErrorCode, string>> = Object.freeze({
  VALIDATION_ERROR: 'Message or operation input is invalid',
  CONFIGURATION_ERROR: 'Required runtime configuration is unavailable',
  OPERATION_NOT_FOUND: 'Operation is not registered',
  POLICY_DENIED: 'Operation is denied by policy',
  DEADLINE_EXCEEDED: 'Message deadline exceeded',
  HOP_LIMIT_EXCEEDED: 'Message hop limit exceeded',
  UNSUPPORTED_CAPABILITY: 'Required capability is unavailable',
  TRANSPORT_ERROR: 'Transport request failed',
  INTERNAL_ERROR: 'Operation failed',
});

function errorResponse(
  request: RequestMessage,
  error: unknown,
  runtime: RuntimePrimitives,
  limits: MessageLimits,
): ResponseMessage {
  const code = error instanceof FrameworkError && Object.hasOwn(safeMessages, error.code)
    ? error.code
    : 'INTERNAL_ERROR';
  return createResponse(request, null, runtime, { code, message: safeMessages[code] }, limits);
}

function assertSupportedPolicy(policy: OperationPolicy): void {
  // Repeated at every receiver; adding a module flag cannot enable an unimplemented path.
  if (policy.access !== 'public' || policy.signing !== 'none'
    || policy.delivery !== 'direct' || policy.response !== 'inline'
    || policy.persistence !== 'none'
    || (policy.dataAccess !== 'none' && policy.dataAccess !== 'direct' && policy.dataAccess !== 'gateway')) {
    throw new FrameworkError('POLICY_DENIED', 'Operation requires an unsupported policy');
  }
}

function assertDeadline(request: RequestMessage, runtime: RuntimePrimitives): void {
  if (runtime.now() >= request.header.expiresAt) {
    throw new FrameworkError('DEADLINE_EXCEEDED', 'Message deadline exceeded');
  }
}

function validDatabaseAdapter(value: unknown): value is AbstractDatabaseAdapter {
  if (value === null || typeof value !== 'object') return false;
  try {
    const adapter = value as Partial<AbstractDatabaseAdapter>;
    return typeof adapter.execute === 'function'
      && (adapter.accessMode === undefined || adapter.accessMode === 'direct' || adapter.accessMode === 'gateway')
      && adapter.capabilities !== null && typeof adapter.capabilities === 'object'
      && typeof adapter.capabilities.durable === 'boolean'
      && typeof adapter.capabilities.atomicBatch === 'boolean';
  } catch {
    return false;
  }
}

function assertDatabaseMode(adapter: AbstractDatabaseAdapter, mode: DatabaseAccessMode): void {
  if ((adapter.accessMode ?? 'direct') !== mode) {
    throw new FrameworkError('CONFIGURATION_ERROR', 'Database adapter access mode does not match operation policy');
  }
}

function requestDatabase(
  adapter: AbstractDatabaseAdapter,
  request: RequestMessage,
  runtime: RuntimePrimitives,
  limits: MessageLimits,
): AbstractDatabaseAdapter {
  const context: DatabaseExecutionContext = Object.freeze({
    messageId: request.header.messageId,
    traceId: request.transit.traceId,
    expiresAt: request.header.expiresAt,
    hopCount: request.transit.hopCount,
  });
  const execute = adapter.execute.bind(adapter);
  // This facade belongs to one invocation. A handler cannot supply a later deadline.
  return Object.freeze({
    accessMode: adapter.accessMode ?? 'direct',
    capabilities: Object.freeze({ ...adapter.capabilities }),
    async execute(operation: string, parameters: JsonValue) {
      assertDeadline(request, runtime);
      const input = parseJson(parameters, limits);
      assertDeadline(request, runtime);
      const result = await execute(operation, input, context);
      assertDeadline(request, runtime);
      return parseJson(result, limits);
    },
  });
}

function validTransport(value: unknown): value is AbstractTransport {
  if (value === null || typeof value !== 'object') return false;
  try {
    const transport = value as Partial<AbstractTransport>;
    return typeof transport.hasBinding === 'function' && typeof transport.request === 'function'
      && transport.capabilities !== null && typeof transport.capabilities === 'object'
      && typeof transport.capabilities.request === 'boolean'
      && typeof transport.capabilities.send === 'boolean'
      && typeof transport.capabilities.durable === 'boolean';
  } catch {
    return false;
  }
}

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
      throw new FrameworkError('CONFIGURATION_ERROR', 'Configured transport adapter is invalid');
    }
    let hasBinding: unknown;
    try {
      hasBinding = transport.hasBinding(policy.binding);
    } catch {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Configured transport binding is unavailable');
    }
    if (hasBinding !== true) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Configured transport binding is unavailable');
    }
    if (transport.capabilities.request !== true) {
      throw new FrameworkError('UNSUPPORTED_CAPABILITY', 'Inline response requires request capability');
    }
  }

  async dispatch(policy: OperationPolicy, request: RequestMessage): Promise<ResponseMessage> {
    assertSupportedPolicy(policy);
    this.assertAvailable(policy);
    assertDeadline(request, this.#runtime);
    const transport = this.#transports.get(policy.transport);
    if (transport === undefined) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Configured transport is unavailable');
    }
    let result: unknown;
    try {
      result = await transport.request(policy.binding, request);
    } catch (error) {
      if (error instanceof FrameworkError) throw error;
      throw new FrameworkError('TRANSPORT_ERROR', 'Transport request failed');
    }
    assertDeadline(request, this.#runtime);
    let response: ResponseMessage;
    try {
      response = validateResponse(result, this.#limits);
    } catch {
      throw new FrameworkError('TRANSPORT_ERROR', 'Transport returned an invalid response');
    }
    if (response.header.correlationId !== request.header.messageId
      || response.header.messageId === request.header.messageId
      || response.routing.source !== request.routing.destination
      || response.routing.destination !== request.routing.source
      || response.routing.operation !== request.routing.operation
      || response.routing.operationVersion !== request.routing.operationVersion) {
      throw new FrameworkError('TRANSPORT_ERROR', 'Transport returned an unrelated response');
    }
    return response;
  }
}

export interface ServiceDispatcherOptions {
  readonly service: AbstractService;
  readonly registry: OperationRegistry;
  readonly databases?: ReadonlyMap<string, AbstractDatabaseAdapter>;
  readonly runtime: RuntimePrimitives;
}

/** The runtime wraps a service with this dispatcher; the subclass is never an endpoint. */
export class ServiceDispatcher {
  readonly #identity: string;
  readonly #registry: OperationRegistry;
  readonly #databases: ReadonlyMap<string, AbstractDatabaseAdapter>;
  readonly #handlers: ReadonlyMap<string, RegisteredHandler>;
  readonly #runtime: RuntimePrimitives;

  constructor(options: ServiceDispatcherOptions) {
    this.#identity = options.service.identity;
    this.#registry = options.registry;
    if (options.service.config !== this.#registry.provider.component(this.#identity)) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Service and dispatcher must share a configuration snapshot');
    }
    this.#runtime = options.runtime;
    this.#databases = new Map(options.databases ?? []);
    const handlers = new Map<string, RegisteredHandler>();
    for (const handler of registeredServiceHandlers(options.service)) {
      handlers.set(JSON.stringify([handler.operation, handler.version]), handler);
    }
    this.#handlers = handlers;
    const policies = this.#registry.forComponent(this.#identity);
    for (const policy of policies) {
      assertSupportedPolicy(policy);
      if (!handlers.has(JSON.stringify([policy.operation, policy.version]))) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Configured operation has no service handler');
      }
      if (policy.dataAccess !== 'none'
        && (policy.database === undefined
          || !validDatabaseAdapter(this.#databases.get(policy.database)))) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Configured database adapter is unavailable');
      }
      if (policy.dataAccess !== 'none' && policy.database !== undefined) {
        assertDatabaseMode(this.#databases.get(policy.database) as AbstractDatabaseAdapter, policy.dataAccess);
      }
    }
    for (const handler of handlers.values()) {
      if (!policies.some((policy) => policy.operation === handler.operation && policy.version === handler.version)) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Service handler has no trusted operation policy');
      }
    }
  }

  /** Caller identity is assigned by the trusted adapter, never read from the envelope. */
  endpoint(callerIdentity: string): DispatchEndpoint {
    const dispatch = async (input: unknown): Promise<ResponseMessage> => {
      const request = validateRequest(input, this.#registry.provider.config.limits, this.#runtime.now());
      try {
        const policy = this.#registry.resolve(request);
        assertSupportedPolicy(policy);
        if (policy.binding !== this.#identity || !policy.allowedCallers.includes(callerIdentity)) {
          throw new FrameworkError('POLICY_DENIED', 'Caller is not allowed to invoke this operation');
        }
        const handler = this.#handlers.get(JSON.stringify([policy.operation, policy.version]));
        if (handler === undefined) {
          throw new FrameworkError('OPERATION_NOT_FOUND', 'Operation handler is unavailable');
        }
        let parsedInput;
        try {
          parsedInput = parseJson(handler.parseInput(request.payload.data), this.#registry.provider.config.limits);
        } catch {
          throw new FrameworkError('VALIDATION_ERROR', 'Operation input is invalid');
        }
        let database: AbstractDatabaseAdapter | undefined;
        if (policy.dataAccess !== 'none' && policy.database !== undefined) {
          const adapter = this.#databases.get(policy.database);
          if (!validDatabaseAdapter(adapter)) {
            throw new FrameworkError('CONFIGURATION_ERROR', 'Configured database adapter is unavailable');
          }
          assertDatabaseMode(adapter, policy.dataAccess);
          database = requestDatabase(adapter, request, this.#runtime, this.#registry.provider.config.limits);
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
          ...(database === undefined ? {} : { database }),
        });
        assertDeadline(request, this.#runtime);
        let output: unknown;
        try {
          output = await handler.invoke(parsedInput, context);
        } catch {
          // Handler exceptions may contain credentials or business data, including FrameworkError.
          throw new FrameworkError('INTERNAL_ERROR', 'Operation failed');
        }
        assertDeadline(request, this.#runtime);
        let parsedOutput;
        try {
          parsedOutput = parseJson(handler.parseOutput(output), this.#registry.provider.config.limits);
        } catch {
          throw new FrameworkError('INTERNAL_ERROR', 'Operation produced an invalid response');
        }
        assertDeadline(request, this.#runtime);
        const response = createResponse(request, parsedOutput, this.#runtime, undefined,
          this.#registry.provider.config.limits);
        return validateResponse(response, this.#registry.provider.config.limits);
      } catch (error) {
        return errorResponse(request, error, this.#runtime, this.#registry.provider.config.limits);
      }
    };
    return Object.freeze({ dispatch });
  }
}

export interface GatewayDispatcherOptions {
  readonly gateway: AbstractGateway;
  readonly registry: OperationRegistry;
  readonly databases: ReadonlyMap<string, AbstractDatabaseAdapter>;
  readonly runtime: RuntimePrimitives;
}

/** A private infrastructure receiver with its own operation and caller allowlists. */
export class GatewayDispatcher {
  readonly #identity: string;
  readonly #registry: OperationRegistry;
  readonly #runtime: RuntimePrimitives;
  readonly #databases: ReadonlyMap<string, AbstractDatabaseAdapter>;
  readonly #policies = new Map<string, GatewayOperationPolicy>();
  readonly #schemas: ReadonlyMap<string, RegisteredGatewayOperation>;

  constructor(options: GatewayDispatcherOptions) {
    this.#identity = options.gateway.identity;
    this.#registry = options.registry;
    this.#runtime = options.runtime;
    this.#databases = new Map(options.databases);
    if (options.gateway.config !== this.#registry.provider.component(this.#identity)) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Gateway and dispatcher must share a configuration snapshot');
    }
    const policies = this.#registry.provider.config.gatewayOperations.filter((entry) => entry.binding === this.#identity);
    if (!this.#registry.provider.config.modules.databaseGateway || policies.length === 0) {
      throw new FrameworkError('CONFIGURATION_ERROR', 'Gateway has no configured infrastructure operations');
    }
    const schemas = new Map(registeredGatewayOperations(options.gateway).map((definition) => [
      JSON.stringify([definition.operation, definition.version]), definition,
    ]));
    for (const policy of policies) {
      if (!schemas.has(JSON.stringify([policy.operation, policy.version]))) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Configured gateway operation has no schema definition');
      }
      const database = this.#databases.get(policy.database);
      if (!validDatabaseAdapter(database)) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Configured gateway database adapter is unavailable');
      }
      assertDatabaseMode(database, 'direct');
      this.#policies.set(operationKey(policy.destination, policy.operation, policy.version), policy);
    }
    for (const definition of schemas.values()) {
      if (!policies.some((entry) => entry.operation === definition.operation && entry.version === definition.version)) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Gateway schema has no trusted operation policy');
      }
    }
    this.#schemas = schemas;
  }

  /** The dedicated runtime entrypoint supplies caller identity, never an RPC argument. */
  endpoint(callerIdentity: string): DispatchEndpoint {
    const dispatch = async (input: unknown): Promise<ResponseMessage> => {
      const limits = this.#registry.provider.config.limits;
      const request = validateRequest(input, limits, this.#runtime.now());
      try {
        const policy = this.#policies.get(operationKey(
          request.routing.destination, request.routing.operation, request.routing.operationVersion,
        ));
        if (policy === undefined) {
          throw new FrameworkError('OPERATION_NOT_FOUND', 'Gateway operation is not registered');
        }
        if (policy.binding !== this.#identity || policy.userContext !== 'not-required'
          || !policy.allowedCallers.includes(callerIdentity)) {
          throw new FrameworkError('POLICY_DENIED', 'Caller is not allowed to invoke this gateway operation');
        }
        const definition = this.#schemas.get(JSON.stringify([policy.operation, policy.version]));
        const adapter = this.#databases.get(policy.database);
        if (definition === undefined || !validDatabaseAdapter(adapter)) {
          throw new FrameworkError('CONFIGURATION_ERROR', 'Gateway operation resources are unavailable');
        }
        assertDatabaseMode(adapter, 'direct');
        let parameters: JsonValue;
        try {
          parameters = parseJson(definition.parseInput(request.payload.data), limits);
        } catch {
          throw new FrameworkError('VALIDATION_ERROR', 'Gateway operation input is invalid');
        }
        const database = requestDatabase(adapter, request, this.#runtime, limits);
        let result: JsonValue;
        try {
          result = await database.execute(policy.adapterOperation, parameters);
        } catch (error) {
          if (error instanceof FrameworkError && error.code === 'DEADLINE_EXCEEDED') throw error;
          throw new FrameworkError('INTERNAL_ERROR', 'Gateway database operation failed');
        }
        let output: JsonValue;
        try {
          output = parseJson(definition.parseOutput(result), limits);
        } catch {
          throw new FrameworkError('INTERNAL_ERROR', 'Gateway database operation returned invalid data');
        }
        assertDeadline(request, this.#runtime);
        return validateResponse(createResponse(request, output, this.#runtime, undefined, limits), limits);
      } catch (error) {
        return errorResponse(request, error, this.#runtime, limits);
      }
    };
    return Object.freeze({ dispatch });
  }
}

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
      assertSupportedPolicy(policy);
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
        assertSupportedPolicy(policy);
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
