import {
  AbstractDatabaseAdapter,
  AbstractTransport,
  DEFAULT_LIMITS,
  FrameworkError,
  address,
  exactKeys,
  identifier,
  jsonObject,
  parseJson,
  validateRequest,
  validateResponse,
  type DatabaseExecutionContext,
  type DispatchEndpoint,
  type ErrorCode,
  type JsonValue,
  type MessageLimits,
  type RequestMessage,
  type ResponseMessage,
  type RuntimePrimitives,
  type Schema,
} from '@adamantum/core';

function configurationError(message: string): never {
  throw new FrameworkError('CONFIGURATION_ERROR', message);
}

function configuredId(value: unknown): string {
  try { return identifier(value); } catch { configurationError('Invalid configured logical identifier'); }
}

function snapshotLimits(value: MessageLimits): MessageLimits {
  const limits = Object.freeze({ ...value });
  parseJson(null, limits);
  return limits;
}

function protectConfiguration(instance: object): void {
  Object.defineProperties(instance, {
    config: { writable: false, configurable: false },
    capabilities: { writable: false, configurable: false },
  });
}

export function createCloudflareRuntime(): RuntimePrimitives {
  return Object.freeze({ now: () => Date.now(), nextId: () => crypto.randomUUID() });
}

export interface CloudflareBindingManifest {
  readonly services?: Readonly<Record<string, string>>;
  readonly databases?: Readonly<Record<string, string>>;
}

export interface CloudflareBindings {
  readonly services: ReadonlyMap<string, DispatchEndpoint>;
  readonly databases: ReadonlyMap<string, D1Database>;
}

/** Resolve only names declared by a trusted manifest; messages never supply Env keys. */
export function resolveCloudflareBindings(env: unknown, manifest: CloudflareBindingManifest): CloudflareBindings {
  if (env === null || typeof env !== 'object') configurationError('Invalid Cloudflare environment');
  const container = env as Readonly<Record<string, unknown>>;
  let normalized;
  try {
    normalized = jsonObject(parseJson(manifest), 'binding manifest');
    exactKeys(normalized, [], ['services', 'databases']);
  } catch { configurationError('Invalid Cloudflare binding manifest'); }
  const services = new Map<string, DispatchEndpoint>();
  const databases = new Map<string, D1Database>();
  for (const kind of ['services', 'databases'] as const) {
    const entries = normalized[kind] === undefined ? {} : jsonObject(normalized[kind], kind);
    for (const [logicalId, physicalName] of Object.entries(entries)) {
      configuredId(logicalId);
      if (typeof physicalName !== 'string' || !/^[A-Z][A-Z0-9_]{0,127}$/.test(physicalName)
        || !Object.hasOwn(container, physicalName)) configurationError('Required Cloudflare binding is unavailable');
      const binding = container[physicalName];
      if (binding === null || typeof binding !== 'object') configurationError('Invalid Cloudflare binding');
      if (kind === 'services') {
        const endpoint = binding as Partial<DispatchEndpoint>;
        if (typeof endpoint.dispatch !== 'function') configurationError('RPC binding requires dispatch');
        services.set(logicalId, Object.freeze({ dispatch: endpoint.dispatch.bind(endpoint) }));
      } else {
        const database = binding as Partial<D1Database>;
        if (typeof database.prepare !== 'function') configurationError('D1 binding requires prepare');
        databases.set(logicalId, database as D1Database);
      }
    }
  }
  return Object.freeze({ services, databases });
}

/** Awaited private Service Binding RPC; this is not a durable queue. */
export class CloudflareRpcTransport extends AbstractTransport {
  readonly capabilities = Object.freeze({ request: true, send: true, durable: false });
  readonly config: Readonly<{ kind: 'cloudflare-rpc'; limits: MessageLimits }>;
  readonly #bindings: ReadonlyMap<string, DispatchEndpoint>;

