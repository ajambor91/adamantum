import { DependencyRegistry, LocalDependencyProvider, databaseToken } from '@adamantum/core';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AbstractRouter,
  AbstractService,
  ConfigProvider,
  FrameworkError,
  OperationRegistry,
  RouterDispatcher,
  ServiceDispatcher,
  createResponse,
  parseJson,
} from '@adamantum/core';
import { manifest, now, request } from './helpers.mjs';

const jsonSchema = { parse: parseJson };
const envSchema = { parse(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 0) {
    throw new Error('Rejected Env with confidential details');
  }
  return {};
} };

class Router extends AbstractRouter {
  constructor(config, env = {}) { super(config, 'ingress', env, envSchema); }
}

class Service extends AbstractService {
  constructor(config, operations = ['records.read', 'records.write']) {
    super(config, 'records', {}, envSchema);
    for (const operation of operations) {
      this.defineOperation({
          dependencies: Object.keys(config.config.operations.find(p => p.operation === operation)?.dependencies ?? {}).length ? { database: databaseToken } : {},
        operation,
        version: 1,
        input: jsonSchema,
        output: jsonSchema,
        handler: (input) => input,
      });
    }
  }
}

function resources() {
  const config = new ConfigProvider(manifest());
  const registry = new OperationRegistry(config);
  let sequence = 0;
  const runtime = { now: () => now, nextId: () => `resource-${++sequence}` };
  return { config, registry, runtime };
}

function validDatabase() {
  return { capabilities: { durable: false, atomicBatch: false }, async execute(_operation, input) { return input; } };
}

function validTransport(runtime) {
  return {
    capabilities: { request: true, send: true, durable: false },
    hasBinding: (binding) => binding === 'records',
    async request(_binding, input) { return createResponse(input, null, runtime); },
  };
}

const configurationError = (error) => error instanceof FrameworkError && error.code === 'CONFIGURATION_ERROR';

function createRouter(base, transport) {
  return new RouterDispatcher({
    router: new Router(base.config),
    registry: base.registry,
    transports: new Map([['memory', transport]]),
    runtime: base.runtime,
  });
}

test('invalid component Env is rejected at construction without exposing its validation details', () => {
  const { config } = resources();
  for (const env of [null, 1, [], { secret: 'private' }]) {
    assert.throws(() => new Router(config, env), (error) => {
      assert.ok(configurationError(error));
      assert.ok(!error.message.includes('confidential'));
      return true;
    });
  }
  const router = new Router(config);
  assert.ok(Object.isFrozen(router.env));
});

test('service startup rejects missing handlers and handlers without a trusted policy', () => {
  const base = resources();
  for (const operations of [['records.read'], ['records.read', 'records.write', 'records.extra']]) {
    assert.throws(() => new ServiceDispatcher({
      service: new Service(base.config, operations),
      registry: base.registry,
      dependencies: new DependencyRegistry(new Map([['records-db', new LocalDependencyProvider(databaseToken, validDatabase())]])),
      runtime: base.runtime,
    }), configurationError);
  }
});

test('required database bindings must expose an execute function and boolean capabilities', () => {
  const base = resources();
  const valid = validDatabase();
  const invalid = [
    undefined, null, {},
    { ...valid, execute: null },
    { ...valid, capabilities: null },
    { ...valid, capabilities: { durable: false } },
    { ...valid, capabilities: { durable: 'false', atomicBatch: false } },
    { ...valid, capabilities: { durable: false, atomicBatch: 0 } },
    { execute: valid.execute, get capabilities() { throw new Error('private'); } },
  ];
  for (const database of invalid) {
    assert.throws(() => new ServiceDispatcher({
      service: new Service(base.config),
      registry: base.registry,
      dependencies: new DependencyRegistry(new Map([['records-db', new LocalDependencyProvider(databaseToken, database)]])),
      runtime: base.runtime,
    }), configurationError);
  }
});

test('required transport bindings validate methods and boolean capabilities before handling requests', () => {
  const base = resources();
  const valid = validTransport(base.runtime);
  const invalid = [
    undefined, null, {},
    { ...valid, request: null },
    { ...valid, hasBinding: true },
    { ...valid, capabilities: null },
    { ...valid, capabilities: { request: true, send: true } },
    { ...valid, capabilities: { request: 'true', send: true, durable: false } },
    { ...valid, capabilities: { request: true, send: 1, durable: false } },
    { ...valid, capabilities: { request: true, send: true, durable: 'false' } },
    { ...valid, hasBinding: () => 'true' },
    { ...valid, hasBinding() { throw new Error('private'); } },
  ];
  for (const transport of invalid) {
    assert.throws(() => createRouter(base, transport), configurationError);
  }
});

test('trusted client endpoint contexts follow the protocol address rules at startup', async () => {
  const base = resources();
  const router = createRouter(base, validTransport(base.runtime));
  const longest = `client://${'a'.repeat(247)}`;
  assert.equal(longest.length, 256);
  const endpoint = router.clientEndpoint({ source: longest, replyTo: longest });
  const response = await endpoint.dispatch(request());
  assert.equal(response.header.type, 'RESPONSE');
  assert.equal(response.routing.destination, longest);
  for (const context of [
    undefined, null, 3, [], 'client://session', {},
    { source: 123 },
    { source: `${longest}a` },
    { source: 'service://records' },
    { source: 'client://session', replyTo: 'system://auth' },
    { source: 'client://session', replyTo: `${longest}a` },
    { source: 'client://session', replyTo: false },
  ]) {
    assert.throws(() => router.clientEndpoint(context), configurationError);
  }
});
