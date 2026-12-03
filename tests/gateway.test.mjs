import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AbstractDatabaseAdapter,
  AbstractGateway,
  AbstractService,
  ConfigProvider,
  FrameworkError,
  GatewayDispatcher,
  OperationRegistry,
  ServiceDispatcher,
  parseJson,
} from '@adamantum/core';
import { FakeDatabaseAdapter, databaseOperation } from '@adamantum/in-memory';
import { manifest, now, request } from './helpers.mjs';

const jsonSchema = { parse: parseJson };
const envSchema = { parse: (value) => {
  assert.deepEqual(value, {});
  return {};
} };
const idSchema = { parse: (value) => {
  const data = parseJson(value);
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || typeof data.id !== 'string' || Object.keys(data).length !== 1) {
    throw new Error('Invalid database identifier');
  }
  return data;
} };
const recordSchema = { parse: (value) => {
  const data = parseJson(value);
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || typeof data.id !== 'string' || typeof data.value !== 'string' || Object.keys(data).length !== 2) {
    throw new Error('Invalid database record');
  }
  return data;
} };

function gatewayManifest() {
  const config = manifest();
  config.modules.databaseGateway = true;
  config.components[1].dependencies = ['records-gateway'];
  config.components.push({ identity: 'records-gateway', dependencies: ['records-db'] });
  for (const operation of config.operations) {
    operation.dataAccess = 'gateway';
    operation.database = 'records-gateway';
  }
  config.gatewayOperations = ['read', 'write'].map((mode) => ({
    destination: 'gateway://records',
    operation: `db.records.${mode}`,
    version: 1,
    binding: 'records-gateway',
    database: 'records-db',
    adapterOperation: `records.${mode}`,
    allowedCallers: ['records'],
    userContext: 'not-required',
  }));
  return config;
}

class RecordsGateway extends AbstractGateway {
  constructor(config, definitions = ['read', 'write'], output = jsonSchema) {
    super(config, 'records-gateway', {}, envSchema);
    for (const mode of definitions) {
      this.defineOperation({
        operation: `db.records.${mode}`,
        version: 1,
        input: mode === 'read' ? idSchema : recordSchema,
        output,
      });
    }
  }
  // Deliberately misleading subclass method; the runtime must never call it.
  dispatch() { throw new Error('uncontrolled subclass dispatch'); }
}

function fixture(options = {}) {
  const config = new ConfigProvider(gatewayManifest());
  const registry = new OperationRegistry(config);
  let sequence = 0;
  const runtime = options.runtime ?? { now: () => now, nextId: () => `gateway-${++sequence}` };
  const records = new Map();
  const calls = [];
  const database = new FakeDatabaseAdapter(new Map([
    ['records.read', databaseOperation({ input: idSchema, output: jsonSchema, handler: ({ id }) => {
      calls.push('records.read');
      return records.get(id) ?? null;
    } })],
    ['records.write', databaseOperation({ input: recordSchema, output: jsonSchema, handler: (data) => {
      calls.push('records.write');
      records.set(data.id, data);
      return data;
    } })],
  ]));
  const gateway = new RecordsGateway(config, options.definitions, options.output);
  const dispatcher = new GatewayDispatcher({
    gateway,
    registry,
    databases: options.databases ?? new Map([['records-db', database]]),
    runtime,
  });
  return { config, registry, runtime, records, calls, database, gateway, dispatcher };
}

function gatewayRequest(mode = 'read', data = { id: 'one' }) {
  const input = request(`db.records.${mode}`, data);
  input.routing.source = 'service://records';
  input.routing.destination = 'gateway://records';
  delete input.routing.replyTo;
  return input;
}

const configurationError = (error) => error instanceof FrameworkError && error.code === 'CONFIGURATION_ERROR';

test('gateway configuration is explicit, immutable and separated from public service operations', () => {
  const config = new ConfigProvider(gatewayManifest());
  assert.equal(config.config.modules.databaseGateway, true);
  assert.ok(Object.isFrozen(config.config.gatewayOperations[0].allowedCallers));
  assert.ok(config.config.operations.every((operation) => operation.destination.startsWith('service://')));
  const registry = new OperationRegistry(config);
  assert.throws(() => registry.resolve(gatewayRequest()), { code: 'OPERATION_NOT_FOUND' });
  assert.equal(new ConfigProvider(manifest()).config.gatewayOperations.length, 0);
});