  constructor(bindings: ReadonlyMap<string, DispatchEndpoint>, limits: MessageLimits = DEFAULT_LIMITS) {
    super();
    this.config = Object.freeze({ kind: 'cloudflare-rpc', limits: snapshotLimits(limits) });
    const snapshot = new Map<string, DispatchEndpoint>();
    for (const [name, endpoint] of bindings) {
      configuredId(name);
      if (typeof endpoint?.dispatch !== 'function') configurationError('Invalid RPC endpoint');
      snapshot.set(name, Object.freeze({ dispatch: endpoint.dispatch.bind(endpoint) }));
    }
    this.#bindings = snapshot;
    protectConfiguration(this);
  }

  hasBinding(binding: string): boolean { return this.#bindings.has(binding); }

  async request(binding: string, message: RequestMessage): Promise<ResponseMessage> {
    const endpoint = this.#bindings.get(binding);
    if (!endpoint) throw new FrameworkError('TRANSPORT_ERROR', 'RPC binding unavailable');
    try {
      const result = await endpoint.dispatch(parseJson(message, this.config.limits));
      return validateResponse(result, this.config.limits);
    } catch {
      throw new FrameworkError('TRANSPORT_ERROR', 'Private RPC request failed');
    }
  }
}

export type D1Parameter = string | number | null;
export type D1ResultMode = 'first' | 'all' | 'run';

export interface RegisteredD1Operation {
  readonly database: string;
  readonly sql: string;
  readonly mode: D1ResultMode;
  readonly maxRows: number;
  readonly parseInput: (input: unknown) => JsonValue;
  readonly bind: (input: JsonValue) => readonly D1Parameter[];
  readonly parseOutput: (output: unknown) => JsonValue;
}

/** SQL and database ID come from application code; only bound values come from data. */
export function d1Operation<I extends JsonValue, O extends JsonValue>(definition: {
  readonly database: string;
  readonly sql: string;
  readonly mode: D1ResultMode;
  readonly maxRows: number;
  readonly input: Schema<I>;
  readonly output: Schema<O>;
  readonly bind: (input: I) => readonly D1Parameter[];
}): RegisteredD1Operation {
  configuredId(definition?.database);
  if (typeof definition?.sql !== 'string' || definition.sql.trim().length === 0 || definition.sql.length > 16_384
    || !['first', 'all', 'run'].includes(definition.mode)
    || !Number.isSafeInteger(definition.maxRows) || definition.maxRows < 1 || definition.maxRows > 1000
    || typeof definition.input?.parse !== 'function' || typeof definition.output?.parse !== 'function'
    || typeof definition.bind !== 'function') configurationError('Invalid registered D1 operation');
  const parseInput = definition.input.parse.bind(definition.input);
  const parseOutput = definition.output.parse.bind(definition.output);
  const bind = definition.bind;
  return Object.freeze({
    database: definition.database,
    sql: definition.sql,
    mode: definition.mode,
    maxRows: definition.maxRows,
    parseInput,
    bind: (input: JsonValue) => bind(input as I),
    parseOutput,
  });
}

/** Single-database prepared operations. Batch is not exposed by this adapter yet. */
export class D1DirectAdapter extends AbstractDatabaseAdapter {
  override readonly accessMode = 'direct' as const;
  readonly capabilities = Object.freeze({ durable: true, atomicBatch: false });
  readonly config: Readonly<{ kind: 'd1-direct'; limits: MessageLimits }>;
  readonly #databases: ReadonlyMap<string, D1Database>;
  readonly #operations: ReadonlyMap<string, RegisteredD1Operation>;
  readonly #runtime: RuntimePrimitives;

  constructor(options: {
    readonly databases: ReadonlyMap<string, D1Database>;
    readonly operations: ReadonlyMap<string, RegisteredD1Operation>;
    readonly limits?: MessageLimits;
    readonly runtime?: RuntimePrimitives;
  }) {
    super();
    this.config = Object.freeze({ kind: 'd1-direct', limits: snapshotLimits(options.limits ?? DEFAULT_LIMITS) });
    this.#runtime = options.runtime ?? createCloudflareRuntime();
    this.#databases = new Map(options.databases);
    const operations = new Map<string, RegisteredD1Operation>();
    for (const [id, operation] of options.operations) {
      configuredId(id);
      const database = this.#databases.get(operation.database);
      if (!database || typeof database.prepare !== 'function') configurationError('Registered D1 database is unavailable');
      if (!Object.isFrozen(operation) || typeof operation.parseInput !== 'function' || typeof operation.bind !== 'function'
        || typeof operation.parseOutput !== 'function' || typeof operation.sql !== 'string'
        || operation.sql.trim().length === 0 || operation.sql.length > 16_384
        || !['first', 'all', 'run'].includes(operation.mode) || !Number.isSafeInteger(operation.maxRows)
        || operation.maxRows < 1 || operation.maxRows > 1000) configurationError('D1 operations must be registered with d1Operation');
      operations.set(id, operation);
    }
    this.#operations = operations;
    protectConfiguration(this);
  }

