import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AbstractTransport,
  FrameworkError,
  createResponse,
  parseJson,
} from '@adamantum/core';
import {
  FakeDatabaseAdapter,
  InMemoryTransport,
  createInMemoryRuntime,
  databaseOperation,
} from '@adamantum/in-memory';
import { limits, now, request } from './helpers.mjs';

const runtime = { now: () => now, nextId: () => 'response-id' };
const jsonSchema = { parse: parseJson };
const idSchema = { parse(input) {
  const value = parseJson(input);
  if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.id !== 'string') {
    throw new FrameworkError('VALIDATION_ERROR', 'Expected record ID');
  }
  return value;
} };

test('in-memory transport snapshots bindings, copies requests and responses, and supports awaited send', async () => {
  let received;
  let calls = 0;
  const bindings = new Map([['records', { async dispatch(input) {
    received = input;
    calls++;
    return createResponse(input, input.payload.data, runtime);
  } }]]);
  const transport = new InMemoryTransport(bindings);
  bindings.clear();
  assert.equal(transport.hasBinding('records'), true);
  const input = request();
  const response = await transport.request('records', input);
  assert.notEqual(received, input);
  assert.notEqual(response.payload.data, input.payload.data);
  assert.ok(Object.isFrozen(received));
  assert.ok(Object.isFrozen(response));
  input.payload.data.id = 'changed';
  assert.equal(received.payload.data.id, 'one');
  await transport.send('records', request());
  assert.equal(calls, 2);
  assert.deepEqual(transport.capabilities, { request: true, send: true, durable: false });
  await assert.rejects(transport.request('unknown', request()), { code: 'TRANSPORT_ERROR' });
});

test('transport errors are typed and do not expose endpoint exception text', async () => {
  const transport = new InMemoryTransport(new Map([['records', { async dispatch() {
    throw new Error('SECRET-DO-NOT-LEAK');
  } }]]));
  await assert.rejects(transport.request('records', request()), (error) => {
    assert.equal(error.code, 'TRANSPORT_ERROR');
    assert.ok(!error.message.includes('SECRET'));
    return true;
  });
});

test('unsupported send is rejected without invoking request', async () => {
  let called = false;
  class RequestOnly extends AbstractTransport {
    capabilities = { request: true, send: false, durable: false };
    hasBinding() { return true; }
    async request() { called = true; return createResponse(request(), null, runtime); }
  }
  await assert.rejects(new RequestOnly().send('records', request()), { code: 'UNSUPPORTED_CAPABILITY' });
  assert.equal(called, false);
});

test('fake database allows registered operations only and validates before a state change', async () => {
  const state = new Map();
  const operations = new Map([
    ['records.write', databaseOperation({ input: idSchema, output: jsonSchema, handler: (data) => {
      state.set(data.id, data);
      return data;
    } })],
    ['records.read', databaseOperation({ input: idSchema, output: jsonSchema, handler: ({ id }) => state.get(id) ?? null })],
  ]);
  const database = new FakeDatabaseAdapter(operations);
  operations.clear();
  await assert.rejects(database.execute('SELECT * FROM secrets', {}), { code: 'POLICY_DENIED' });
  await assert.rejects(database.execute('records.write', { id: 1 }), FrameworkError);
  assert.equal(state.size, 0);
  const input = { id: 'one', nested: { value: 'original' } };
  await database.execute('records.write', input);
  input.nested.value = 'changed';
  const read = await database.execute('records.read', { id: 'one' });
  assert.deepEqual(read, { id: 'one', nested: { value: 'original' } });
  assert.ok(Object.isFrozen(read.nested));
  assert.deepEqual(database.capabilities, { durable: false, atomicBatch: false });
});

test('database operation definitions are snapshotted and output schema is enforced', async () => {
  const definition = { input: idSchema, output: idSchema, handler: (input) => input };
  const operation = databaseOperation(definition);
  definition.handler = () => ({ id: 'mutated' });
  assert.deepEqual(await operation.execute({ id: 'one' }), { id: 'one' });
  const invalid = databaseOperation({ input: idSchema, output: idSchema, handler: () => ({ invalid: true }) });
  await assert.rejects(invalid.execute({ id: 'one' }), FrameworkError);
});

test('in-memory adapters accept configured JSON limits above the default', async () => {
  const larger = { ...limits, maxMessageBytes: 200_000 };
  const schema = { parse: (value) => parseJson(value, larger) };
  const data = { value: 'x'.repeat(70_000) };
  const database = new FakeDatabaseAdapter(new Map([
    ['echo', databaseOperation({ input: schema, output: schema, handler: (input) => input }, larger)],
  ]), larger);
  assert.deepEqual(await database.execute('echo', data), data);
  const transport = new InMemoryTransport(new Map([['records', { async dispatch(input) {
    return createResponse(input, input.payload.data, runtime, undefined, larger);
  } }]]), larger);
  const response = await transport.request('records', request('records.read', data));
  assert.deepEqual(response.payload.data, data);
});

test('Node in-memory runtime creates independent identifiers', () => {
  const runtime = createInMemoryRuntime();
  assert.equal(typeof runtime.now(), 'number');
  assert.notEqual(runtime.nextId(), runtime.nextId());
  assert.ok(Object.isFrozen(runtime));
});

test('adapter identifiers follow the shared core contract and configuration cannot be reassigned', async () => {
  const binding = 'Record_Service:V1';
  const transport = new InMemoryTransport(new Map([[binding, { async dispatch(input) {
    return createResponse(input, null, runtime);
  } }]]));
  assert.equal(transport.hasBinding(binding), true);
  assert.throws(() => { transport.config = { kind: 'changed' }; }, TypeError);
  assert.throws(() => { transport.capabilities = { durable: true }; }, TypeError);
  const operation = 'Record_Read:V1';
  const database = new FakeDatabaseAdapter(new Map([[operation, databaseOperation({
    input: jsonSchema, output: jsonSchema, handler: (input) => input,
  })]]));
  assert.deepEqual(await database.execute(operation, { id: 'one' }), { id: 'one' });
  assert.throws(() => { database.config = { kind: 'changed' }; }, TypeError);
  assert.throws(() => { database.capabilities = { durable: true }; }, TypeError);
  assert.throws(() => new InMemoryTransport(new Map([['bad id', { dispatch() {} }]])), FrameworkError);
  assert.throws(() => new FakeDatabaseAdapter(new Map([['bad id', { execute() {} }]])), FrameworkError);
  assert.throws(() => databaseOperation({ input: null, output: jsonSchema, handler() {} }), FrameworkError);
});