test('incomplete gateway configuration and unimplemented user delegation fail closed', () => {
  const changes = [
    (value) => { value.modules.databaseGateway = false; },
    (value) => { value.gatewayOperations = []; },
    (value) => { value.gatewayOperations = null; },
    (value) => { value.gatewayOperations.push({ ...value.gatewayOperations[0] }); },
    (value) => { value.gatewayOperations[0].binding = 'undeclared'; },
    (value) => { value.gatewayOperations[0].database = 'undeclared'; },
    (value) => { value.gatewayOperations[0].allowedCallers = ['untrusted']; },
    (value) => { value.gatewayOperations[0].userContext = 'delegated-capability'; },
    (value) => { delete value.gatewayOperations[0].userContext; },
    (value) => { value.gatewayOperations[0].destination = 'service://records'; },
    (value) => { value.operations[0].database = 'records-db'; },
    (value) => { value.gatewayOperations[0].allowRawSql = true; },
  ];
  for (const change of changes) {
    const value = gatewayManifest();
    change(value);
    assert.throws(() => new ConfigProvider(value), configurationError);
  }
  const flagOnly = manifest();
  flagOnly.modules.databaseGateway = true;
  assert.throws(() => new ConfigProvider(flagOnly), configurationError);
});

test('gateway executes only policy-mapped database operations and returns correlated inline results', async () => {
  const app = fixture();
  const endpoint = app.dispatcher.endpoint('records');
  const written = await endpoint.dispatch(gatewayRequest('write', { id: 'one', value: 'record' }));
  assert.equal(written.header.type, 'RESPONSE');
  assert.equal(written.header.correlationId, 'message-one');
  const read = await endpoint.dispatch(gatewayRequest());
  assert.deepEqual(read.payload.data, { id: 'one', value: 'record' });
  assert.deepEqual(app.calls, ['records.write', 'records.read']);
  assert.deepEqual(Object.keys(endpoint), ['dispatch']);
});

test('gateway independently denies a forged caller before a database mutation', async () => {
  const app = fixture();
  const input = gatewayRequest('write', { id: 'forged', value: 'data' });
  input.routing.source = 'service://records';
  const response = await app.dispatcher.endpoint('untrusted').dispatch(input);
  assert.equal(response.payload.data.code, 'POLICY_DENIED');
  assert.equal(app.records.size, 0);
  assert.deepEqual(app.calls, []);
});

test('unknown gateway operation, version and malformed schema cannot reach database execution', async () => {
  const app = fixture();
  const version = gatewayRequest();
  version.routing.operationVersion = 2;
  const address = gatewayRequest();
  address.routing.destination = 'gateway://other';
  for (const input of [gatewayRequest('drop'), version, address,
    gatewayRequest('write', { id: 'one', sql: 'DELETE FROM records' })]) {
    const response = await app.dispatcher.endpoint('records').dispatch(input);
    assert.equal(response.header.type, 'ERROR');
  }
  assert.deepEqual(app.calls, []);
  assert.equal(app.records.size, 0);
});

test('gateway startup requires matching schemas, a direct database and the same config snapshot', () => {
  assert.throws(() => fixture({ definitions: ['read'] }), configurationError);
  assert.throws(() => fixture({ definitions: ['read', 'write', 'extra'] }), configurationError);
  assert.throws(() => fixture({ databases: new Map() }), configurationError);
  const chainedGateway = { accessMode: 'gateway', capabilities: { durable: false, atomicBatch: false }, execute: async () => null };
  assert.throws(() => fixture({ databases: new Map([['records-db', chainedGateway]]) }), configurationError);
  const app = fixture();
  assert.throws(() => new GatewayDispatcher({
    gateway: app.gateway,
    registry: new OperationRegistry(new ConfigProvider(gatewayManifest())),
    databases: new Map([['records-db', app.database]]),
    runtime: app.runtime,
  }), configurationError);
});

class Service extends AbstractService {
  constructor(config, handler) {
    super(config, 'records', {}, envSchema);
    for (const operation of ['records.read', 'records.write']) {
      this.defineOperation({ operation, version: 1, input: jsonSchema, output: jsonSchema, handler });
    }
  }
}

