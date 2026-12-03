import { ingressFetch } from './shared.js';

export default {
  fetch(request: Request, env: CloudflareIngressDirectEnv): Promise<Response> {
    return ingressFetch('direct', request, env);
  },
};
