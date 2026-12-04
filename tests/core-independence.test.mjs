import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { analyzeCore } from '../scripts/core-independence.mjs';

function fixture(t, files, { dependencies = {}, lib = ['ES2022'] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'adamantum-core-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const data = {
    'core/package.json': JSON.stringify({ name: '@adamantum/core', type: 'module', dependencies }),
    'core/tsconfig.json': JSON.stringify({
      compilerOptions: { target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', strict: true, types: [], lib },
      include: ['**/*.ts'],
    }),
    ...files,
  };
  for (const [file, contents] of Object.entries(data)) {
    const target = join(root, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
  }
  return analyzeCore(root);
}

test('core checker follows neutral local imports and ignores dependency-like text in comments', (t) => {
  const result = fixture(t, {
    'core/index.ts': 'export { value } from "./value.js"; // import "node:fs"',
    'core/value.ts': 'export const value = "cloudflare:workers";',
  });
  assert.deepEqual(result.errors, []);
  assert.equal(result.files, 2);
  assert.equal(result.edges, 1);
});

test('core checker rejects transitive type-only platform imports', (t) => {
  const result = fixture(t, {
    'core/index.ts': 'export type { File } from "./types.js";',
    'core/types.ts': 'import type { Stats } from "node:fs"; export type File = Stats;',
  });
  assert.ok(result.errors.some((error) => error.includes('external module node:fs')));
});

test('core checker rejects imports escaping into adapters', (t) => {
  const result = fixture(t, {
    'core/index.ts': 'export { value } from "../adapters/value.js";',
    'adapters/value.ts': 'export const value = 1;',
  });
  assert.ok(result.errors.some((error) => error.includes('leaves the Core package')));
});

test('core checker rejects cycles including type dependencies', (t) => {
  const result = fixture(t, {
    'core/index.ts': 'import type { B } from "./b.js"; export interface A { next?: B }',
    'core/b.ts': 'import type { A } from "./index.js"; export interface B { next?: A }',
  });
  assert.ok(result.errors.some((error) => error.includes('Core dependency cycle:')));
});

test('core checker rejects computed module loading and undeclared ambient platform globals', (t) => {
  const result = fixture(t, {
    'core/index.ts': 'const target = "node:fs"; export const load = () => import(target); export const platform = process.version;',
  });
  assert.ok(result.errors.some((error) => error.includes('dynamic imports must use a static')));
  assert.ok(result.errors.some((error) => error.includes("Cannot find name 'process'")));
});

test('core checker rejects package dependencies even when no source imports them', (t) => {
  const result = fixture(t, { 'core/index.ts': 'export const value = 1;' }, { dependencies: { redis: '1.0.0' } });
  assert.ok(result.errors.some((error) => error.includes('external dependency redis')));
});

test('core checker rejects platform libraries injected through compiler configuration', (t) => {
  const result = fixture(t, { 'core/index.ts': 'export const value = 1;' }, { lib: ['ES2022', 'DOM'] });
  assert.ok(result.errors.some((error) => error.includes('only ECMAScript standard libraries')));
});