  async execute(operation: string, parameters: JsonValue, context?: DatabaseExecutionContext): Promise<JsonValue> {
    const definition = this.#operations.get(operation);
    if (!definition) throw new FrameworkError('POLICY_DENIED', 'Database operation is not registered');
    if (context && this.#runtime.now() >= context.expiresAt) throw new FrameworkError('DEADLINE_EXCEEDED', 'Database deadline exceeded');
    let bound: readonly D1Parameter[];
    try {
      const input = parseJson(definition.parseInput(parseJson(parameters, this.config.limits)), this.config.limits);
      bound = definition.bind(input);
      if (!Array.isArray(bound) || bound.length > 100 || bound.some((value) => value !== null
        && typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value)))) {
        throw new Error('Invalid D1 bound values');
      }
    } catch {
      throw new FrameworkError('VALIDATION_ERROR', 'Database operation parameters are invalid');
    }
    const database = this.#databases.get(definition.database);
    if (!database) configurationError('Registered D1 database is unavailable');
    let output: unknown;
    try {
      const statement = database.prepare(definition.sql).bind(...bound);
      if (definition.mode === 'first') {
        output = await statement.first();
      } else if (definition.mode === 'all') {
        const result = await statement.all();
        if (!result.success || result.results.length > definition.maxRows) throw new Error('D1 result limit exceeded');
        output = result.results;
      } else {
        const result = await statement.run();
        if (!result.success) throw new Error('D1 operation failed');
        output = { changes: result.meta.changes, lastRowId: result.meta.last_row_id };
      }
    } catch {
      throw new FrameworkError('INTERNAL_ERROR', 'Database operation failed');
    }
    if (context && this.#runtime.now() >= context.expiresAt) throw new FrameworkError('DEADLINE_EXCEEDED', 'Database deadline exceeded');
    try {
      return parseJson(definition.parseOutput(parseJson(output, this.config.limits)), this.config.limits);
    } catch {
      throw new FrameworkError('INTERNAL_ERROR', 'Database operation returned invalid data');
    }
  }
}

/** Proxy for the same database API, pinned to a declared private gateway capability. */
export class D1GatewayAdapter extends AbstractDatabaseAdapter {
  override readonly accessMode = 'gateway' as const;
  readonly capabilities = Object.freeze({ durable: false, atomicBatch: false });
  readonly config: Readonly<{ kind: 'd1-gateway'; source: string; destination: string; limits: MessageLimits }>;
  readonly #endpoint: DispatchEndpoint;
  readonly #operations: ReadonlyMap<string, number>;
  readonly #runtime: RuntimePrimitives;

  constructor(options: {
    readonly endpoint: DispatchEndpoint;
    readonly source: string;
    readonly destination: string;
    readonly operations: ReadonlyMap<string, number>;
    readonly runtime: RuntimePrimitives;
    readonly limits?: MessageLimits;
  }) {
    super();
    if (typeof options.endpoint?.dispatch !== 'function') configurationError('Database gateway endpoint is unavailable');
    let source: string;
    let destination: string;
    try { source = address(options.source); destination = address(options.destination); }
    catch { configurationError('Invalid database gateway address'); }
    if (!source.startsWith('service://') || !destination.startsWith('gateway://')) configurationError('Invalid database gateway address');
    this.config = Object.freeze({ kind: 'd1-gateway', source, destination, limits: snapshotLimits(options.limits ?? DEFAULT_LIMITS) });
    this.#endpoint = Object.freeze({ dispatch: options.endpoint.dispatch.bind(options.endpoint) });
    this.#runtime = options.runtime;
    const operations = new Map<string, number>();
    for (const [id, version] of options.operations) {
      configuredId(id);
      if (!Number.isSafeInteger(version) || version < 1) configurationError('Invalid database gateway operation version');
      operations.set(id, version);
    }
    this.#operations = operations;
    protectConfiguration(this);
  }

