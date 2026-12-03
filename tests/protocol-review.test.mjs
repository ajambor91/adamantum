import assert from 'node:assert/strict';
import test from 'node:test';
import { createResponse, FrameworkError, parseJson, validateResponse } from '@adamantum/core';
import { limits, now, request } from './helpers.mjs';

const runtime = { now: () => now, nextId: () => 'response-review' };

test('response construction honors larger configured byte and depth budgets', () => {
  const extended = { ...limits, maxMessageBytes: 131_072, maxJsonDepth: 48 };
  let nested = null;
  for (let depth = 0; depth < 36; depth++) nested = { nested };
  const data = { text: 'a'.repeat(70_000), nested };
  const response = createResponse(request(), data, runtime, undefined, extended);
  assert.equal(response.payload.data.text.length, 70_000);
  assert.deepEqual(validateResponse(response, extended), response);
  assert.throws(() => validateResponse(response, limits), FrameworkError);
});

test('response construction rejects output beyond a smaller configured budget', () => {
  assert.throws(
    () => createResponse(request(), { text: 'a'.repeat(2000) }, runtime, undefined,
      { ...limits, maxMessageBytes: 1024 }),
    (error) => error instanceof FrameworkError && error.code === 'VALIDATION_ERROR',
  );
});

test('JSON byte accounting matches escaped UTF-8 at exact size boundaries', () => {
  for (const value of [
    'ą😀\u0000\n"\\\ud800',
    ['emoji😀', { key: 'quote"' }],
    { 'kluczą': ['\udfff', true, null, 1e100] },
  ]) {
    const bytes = Buffer.byteLength(JSON.stringify(value), 'utf8');
    assert.deepEqual(parseJson(value, { maxMessageBytes: bytes, maxJsonDepth: 32 }), value);
    assert.throws(() => parseJson(value, { maxMessageBytes: bytes - 1, maxJsonDepth: 32 }), FrameworkError);
  }
});

test('JSON validation rejects array holes, extra properties and hidden or symbol fields', () => {
  const sparse = [];
  sparse.length = 1;
  const extra = ['one'];
  extra.other = 'two';
  const hidden = {};
  Object.defineProperty(hidden, 'hidden', { value: 'secret' });
  const symbol = { [Symbol('secret')]: 'secret' };
  for (const value of [sparse, extra, hidden, symbol]) {
    assert.throws(() => parseJson(value), FrameworkError);
  }
});
