import { createDispatchEntrypoint } from '@adamantum/cloudflare/worker';
import { directEnvSchema, gatewayDispatcher } from './shared.js';

export const D1FromRecords = createDispatchEntrypoint<CloudflareGatewayEnv>({
  envSchema: directEnvSchema<CloudflareGatewayEnv>(),
  createEndpoint: (env) => gatewayDispatcher(env).endpoint('records'),
});

export default { fetch(): Response { return new Response(null, { status: 404 }); } };
