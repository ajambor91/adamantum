import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const configurations = [
  ['ingress-direct', 'CloudflareIngressDirectEnv'],
  ['ingress-gateway', 'CloudflareIngressGatewayEnv'],
  ['service-direct', 'CloudflareServiceDirectEnv'],
  ['service-gateway', 'CloudflareServiceGatewayEnv'],
  ['gateway', 'CloudflareGatewayEnv'],
];
const unknown = process.argv.slice(2).filter((argument) => argument !== '--check');
if (unknown.length) throw new Error('Only --check is accepted by the Cloudflare type generator');
const check = process.argv.includes('--check');
if (!check) mkdirSync(resolve(repositoryRoot, 'examples/cloudflare-local/types'), { recursive: true });
const temporaryDirectory = mkdtempSync(join(tmpdir(), 'adamantum-wrangler-types-'));
try {
  for (const [component, interfaceName] of configurations) {
    const result = spawnSync(process.execPath, [
      resolve(repositoryRoot, 'node_modules/wrangler/bin/wrangler.js'),
      'types',
      `examples/cloudflare-local/types/${component}-env.d.ts`,
      '--config', `examples/cloudflare-local/wrangler.${component}.jsonc`,
      '--env-interface', interfaceName,
      '--include-runtime=false',
      '--include-main-module=false',
      ...(check ? ['--check'] : []),
    ], {
      cwd: repositoryRoot,
      stdio: 'inherit',
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: 'false',
        WRANGLER_LOG_PATH: join(temporaryDirectory, 'wrangler.log'),
      },
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1;
      break;
    }
  }
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
