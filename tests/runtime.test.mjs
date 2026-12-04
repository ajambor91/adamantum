import { DependencyRegistry, LocalDependencyProvider, databaseToken } from '@adamantum/core';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AbstractRouter,
  AbstractService,
  AbstractDatabaseAdapter,
  AbstractTransport,
  ConfigProvider,
  FrameworkError,
  OperationRegistry,
  RouterDispatcher,
  ServiceDispatcher,
  createResponse,
  parseJson,
} from '@adamantum/core';
import { FakeDatabaseAdapter, InMemoryTransport, databaseOperation } from '@adamantum/in-memory';
import { createMinimalApp } from '@adamantum/example-minimal';
import { manifest, now, request } from './helpers.mjs';

const jsonSchema = { parse: parseJson };
const envSchema = { parse(value) {
  if (value === null || typeof value !== 'object' || Object.keys(value).length !== 0) {
    throw new FrameworkError('VALIDATION_ERROR', 'Expected empty Env');
  }
  return {};
} };
const inputSchema = { parse(value) {
  const data = parseJson(value);
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.id !== 'string') {
    throw new FrameworkError('VALIDATION_ERROR', 'Invalid record');
  }
  return data;
} };

function fixture(options = {}) {
  const config = new ConfigProvider(options.manifest ?? manifest());
  let sequence = 0;
  const runtime = options.runtime ?? { now: () => now, nextId: () => `generated-${++sequence}` };
  const registry = new OperationRegistry(config);
  const seen = [];
  const records = new Map();
  const database = new FakeDatabaseAdapter(new Map([
    ['records.read', databaseOperation({ input: inputSchema, output: jsonSchema, handler: ({ id }) => records.get(id) ?? null })],
    ['records.write', databaseOperation({ input: inputSchema, output: jsonSchema, handler: (data) => {
      records.set(data.id, data);
      return data;
    } })],
  ]));
  class Service extends AbstractService {
    constructor() {
      super(config, 'records', {}, envSchema);
      for (const operation of ['records.read', 'records.write']) {
        this.defineOperation({
          dependencies: Object.keys(config.config.operations.find(p => p.operation === operation)?.dependencies ?? {}).length ? { database: databaseToken } : {},
          operation,
          version: 1,
          input: inputSchema,
          output: options.output ?? jsonSchema,
          handler: async (data, context, deps) => {
            seen.push(context);
            if (options.handler) return options.handler(data, context, deps);
            return deps.database.execute(operation, data);
          },
        });
      }
    }
    // Runtime adapters must expose dispatch alone; public business methods are not RPC.
    bypass() { records.set('unauthorized', 'write'); }
  }
  class Router extends AbstractRouter {
    constructor() { super(config, 'ingress', {}, envSchema); }
  }
  const service = new Service();
  const serviceOptions = {
    service,
    registry,
    dependencies: new DependencyRegistry(new Map([...(options.databases ?? new Map([['records-db', database]]))].map(([id, value]) => [id, new LocalDependencyProvider(databaseToken, value)]))),
    runtime,
  };
  const serviceDispatcher = new ServiceDispatcher(serviceOptions);
  const transport = new InMemoryTransport(new Map([['records', serviceDispatcher.endpoint('ingress')]]));
  const router = new RouterDispatcher({
    router: new Router(),
    registry,
    transports: options.transports ?? new Map([['memory', transport]]),
    runtime,
  });
  const endpoint = router.clientEndpoint({
    source: 'client://session/real',
    replyTo: 'client://session/real',
  });
  return { config, registry, service, serviceDispatcher, transport, router, endpoint, records, seen, database };
}

test('minimal example performs public read/write and produces correlated inline replies', async () => {
  let id = 0;
  const app = createMinimalApp({ now: () => now, nextId: () => `demo-${++id}` });
  assert.ok(Object.values(app.config.config.modules).every((enabled) => !enabled));
  const write = app.request('records.write', { id: 'one', value: 'example' });
  const written = await app.endpoint.dispatch(write);
  assert.equal(written.header.type, 'RESPONSE');
  assert.equal(written.header.correlationId, write.header.messageId);
  assert.notEqual(written.header.messageId, write.header.messageId);
  const read = await app.endpoint.dispatch(app.request('records.read', { id: 'one' }));
  assert.deepEqual(read.payload.data, { id: 'one', value: 'example' });
});

test('router binds source and replyTo from its trusted endpoint and service uses trusted caller', async () => {
  const app = fixture();
  const response = await app.endpoint.dispatch(request('records.write', { id: 'one', value: 'value' }));
  assert.equal(response.header.type, 'RESPONSE');
  assert.equal(app.seen[0].callerIdentity, 'ingress');
  assert.equal(app.seen[0].source, 'client://session/real');
  assert.equal(app.seen[0].replyTo, 'client://session/real');
  assert.equal(response.routing.destination, 'client://session/real');
  assert.ok(Object.isFrozen(app.seen[0]));
  assert.deepEqual(Object.keys(app.endpoint), ['dispatch']);
  assert.deepEqual(Object.keys(app.serviceDispatcher.endpoint('ingress')), ['dispatch']);
});

