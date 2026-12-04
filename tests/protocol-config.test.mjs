import assert from 'node:assert/strict';
import test from 'node:test';
import { ConfigProvider, FrameworkError, parseJson, validateRequest } from '@adamantum/core';
import { limits, manifest, now, request } from './helpers.mjs';

const rejectsValidation = (input, messageLimits = limits) => {
  assert.throws(() => validateRequest(input, messageLimits, now), FrameworkError);
};

test('protocol accepts object and JSON wire representation and freezes an independent snapshot', () => {
  const original = request();
  const parsed = validateRequest(original, limits, now);
  assert.deepEqual(parsed, validateRequest(JSON.stringify(original), limits, now));
  assert.notEqual(parsed, original);
  assert.ok(Object.isFrozen(parsed.payload.data));
  original.payload.data.id = 'changed';
  assert.equal(parsed.payload.data.id, 'one');
});

test('protocol rejects unsupported versions, types, schemas and invalid timestamps', () => {
  for (const change of [
    (value) => { value.header.version = 2; },
    (value) => { value.header.type = 'CONTROL'; },
    (value) => { value.payload.schemaVersion = 2; },
    (value) => { value.payload.contentType = 'application/sql'; },
    (value) => { value.header.expiresAt = now; },
    (value) => { value.header.createdAt = now + 1; },
    (value) => { value.header.expiresAt = now + limits.maxLifetimeMs + 1; },
    (value) => { value.header.createdAt = Number.NaN; },
    (value) => { value.transit.hopCount = limits.maxHops + 1; },
    (value) => { value.transit.attempt = -1; },
  ]) {
    const value = request();
    change(value);
    rejectsValidation(value);
  }
});

test('untrusted policy overrides and additional envelope fields are rejected', () => {
  for (const change of [
    (value) => { value.auth = false; },
    (value) => { value.routing.database = 'direct'; },
    (value) => { value.routing.gateway = 'disabled'; },
    (value) => { value.payload.delivery = 'direct'; },
    (value) => { value.security = { authorizationToken: 'unverified-token' }; },
  ]) {
    const value = request();
    change(value);
    rejectsValidation(value);
  }
});

test('JSON validation rejects prototype pollution, cycles, getters and non-JSON values', () => {
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    rejectsValidation(JSON.stringify(request()).replace('"data":{"id":"one"}', `"data":{"${key}":{}}`));
  }
  const cycle = {};
  cycle.self = cycle;
  const getter = {};
  Object.defineProperty(getter, 'secret', { enumerable: true, get() { throw new Error('must not execute'); } });
  for (const data of [cycle, getter, new Date(), undefined, BigInt(1), () => null, Symbol('x'), Number.POSITIVE_INFINITY]) {
    const value = request();
    value.payload.data = data;
    rejectsValidation(value);
  }
});

test('protocol enforces encoded byte length and JSON depth', () => {
  rejectsValidation(request('records.read', { text: 'ą'.repeat(1000) }), { ...limits, maxMessageBytes: 1200 });
  let nested = null;
  for (let depth = 0; depth < 40; depth++) nested = { nested };
  rejectsValidation(request('records.read', nested));
  rejectsValidation('{invalid json');
});

test('parseJson creates frozen JSON snapshots and rejects unsafe keys', () => {
  const value = { list: [{ id: 'one' }] };
  const copy = parseJson(value);
  assert.ok(Object.isFrozen(copy.list[0]));
  value.list[0].id = 'two';
  assert.equal(copy.list[0].id, 'one');
  assert.throws(() => parseJson(JSON.parse('{"__proto__":{}}')), FrameworkError);
});

test('minimal configuration works with every optional module disabled and remains immutable', () => {
  const input = manifest();
  const provider = new ConfigProvider(input);
  assert.ok(Object.values(provider.config.modules).every((enabled) => enabled === false));
  assert.ok(Object.isFrozen(provider.config.operations[0]));
  input.operations[0].access = 'authorized';
  assert.equal(provider.config.operations[0].access, 'public');
  assert.throws(() => { provider.config.operations[0].allowedCallers.push('untrusted'); }, TypeError);
});

test('configuration rejects missing policy declarations, unknown fields and duplicates', () => {
  for (const change of [
    (value) => { delete value.operations[0].access; },
    (value) => { value.operations[0].auth = false; },
    (value) => { value.operations[0].dataAccess = 'gateway'; },
    (value) => { value.operations.push({ ...value.operations[0] }); },
    (value) => { value.components.push({ ...value.components[0] }); },
    (value) => { value.operations[0].binding = 'undeclared'; },
    (value) => { value.operations[0].allowedCallers = ['undeclared']; },
    (value) => { value.components[1].dependencies = []; },
    (value) => { value.operations[0].dependencies.database.binding = 'undeclared-db'; },
  ]) {
    const input = manifest();
    change(input);
    assert.throws(() => new ConfigProvider(input), FrameworkError);
  }
});

test('all policies requiring unimplemented modules fail closed at startup', () => {
  for (const [field, values] of Object.entries({
    access: ['authenticated', 'authorized', 'system'],
    signing: ['authorization-jwt'],
    delivery: ['queued'],

    persistence: ['metadata', 'reliable'],
    response: ['egress'],
  })) {
    for (const value of values) {
      const input = manifest();
      input.operations[0][field] = value;
      assert.throws(() => new ConfigProvider(input), FrameworkError, `${field}=${value}`);
    }
  }
  for (const module of Object.keys(manifest().modules)) {
    const input = manifest();
    input.modules[module] = true;
    assert.throws(() => new ConfigProvider(input), FrameworkError, module);
  }
});

test('configuration rejects null flags and limits instead of silently defaulting', () => {
  for (const change of [
    (value) => { value.modules.auth = null; },
    (value) => { value.limits.maxHops = null; },
    (value) => { value.modules = null; },
    (value) => { value.limits = null; },
  ]) {
    const value = manifest();
    change(value);
    assert.throws(() => new ConfigProvider(value), FrameworkError);
  }
});

test('component dependency graph rejects direct and indirect cycles', () => {
  const direct = manifest();
  direct.components[0].dependencies.push('ingress');
  assert.throws(() => new ConfigProvider(direct), FrameworkError);
  const indirect = manifest();
  indirect.components[1].dependencies.push('ingress');
  assert.throws(() => new ConfigProvider(indirect), FrameworkError);
});

test('ConfigProvider cannot replace its validated configuration after construction', () => {
  const provider = new ConfigProvider(manifest());
  assert.throws(() => { provider.config = new ConfigProvider(manifest()).config; }, TypeError);
});
