import { ingressFetch } from './shared.js';

export default {
  fetch(request: Request, env: CloudflareIngressGatewayEnv): Promise<Response> {
    return ingressFetch('gateway', request, env);
  },
};
