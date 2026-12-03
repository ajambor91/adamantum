import {
  AbstractGateway,
  AbstractRouter,
  AbstractService,
  ConfigProvider,
  FrameworkError,
  GatewayDispatcher,
  OperationRegistry,
  RouterDispatcher,
  ServiceDispatcher,
  parseJson,
  type DispatchEndpoint,
  type JsonValue,
  type Schema,
} from '@adamantum/core';
import {
  CloudflareRpcTransport,
  D1DirectAdapter,
  D1GatewayAdapter,
  createCloudflareRuntime,
  d1Operation,
  handleHttpRequest,
  resolveCloudflareBindings,
} from '@adamantum/cloudflare';

export type DataMode = 'direct' | 'gateway';
type RecordId = { readonly id: string };
type RecordData = { readonly id: string; readonly value: string };

function object(input: unknown, keys: readonly string[]): Readonly<Record<string, JsonValue>> {
  const parsed = parseJson(input);
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new FrameworkError('VALIDATION_ERROR', 'Expected record object');
  }
  const value = parsed as Readonly<Record<string, JsonValue>>;
  if (Object.keys(value).length !== keys.length || keys.some((key) => !Object.hasOwn(value, key))) {
    throw new FrameworkError('VALIDATION_ERROR', 'Unexpected record fields');
  }
  return value;
}

export const recordIdSchema: Schema<RecordId> = {
  parse(input) {
    const value = object(input, ['id']);
    if (typeof value.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(value.id)) {
      throw new FrameworkError('VALIDATION_ERROR', 'Invalid record ID');
    }
    return { id: value.id };
  },
};

export const recordSchema: Schema<RecordData> = {
  parse(input) {
    const value = object(input, ['id', 'value']);
    const id = recordIdSchema.parse({ id: value.id });
    if (typeof value.value !== 'string' || value.value.length > 200) {
      throw new FrameworkError('VALIDATION_ERROR', 'Invalid record value');
    }
    return { ...id, value: value.value };
  },
};

export const optionalRecordSchema: Schema<RecordData | null> = {
  parse: (input) => input === null ? null : recordSchema.parse(input),
};

const emptyEnv: Schema<Readonly<Record<string, never>>> = {
  parse(value) { object(value, []); return Object.freeze({}); },
};

/** The same class and handlers run with a local D1 binding or a private gateway. */
export class RecordsService extends AbstractService<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) {
    super(config, 'records', {}, emptyEnv);
    this.defineOperation({
      operation: 'records.read', version: 1, input: recordIdSchema, output: optionalRecordSchema,
      handler: async (input, context) => {
        if (!context.database) throw new FrameworkError('CONFIGURATION_ERROR', 'Database unavailable');
        return optionalRecordSchema.parse(await context.database.execute('records.read', input));
      },
    });
    this.defineOperation({
      operation: 'records.write', version: 1, input: recordSchema, output: recordSchema,
      handler: async (input, context) => {
        if (!context.database) throw new FrameworkError('CONFIGURATION_ERROR', 'Database unavailable');
        return recordSchema.parse(await context.database.execute('records.write', input));
      },
    });
  }
}

export class RecordsGateway extends AbstractGateway<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) {
    super(config, 'd1-gateway', {}, emptyEnv);
    this.defineOperation({ operation: 'records.read', version: 1, input: recordIdSchema, output: optionalRecordSchema });
    this.defineOperation({ operation: 'records.write', version: 1, input: recordSchema, output: recordSchema });
  }
}

class Ingress extends AbstractRouter<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) { super(config, 'ingress', {}, emptyEnv); }
}

export function localManifest(mode: DataMode) {
  const gateway = mode === 'gateway';
  return {
    version: `cloudflare-${mode}-v1`,
    modules: { databaseGateway: gateway },
    components: [
      { identity: 'ingress', dependencies: ['records'] },
      { identity: 'records', dependencies: [gateway ? 'd1-gateway' : 'records-db'] },
      ...(gateway ? [{ identity: 'd1-gateway', dependencies: ['records-db'] }] : []),
    ],
    operations: ['records.read', 'records.write'].map((operation) => ({
      destination: 'service://records', operation, version: 1,
      access: 'public', signing: 'none', delivery: 'direct',
      dataAccess: mode, persistence: 'none', response: 'inline',
      transport: 'rpc', binding: 'records', database: gateway ? 'd1-gateway' : 'records-db',
      allowedCallers: ['ingress'],
    })),
    gatewayOperations: gateway ? ['records.read', 'records.write'].map((operation) => ({
      destination: 'gateway://d1', operation, version: 1, binding: 'd1-gateway', database: 'records-db',
      adapterOperation: operation, allowedCallers: ['records'], userContext: 'not-required',
    })) : [],
  };
}