  async execute(operation: string, parameters: JsonValue, context?: DatabaseExecutionContext): Promise<JsonValue> {
    const version = this.#operations.get(operation);
    if (version === undefined) throw new FrameworkError('POLICY_DENIED', 'Database gateway operation is not registered');
    const now = this.#runtime.now();
    const expiresAt = Math.min(now + Math.min(30_000, this.config.limits.maxLifetimeMs), context?.expiresAt ?? Number.POSITIVE_INFINITY);
    if (expiresAt <= now) throw new FrameworkError('DEADLINE_EXCEEDED', 'Database gateway deadline exceeded');
    const request = validateRequest({
      header: { version: 1, type: 'REQUEST', messageId: this.#runtime.nextId(), createdAt: now, expiresAt },
      routing: { source: this.config.source, destination: this.config.destination, operation, operationVersion: version },
      payload: { schemaVersion: 1, contentType: 'application/json', data: parameters },
      transit: { traceId: context?.traceId ?? this.#runtime.nextId(), attempt: 0, hopCount: (context?.hopCount ?? 0) + 1 },
    }, this.config.limits, now);
    let response: ResponseMessage;
    try {
      response = validateResponse(await this.#endpoint.dispatch(request), this.config.limits);
    } catch {
      throw new FrameworkError('TRANSPORT_ERROR', 'Database gateway request failed');
    }
    if (this.#runtime.now() >= expiresAt) throw new FrameworkError('DEADLINE_EXCEEDED', 'Database gateway deadline exceeded');
    if (response.header.correlationId !== request.header.messageId || response.header.messageId === request.header.messageId
      || response.routing.source !== request.routing.destination || response.routing.destination !== request.routing.source
      || response.routing.operation !== operation || response.routing.operationVersion !== version) {
      throw new FrameworkError('TRANSPORT_ERROR', 'Database gateway returned an unrelated response');
    }
    if (response.header.type === 'ERROR') {
      const error = response.payload.data;
      const codes = ['VALIDATION_ERROR', 'CONFIGURATION_ERROR', 'OPERATION_NOT_FOUND', 'POLICY_DENIED',
        'DEADLINE_EXCEEDED', 'HOP_LIMIT_EXCEEDED', 'UNSUPPORTED_CAPABILITY', 'TRANSPORT_ERROR', 'INTERNAL_ERROR'] as const;
      const code = error !== null && typeof error === 'object' && !Array.isArray(error)
        ? (error as Readonly<Record<string, JsonValue>>).code : undefined;
      if (typeof code !== 'string' || !codes.includes(code as ErrorCode)) {
        throw new FrameworkError('TRANSPORT_ERROR', 'Database gateway returned an invalid error');
      }
      throw new FrameworkError(code as ErrorCode, 'Database gateway operation failed');
    }
    return response.payload.data;
  }
}

/** Bounded JSON HTTP ingress. The endpoint must already contain trusted client context. */
export async function handleHttpRequest(request: Request, endpoint: DispatchEndpoint, limits: MessageLimits = DEFAULT_LIMITS): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') {
    return Response.json({ error: 'JSON content type required' }, { status: 415 });
  }
  if (!request.body) return Response.json({ error: 'Request body required' }, { status: 400 });
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false });
  let bytes = 0;
  let input = '';
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > limits.maxMessageBytes) {
        await reader.cancel();
        return Response.json({ error: 'Message exceeds byte limit' }, { status: 413 });
      }
      input += decoder.decode(chunk.value, { stream: true });
    }
    input += decoder.decode();
    const response = await endpoint.dispatch(input);
    return Response.json(response, { status: response.header.type === 'ERROR' ? 400 : 200 });
  } catch {
    try { await reader.cancel(); } catch { /* The input stream may already be closed. */ }
    return Response.json({ error: 'Request rejected' }, { status: 400 });
  } finally {
    reader.releaseLock();
  }
}
