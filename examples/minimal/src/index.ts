import {
  AbstractRouter,
  AbstractService,
  ConfigProvider,
  FrameworkError,
  OperationRegistry,
  RouterDispatcher,
  ServiceDispatcher,
  parseJson,
  type JsonValue,
  type RequestMessage,
  type RuntimePrimitives,
  type Schema,
} from '@adamantum/core';
import {
  FakeDatabaseAdapter,
  InMemoryTransport,
  createInMemoryRuntime,
  databaseOperation,
} from '@adamantum/in-memory';

type RecordId = { readonly id: string };
type RecordData = { readonly id: string; readonly value: string };

function object(value: unknown, keys: readonly string[]): Readonly<Record<string, JsonValue>> {
  const parsed = parseJson(value);
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new FrameworkError('VALIDATION_ERROR', 'Expected an object');
  }
  const record = parsed as Readonly<Record<string, JsonValue>>;
  if (Object.keys(record).length !== keys.length || keys.some((key) => !(key in record))) {
    throw new FrameworkError('VALIDATION_ERROR', 'Unexpected record fields');
  }
  return record;
}

const recordIdSchema: Schema<RecordId> = {
  parse(value) {
    const record = object(value, ['id']);
    if (typeof record.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(record.id)) {
      throw new FrameworkError('VALIDATION_ERROR', 'Invalid record ID');
    }
    return { id: record.id };
  },
};

const recordSchema: Schema<RecordData> = {
  parse(value) {
    const record = object(value, ['id', 'value']);
    const id = recordIdSchema.parse({ id: record.id });
    if (typeof record.value !== 'string' || record.value.length > 200) {
      throw new FrameworkError('VALIDATION_ERROR', 'Invalid record value');
    }
    return { ...id, value: record.value };
  },
};

const optionalRecordSchema: Schema<RecordData | null> = {
  parse(value) {
    return value === null ? null : recordSchema.parse(value);
  },
};

const emptyEnv: Schema<Readonly<Record<string, never>>> = {
  parse(value) {
    object(value, []);
    return Object.freeze({});
  },
};

/** Business handlers inherit API, while transport and database remain replaceable. */
export class RecordService extends AbstractService<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) {
    super(config, 'records', {}, emptyEnv);
    this.defineOperation({
      operation: 'records.read',
      version: 1,
      input: recordIdSchema,
      output: optionalRecordSchema,
      handler: async (input, context) => {
        if (!context.database) throw new FrameworkError('CONFIGURATION_ERROR', 'Missing database');
        return optionalRecordSchema.parse(await context.database.execute('records.read', input));
      },
    });
    this.defineOperation({
      operation: 'records.write',
      version: 1,
      input: recordSchema,
      output: recordSchema,
      handler: async (input, context) => {
        if (!context.database) throw new FrameworkError('CONFIGURATION_ERROR', 'Missing database');
        return recordSchema.parse(await context.database.execute('records.write', input));
      },
    });
  }
}

export class IngressRouter extends AbstractRouter<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) {
    super(config, 'ingress', {}, emptyEnv);
  }
}

export function minimalManifest() {
  return {
    version: 'minimal-v1',
    // Optional modules default to false; no Auth, Redis, Queue, DO or Gateway.
    components: [
      { identity: 'ingress', dependencies: ['records'] },
      { identity: 'records', dependencies: ['records-db'] },
    ],
    operations: ['records.read', 'records.write'].map((operation) => ({
      destination: 'service://records',
      operation,
      version: 1,
      access: 'public',
      signing: 'none',
      delivery: 'direct',
      dataAccess: 'direct',
      persistence: 'none',
      response: 'inline',
      transport: 'memory',
      binding: 'records',
      database: 'records-db',
      allowedCallers: ['ingress'],
    })),
  };
}

export function createMinimalApp(runtime: RuntimePrimitives = createInMemoryRuntime()) {
  const config = new ConfigProvider(minimalManifest());
  const registry = new OperationRegistry(config);
  const records = new Map<string, RecordData>();
  const database = new FakeDatabaseAdapter(new Map([
    ['records.read', databaseOperation({
      input: recordIdSchema,
      output: optionalRecordSchema,
      handler: ({ id }) => records.get(id) ?? null,
    })],
    ['records.write', databaseOperation({
      input: recordSchema,
      output: recordSchema,
      handler: (record) => {
        records.set(record.id, record);
        return record;
      },
    })],
  ]));
  const serviceDispatcher = new ServiceDispatcher({
    service: new RecordService(config),
    registry,
    databases: new Map([['records-db', database]]),
    runtime,
  });
  const transport = new InMemoryTransport(new Map([
    ['records', serviceDispatcher.endpoint('ingress')],
  ]));
  const router = new RouterDispatcher({
    router: new IngressRouter(config),
    registry,
    transports: new Map([['memory', transport]]),
    runtime,
  });
  const endpoint = router.clientEndpoint({ source: 'client://session/local-demo' });

  function request(operation: string, data: JsonValue): RequestMessage {
    const now = runtime.now();
    return {
      header: {
        version: 1,
        type: 'REQUEST',
        messageId: runtime.nextId(),
        createdAt: now,
        expiresAt: now + 30_000,
      },
      routing: {
        source: 'client://session/untrusted',
        destination: 'service://records',
        operation,
        operationVersion: 1,
      },
      payload: { schemaVersion: 1, contentType: 'application/json', data },
      transit: { traceId: runtime.nextId(), attempt: 0, hopCount: 0 },
    };
  }

  return Object.freeze({ config, endpoint, request });
}
