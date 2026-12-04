import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { barrelErrors, checkBarrels, sourceErrors } from '../scripts/check-barrels.mjs';

test('barrel checker accepts static re-exports including types', () => {
  assert.deepEqual(barrelErrors("export { A } from './A.js'; export type { B } from './B.js'; export * from './C.js';"), []);
});
test('barrel checker rejects declarations, executable code and local exports', () => {
  for (const source of ['export class A {}', 'export interface A {}', 'const a = 1;', "import './side-effect.js';", 'export { local };', 'export default 1;']) {
    assert.ok(barrelErrors(source).length > 0);
  }
});
test('all project source barrels conform without exceptions', () => {
  assert.deepEqual(checkBarrels(), []);
});
test('package runtime exports match the pre-refactor baseline and keep internals hidden', async () => {
  for (const name of ['core', 'in-memory']) {
    const expected = JSON.parse(readFileSync(new URL(`./fixtures/${name}-exports.json`, import.meta.url), 'utf8'));
    const actual = await import(`@adamantum/${name}`);
    assert.deepEqual(Object.keys(actual).sort(), expected);
    assert.equal('handlers' in actual, false);
    assert.equal('registeredServiceHandlers' in actual, false);
    await assert.rejects(import(`@adamantum/${name}/internal`), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
  }
});

test('source AST checks class ownership and semantic error constants without banning leaf helpers', () => {
 assert.ok(sourceErrors('export class One {} export class Two {}','One.ts').length);
 assert.ok(sourceErrors("throw new FrameworkError('VALIDATION_ERROR', 'detail');",'helper.ts').length);
 assert.deepEqual(sourceErrors('export class Good {}','Good.ts'),[]);
 assert.deepEqual(sourceErrors('export function helper() { return 1; }','helper.ts'),[]);
});