test('service cannot substitute a direct adapter for a required gateway or a gateway for direct access', () => {
  const gatewayConfig = new ConfigProvider(gatewayManifest());
  const directConfig = new ConfigProvider(manifest());
  for (const [config, binding, accessMode] of [
    [gatewayConfig, 'records-gateway', 'direct'],
    [directConfig, 'records-db', 'gateway'],
  ]) {
    const adapter = { accessMode, capabilities: { durable: false, atomicBatch: false }, execute: async () => null };
    assert.throws(() => new ServiceDispatcher({
      service: new Service(config, () => null),
      registry: new OperationRegistry(config),
      databases: new Map([[binding, adapter]]),
      runtime: { now: () => now, nextId: () => 'new-id' },
    }), configurationError);
  }
});

test('per-request database facade forwards immutable deadlines and trace without accepting handler overrides', async () => {
  const config = new ConfigProvider(gatewayManifest());
  const seen = [];
  class Proxy extends AbstractDatabaseAdapter {
    accessMode = 'gateway';
    capabilities = { durable: false, atomicBatch: false };
    async execute(operation, input, context) {
      seen.push({ operation, context });
      return input;
    }
  }
  let sequence = 0;
  const service = new Service(config, (input, context) => {
    assert.ok(Object.isFrozen(context.database));
    return context.database.execute('records.write', input, { expiresAt: now + 999_999 });
  });
  const dispatcher = new ServiceDispatcher({
    service,
    registry: new OperationRegistry(config),
    databases: new Map([['records-gateway', new Proxy()]]),
    runtime: { now: () => now, nextId: () => `service-${++sequence}` },
  });
  const first = request();
  first.transit.hopCount = 3;
  const second = request();
  second.header.messageId = 'message-two';
  second.header.expiresAt = now + 1000;
  second.transit.traceId = 'trace-two';
  await Promise.all([dispatcher.endpoint('ingress').dispatch(first), dispatcher.endpoint('ingress').dispatch(second)]);
  assert.equal(seen.length, 2);
  assert.ok(Object.isFrozen(seen[0].context));
  assert.deepEqual(seen[0].context, {
    messageId: 'message-one', traceId: 'trace-one', expiresAt: now + 30_000, hopCount: 3,
  });
  assert.deepEqual(seen[1].context, {
    messageId: 'message-two', traceId: 'trace-two', expiresAt: now + 1000, hopCount: 0,
  });
  assert.notEqual(seen[0].context, seen[1].context);
});

test('expired gateway work is rejected and late completion reports timeout without rolling back effects', async () => {
  let clock = now;
  const effects = [];
  const database = {
    capabilities: { durable: false, atomicBatch: false },
    async execute(_operation, input, context) {
      assert.equal(context.expiresAt, now + 30_000);
      effects.push(input.id);
      clock = now + 30_001;
      return input;
    },
  };
  const app = fixture({
    databases: new Map([['records-db', database]]),
    runtime: { now: () => clock, nextId: () => 'late-gateway' },
  });
  const endpoint = app.dispatcher.endpoint('records');
  const response = await endpoint.dispatch(gatewayRequest('write', { id: 'committed', value: 'data' }));
  assert.equal(response.payload.data.code, 'DEADLINE_EXCEEDED');
  assert.deepEqual(effects, ['committed']);
  await assert.rejects(endpoint.dispatch(gatewayRequest('write', { id: 'late', value: 'data' })),
    { code: 'DEADLINE_EXCEEDED' });
  assert.deepEqual(effects, ['committed']);
});

test('gateway database and output errors return sanitized failures', async () => {
  const secret = 'private-database-detail';
  const database = { capabilities: { durable: false, atomicBatch: false }, async execute() { throw new Error(secret); } };
  const failed = fixture({ databases: new Map([['records-db', database]]) });
  const first = await failed.dispatcher.endpoint('records').dispatch(gatewayRequest());
  assert.equal(first.payload.data.code, 'INTERNAL_ERROR');
  assert.ok(!JSON.stringify(first).includes(secret));
  const invalidOutput = fixture({ output: { parse() { throw new Error(secret); } } });
  const second = await invalidOutput.dispatcher.endpoint('records').dispatch(gatewayRequest());
  assert.equal(second.payload.data.code, 'INTERNAL_ERROR');
  assert.ok(!JSON.stringify(second).includes(secret));
});
