import { createDispatchEntrypoint } from '@adamantum/cloudflare/worker';
import { directEnvSchema, serviceDispatcher } from './shared.js';

export const RecordsFromIngress = createDispatchEntrypoint<CloudflareServiceDirectEnv>({
  envSchema: directEnvSchema<CloudflareServiceDirectEnv>(),
  createEndpoint: (env) => serviceDispatcher('direct', env).endpoint('ingress'),
});

export default { fetch(): Response { return new Response(null, { status: 404 }); } };
