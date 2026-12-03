import assert from 'node:assert/strict';
import test from 'node:test';
import { validateTestGroups } from '../scripts/run-tests.mjs';

test('test group validation prevents silent suite omission', () => {
  assert.throws(() => validateTestGroups(['one.test.mjs', 'two.test.mjs'], { unit: ['one.test.mjs'] }), /no assigned group/);
  assert.throws(() => validateTestGroups(['one.test.mjs'], { unit: ['missing.test.mjs'] }), /does not exist/);
});

test('test group validation prevents duplicate execution and accepts a complete partition', () => {
  assert.throws(() => validateTestGroups(['one.test.mjs'], {
    unit: ['one.test.mjs'], integration: ['one.test.mjs'],
  }), /assigned more than once/);
  assert.equal(validateTestGroups(['one.test.mjs', 'two.test.mjs'], {
    unit: ['one.test.mjs'], integration: ['two.test.mjs'],
  }).size, 2);
});
