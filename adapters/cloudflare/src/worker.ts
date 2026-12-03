import { WorkerEntrypoint } from 'cloudflare:workers';
import type { DispatchEndpoint, ResponseMessage, Schema } from '@adamantum/core';

export type DispatchEntrypointConstructor<Env> = new (ctx: ExecutionContext, env: Env) =>
  WorkerEntrypoint<Env> & DispatchEndpoint & { fetch(request: Request): Response };

/**
 * The business class is composed behind a fixed capability. The generated class
 * has no public helper methods: TS protected methods would also be visible to RPC.
 */
export function createDispatchEntrypoint<Env>(options: {
  readonly envSchema: Schema<Env>;
  readonly createEndpoint: (env: Env) => DispatchEndpoint;
}): DispatchEntrypointConstructor<Env> {
  const parseEnv = options.envSchema.parse.bind(options.envSchema);
  const createEndpoint = options.createEndpoint;
  return class extends WorkerEntrypoint<Env> {
    async dispatch(message: unknown): Promise<ResponseMessage> {
      try {
        return await createEndpoint(parseEnv(this.env)).dispatch(message);
      } catch {
        // RPC errors may otherwise carry SQL, secret binding names, or payloads.
        throw new Error('Framework dispatch rejected');
      }
    }

    override fetch(): Response {
      return new Response(null, { status: 404 });
    }
  };
}
