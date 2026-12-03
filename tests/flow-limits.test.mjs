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
  parseJson,
} from '@adamantum/core';
import { FakeDatabaseAdapter, InMemoryTransport, databaseOperation } from '@adamantum/in-memory';
import { manifest, now, request } from './helpers.mjs';

test('configured larger JSON limits apply to the entire router/service/database flow', async () => {
  const input = manifest();
  input.limits.maxMessageBytes = 131_072;
  input.limits.maxJsonDepth = 48;
  for (const policy of input.operations) policy.dependencies.database.allowedOperations = ['records.echo'];
  const config = new ConfigProvider(input);
  const limits = config.config.limits;
  const json = { parse: (value) => parseJson(value, limits) };
  const emptyEnv = { parse: () => ({}) };
  let counter = 0;
  const runtime = { now: () => now, nextId: () => `large-flow-${++counter}` };
  const registry = new OperationRegistry(config);
  class EchoService extends AbstractService {
    constructor() {
      super(config, 'records', {}, emptyEnv);
      for (const operation of ['records.read', 'records.write']) {
        this.defineOperation({
          dependencies: Object.keys(config.config.operations.find(p => p.operation === operation)?.dependencies ?? {}).length ? { database: databaseToken } : {},
          operation, version: 1, input: json, output: json,
          handler: (data, _context, deps) => deps.database.execute('records.echo', data),
        });
      }
    }
  }
  class Router extends AbstractRouter {}
  const database = new FakeDatabaseAdapter(new Map([
    ['records.echo', databaseOperation({ input: json, output: json, handler: (data) => data }, limits)],
  ]), limits);
  const service = new ServiceDispatcher({
    service: new EchoService(), registry, dependencies: new DependencyRegistry(new Map([['records-db', new LocalDependencyProvider(databaseToken, database)]])), runtime,
  });
  const transport = new InMemoryTransport(new Map([['records', service.endpoint('ingress')]]), limits);
  const router = new RouterDispatcher({
    router: new Router(config, 'ingress', {}, emptyEnv), registry,
    transports: new Map([['memory', transport]]), runtime,
  });
  let nested = null;
  for (let depth = 0; depth < 36; depth++) nested = { nested };
  const data = { value: 'ą'.repeat(35_000), nested };
  const response = await router.clientEndpoint({ source: 'client://session/large' })
    .dispatch(request('records.write', data));
  assert.equal(response.header.type, 'RESPONSE');
  assert.deepEqual(response.payload.data, data);
});

test('database rejects non-JSON schema output before invoking its handler', async () => {
  let calls = 0;
  const operation = databaseOperation({
    input: { parse: () => ({ invalid: undefined }) },
    output: { parse: parseJson },
    handler: () => { calls++; return null; },
  });
  await assert.rejects(operation.execute(null), FrameworkError);
  assert.equal(calls, 0);
});