export function registeredD1Operations() {
  return new Map([
    ['records.read', d1Operation({
      database: 'records-db', sql: 'SELECT id, value FROM records WHERE id = ?1 LIMIT 1',
      mode: 'first', maxRows: 1, input: recordIdSchema, output: optionalRecordSchema,
      bind: ({ id }) => [id],
    })],
    ['records.write', d1Operation({
      database: 'records-db',
      sql: 'INSERT INTO records (id, value) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET value = excluded.value RETURNING id, value',
      mode: 'first', maxRows: 1, input: recordSchema, output: recordSchema,
      bind: ({ id, value }) => [id, value],
    })],
  ]);
}

export function directEnvSchema<Env>(): Schema<Env> {
  return { parse(input) {
    resolveCloudflareBindings(input, { databases: { 'records-db': 'RECORDS_DB' } });
    return input as Env;
  } };
}

export function gatewayServiceEnvSchema<Env>(): Schema<Env> {
  return { parse(input) {
    resolveCloudflareBindings(input, { services: { 'd1-gateway': 'D1_GATEWAY' } });
    return input as Env;
  } };
}

export function serviceDispatcher(mode: DataMode, env: unknown): ServiceDispatcher {
  const config = new ConfigProvider(localManifest(mode));
  const runtime = createCloudflareRuntime();
  const bindings = resolveCloudflareBindings(env, mode === 'direct'
    ? { databases: { 'records-db': 'RECORDS_DB' } }
    : { services: { 'd1-gateway': 'D1_GATEWAY' } });
  const gatewayEndpoint = bindings.services.get('d1-gateway');
  const database = mode === 'direct'
    ? new D1DirectAdapter({ databases: bindings.databases, operations: registeredD1Operations(), limits: config.config.limits })
    : new D1GatewayAdapter({
      endpoint: gatewayEndpoint as DispatchEndpoint, source: 'service://records', destination: 'gateway://d1',
      operations: new Map(config.config.gatewayOperations.map((operation) => [operation.operation, operation.version])),
      runtime, limits: config.config.limits,
    });
  return new ServiceDispatcher({
    service: new RecordsService(config), registry: new OperationRegistry(config),
    databases: new Map([[mode === 'direct' ? 'records-db' : 'd1-gateway', database]]), runtime,
  });
}

export function gatewayDispatcher(env: unknown): GatewayDispatcher {
  const config = new ConfigProvider(localManifest('gateway'));
  const bindings = resolveCloudflareBindings(env, { databases: { 'records-db': 'RECORDS_DB' } });
  const database = new D1DirectAdapter({ databases: bindings.databases, operations: registeredD1Operations(), limits: config.config.limits });
  return new GatewayDispatcher({
    gateway: new RecordsGateway(config), registry: new OperationRegistry(config),
    databases: new Map([['records-db', database]]), runtime: createCloudflareRuntime(),
  });
}

export async function ingressFetch(mode: DataMode, request: Request, env: unknown): Promise<Response> {
  try {
    const config = new ConfigProvider(localManifest(mode));
    const bindings = resolveCloudflareBindings(env, { services: { records: 'RECORDS' } });
    const runtime = createCloudflareRuntime();
    const router = new RouterDispatcher({
      router: new Ingress(config), registry: new OperationRegistry(config),
      transports: new Map([['rpc', new CloudflareRpcTransport(bindings.services, config.config.limits)]]), runtime,
    });
    const source = `client://http/${runtime.nextId()}`;
    return await handleHttpRequest(request, router.clientEndpoint({ source }), config.config.limits);
  } catch {
    return Response.json({ error: 'Local runtime configuration unavailable' }, { status: 503 });
  }
}