test('direct service invocation cannot spoof a permitted caller through envelope.source', async () => {
  const app = fixture();
  const input = request('records.write', { id: 'unauthorized' });
  input.routing.source = 'service://ingress';
  const response = await app.serviceDispatcher.endpoint('untrusted').dispatch(input);
  assert.equal(response.header.type, 'ERROR');
  assert.equal(response.payload.data.code, 'POLICY_DENIED');
  assert.equal(app.records.size, 0);
  assert.equal(app.seen.length, 0);
});

test('unknown operation or version never invokes business handlers', async () => {
  const app = fixture();
  const unknownVersion = request();
  unknownVersion.routing.operationVersion = 2;
  for (const input of [request('records.delete'), unknownVersion]) {
    const result = await app.endpoint.dispatch(input);
    assert.equal(result.header.type, 'ERROR');
    assert.equal(result.payload.data.code, 'OPERATION_NOT_FOUND');
  }
  assert.equal(app.seen.length, 0);
});

test('payload schema failure and malformed client policy override produce no side effects', async () => {
  const app = fixture();
  const result = await app.endpoint.dispatch(request('records.write', { wrong: 'shape' }));
  assert.equal(result.header.type, 'ERROR');
  assert.equal(result.payload.data.code, 'VALIDATION_ERROR');
  const override = request('records.write', { id: 'unauthorized' });
  override.auth = false;
  await assert.rejects(app.endpoint.dispatch(override), FrameworkError);
  assert.equal(app.seen.length, 0);
  assert.equal(app.records.size, 0);
});

test('client cannot address system or gateway operations', async () => {
  const app = fixture();
  for (const destination of ['system://auth', 'gateway://d1', 'https://example.com']) {
    const input = request('records.write', { id: 'unauthorized' });
    input.routing.destination = destination;
    // Validation errors reject the call; known envelopes may return a policy error.
    try {
      const response = await app.endpoint.dispatch(input);
      assert.equal(response.header.type, 'ERROR');
    } catch (error) {
      assert.ok(error instanceof FrameworkError);
    }
  }
  assert.equal(app.seen.length, 0);
  assert.equal(app.records.size, 0);
});

test('expired requests and hop limits fail before a database write', async () => {
  const app = fixture();
  const expired = request('records.write', { id: 'expired' });
  expired.header.expiresAt = now - 1;
  await assert.rejects(app.endpoint.dispatch(expired), FrameworkError);
  const exhausted = request('records.write', { id: 'hops' });
  exhausted.transit.hopCount = app.config.config.limits.maxHops + 1;
  await assert.rejects(app.serviceDispatcher.endpoint('ingress').dispatch(exhausted), FrameworkError);
  assert.equal(app.records.size, 0);
});

test('missing database, transport or endpoint binding fails at startup', () => {
  assert.throws(() => fixture({ databases: new Map() }), FrameworkError);
  assert.throws(() => fixture({ transports: new Map() }), FrameworkError);
  assert.throws(() => fixture({ transports: new Map([['memory', new InMemoryTransport(new Map())]]) }), FrameworkError);
});

test('transport lacking inline request capability is rejected', () => {
  class SendOnlyTransport extends AbstractTransport {
    capabilities = Object.freeze({ request: false, send: true, durable: false });
    hasBinding() { return true; }
    async request() { throw new FrameworkError('UNSUPPORTED_CAPABILITY', 'request unavailable'); }
  }
  assert.throws(() => fixture({ transports: new Map([['memory', new SendOnlyTransport()]]) }), FrameworkError);
});

test('runtime rejects mismatched configuration providers instead of diverging policies', () => {
  const app = fixture();
  const altered = manifest();
  altered.version = 'other-v2';
  const registry = new OperationRegistry(new ConfigProvider(altered));
  assert.throws(() => new ServiceDispatcher({
    service: app.service,
    registry,
    dependencies: new DependencyRegistry(new Map([['records-db', new LocalDependencyProvider(databaseToken, app.database)]])),
    runtime: { now: () => now, nextId: () => 'id' },
  }), FrameworkError);
});

test('handler and output validation errors are sanitized without logging secrets', async () => {
  const secret = 'TOKEN-DO-NOT-LEAK';
  const logs = [];
  const original = console.log;
  console.log = (...values) => logs.push(values);
  try {
    const crashed = fixture({ handler: () => { throw new Error(secret); } });
    const response = await crashed.endpoint.dispatch(request());
    assert.equal(response.header.type, 'ERROR');
    assert.equal(response.payload.data.code, 'INTERNAL_ERROR');
    assert.ok(!JSON.stringify(response).includes(secret));
    const invalid = fixture({ handler: () => ({ invalid: true }), output: {
      parse() { throw new Error(secret); },
    } });
    const output = await invalid.endpoint.dispatch(request());
    assert.equal(output.header.type, 'ERROR');
    assert.ok(!JSON.stringify(output).includes(secret));
    assert.deepEqual(logs, []);
  } finally {
    console.log = original;
  }
});

