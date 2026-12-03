import { createDispatchEntrypoint } from '@adamantum/cloudflare/worker';
import { gatewayServiceEnvSchema, serviceDispatcher } from './shared.js';

export const RecordsFromIngress = createDispatchEntrypoint<CloudflareServiceGatewayEnv>({
  envSchema: gatewayServiceEnvSchema<CloudflareServiceGatewayEnv>(),
  createEndpoint: (env) => serviceDispatcher('gateway', env).endpoint('ingress'),
});

export default { fetch(): Response { return new Response(null, { status: 404 }); } };
