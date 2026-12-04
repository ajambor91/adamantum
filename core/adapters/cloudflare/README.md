# Cloudflare runtime adapter

Each deployment has a separate Wrangler config, typed Env and bindings to explicitly declared services, DO namespaces, queues and D1/R2 according to the manifest. Generate types through wrangler types. Use Workers Secrets; ignore local .dev.vars in Git. Environments have separate bindings and keys. Do not assume bindings are inherited automatically between environments.

- Service Bindings RPC with WorkerEntrypoint and named entrypoints; private services without public routes/workers.dev/preview URLs where possible. Gateway and Security expose only necessary interfaces.
- DO for WSS connections, stateful coordination and shards. Ordinary Workers are scaled by the platform. Hibernation API for incoming WS; outgoing WS do not hibernate.
- RPC within an invocation is not durable. Await or bounded waitUntil is best-effort only; use Queues for reliable jobs.
- D1 binding in a Gateway or direct service according to profile. Atomic batch within one DB. R2 is optional.
- Redis: select an external provider (for example an HTTP adapter) or another verified integration. Do not assume a native Cloudflare Redis binding exists. Credentials belong only in appropriate components. Check provider ACLs and latency.
- Select compatibility settings and tool versions during implementation, without guessing. Check current RPC, queue, DO and CPU limits; benchmark minimal and full profiles. Never deploy to production as part of ordinary tests.

Sources and limitations: [docs/05-references.md](../../../docs/05-references.md).