test('concurrent requests retain separate immutable request context', async () => {
  let release;
  const barrier = new Promise((resolve) => { release = resolve; });
  let calls = 0;
  const app = fixture({ handler: async (input, context) => {
    if (++calls === 2) release();
    await barrier;
    return { id: input.id, source: context.source, messageId: context.messageId };
  } });
  const alice = app.router.clientEndpoint({ source: 'client://session/alice' });
  const bob = app.router.clientEndpoint({ source: 'client://session/bob' });
  const aliceMessage = request('records.read', { id: 'alice' });
  aliceMessage.header.messageId = 'alice-message';
  const bobMessage = request('records.read', { id: 'bob' });
  bobMessage.header.messageId = 'bob-message';
  const [a, b] = await Promise.all([alice.dispatch(aliceMessage), bob.dispatch(bobMessage)]);
  assert.deepEqual(a.payload.data, { id: 'alice', source: 'client://session/alice', messageId: 'alice-message' });
  assert.deepEqual(b.payload.data, { id: 'bob', source: 'client://session/bob', messageId: 'bob-message' });
  assert.notEqual(app.seen[0], app.seen[1]);
});

test('empty dependencies do not inject infrastructure even when registered', async () => {
  const input = manifest();
  for (const operation of input.operations) {
    operation.dependencies = {};
  }
  const app = fixture({ manifest: input, handler: (_input, context) => ({ hasDatabase: 'database' in context }) });
  const response = await app.endpoint.dispatch(request());
  assert.deepEqual(response.payload.data, { hasDatabase: false });
});

test('same service works with replacement database and transport adapters', async () => {
  class ReplacementDatabase extends AbstractDatabaseAdapter {
    capabilities = { durable: false, atomicBatch: false };
    async execute(operation, input) {
      assert.equal(operation, 'records.read');
      return { id: input.id, value: 'replacement-adapter' };
    }
  }
  const app = fixture({ databases: new Map([['records-db', new ReplacementDatabase()]]) });
  class DelegatingTransport extends AbstractTransport {
    capabilities = { request: true, send: true, durable: false };
    hasBinding(binding) { return binding === 'records'; }
    async request(_binding, input) { return app.serviceDispatcher.endpoint('ingress').dispatch(input); }
  }
  class ReplacementRouter extends AbstractRouter {
    constructor() { super(app.config, 'ingress', {}, envSchema); }
  }
  let sequence = 0;
  const router = new RouterDispatcher({
    router: new ReplacementRouter(),
    registry: app.registry,
    transports: new Map([['memory', new DelegatingTransport()]]),
    runtime: { now: () => now, nextId: () => `replacement-${++sequence}` },
  });
  const response = await router.clientEndpoint({ source: 'client://session/real' }).dispatch(request());
  assert.equal(response.header.type, 'RESPONSE');
  assert.deepEqual(response.payload.data, { id: 'one', value: 'replacement-adapter' });
});

test('malformed or unrelated transport replies are rejected before reaching the client', async () => {
  const changes = [
    (value) => { value.header.correlationId = 'other-request'; },
    (value) => { value.header.messageId = 'message-one'; },
    (value) => { value.routing.source = 'service://other'; },
    (value) => { value.routing.destination = 'client://session/other'; },
    (value) => { value.routing.operation = 'records.other'; },
    (value) => { value.routing.operationVersion = 2; },
    (value) => { value.header.version = 2; },
  ];
  for (const change of changes) {
    class UnrelatedTransport extends AbstractTransport {
      capabilities = { request: true, send: true, durable: false };
      hasBinding() { return true; }
      async request(_binding, input) {
        const response = JSON.parse(JSON.stringify(createResponse(input, { private: 'do-not-leak' }, {
          now: () => now,
          nextId: () => 'new-response',
        })));
        change(response);
        return response;
      }
    }
    const app = fixture({ transports: new Map([['memory', new UnrelatedTransport()]]) });
    const response = await app.endpoint.dispatch(request());
    assert.equal(response.header.type, 'ERROR');
    assert.equal(response.payload.data.code, 'TRANSPORT_ERROR');
    assert.ok(!JSON.stringify(response).includes('do-not-leak'));
  }
});

test('deadline is checked after awaited work without promising to undo a completed write', async () => {
  let clock = now;
  const effects = [];
  const app = fixture({
    runtime: { now: () => clock, nextId: () => 'late-response' },
    handler: (input) => {
      effects.push(input.id);
      clock = now + 30_001;
      return input;
    },
  });
  const response = await app.endpoint.dispatch(request('records.write', { id: 'completed' }));
  assert.equal(response.header.type, 'ERROR');
  assert.equal(response.payload.data.code, 'DEADLINE_EXCEEDED');
  assert.deepEqual(effects, ['completed']);
});
