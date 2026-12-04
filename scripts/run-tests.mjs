import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const testGroups = Object.freeze({
  unit: Object.freeze([
    'adapters.test.mjs',
    'network.test.mjs',
    'conformance.test.mjs',
    'barrels.test.mjs',
    'core-independence.test.mjs',
    'protocol-config.test.mjs',
    'protocol-review.test.mjs',
    'test-groups.test.mjs',
  ]),
  integration: Object.freeze(['dependencies.test.mjs', 'flow-limits.test.mjs', 'runtime-resources.test.mjs']),
  e2e: Object.freeze(['websocket.test.mjs', 'http-rpc.test.mjs', 'communication.test.mjs', 'runtime.test.mjs']),
});

/** Fail before execution if any suite is silently omitted or counted twice. */
export function validateTestGroups(discovered, groups = testGroups) {
  const assignments = new Map();
  for (const [group, files] of Object.entries(groups)) {
    if (files.length === 0) throw new Error(`Test group ${group} is empty`);
    for (const file of files) {
      if (assignments.has(file)) throw new Error(`Test file ${file} is assigned more than once`);
      if (!discovered.includes(file)) throw new Error(`Assigned test file ${file} does not exist`);
      assignments.set(file, group);
    }
  }
  for (const file of discovered) {
    if (!assignments.has(file)) throw new Error(`Test file ${file} has no assigned group`);
  }
  return assignments;
}

function discoverTests(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return discoverTests(resolve(directory, entry.name), `${name}/`);
    return entry.isFile() && name.endsWith('.test.mjs') ? [name] : [];
  }).sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const discovered = discoverTests(resolve(repositoryRoot, 'tests'));
    validateTestGroups(discovered);
    const group = process.argv[2] ?? 'all';
    if (group !== 'all' && !Object.hasOwn(testGroups, group)) throw new Error(`Unknown test group: ${group}`);
    const selected = group === 'all' ? Object.values(testGroups).flat() : testGroups[group];
    // Node's shared-process mode makes every subtest visible on supported Node versions.
    const result = spawnSync(process.execPath, ['--test', '--experimental-test-isolation=none', ...selected.map((file) => `tests/${file}`)], {
      cwd: repositoryRoot,
      stdio: 'inherit',
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Test runner failed');
    process.exitCode = 1;
  }
}
