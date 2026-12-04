# 05. Technical references

Documentation checked on 2026-12-03; details and limits must be verified again during implementation.

- [Cloudflare Service Bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/) and [RPC WorkerEntrypoint](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/) — private calls, explicit bindings.
- [RPC lifecycle](https://developers.cloudflare.com/workers/runtime-apis/rpc/lifecycle/) — execution context, cancellation.
- [Durable Objects WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and [hibernation example](https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server/) — hibernation, connection ownership, code updates.
- [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/) — plan-dependent limits and billing.
- [Queues delivery guarantees](https://developers.cloudflare.com/queues/reference/delivery-guarantees/) and [limits](https://developers.cloudflare.com/queues/platform/limits/) — at-least-once, sizes and retention.
- [D1 Worker API](https://developers.cloudflare.com/d1/worker-api/) — binding and batch.
- [Worker environment variables](https://developers.cloudflare.com/workers/configuration/environment-variables/), [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) — environment and deployment credentials.
- [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html) — JWT security best practices.
- RFC 8785 — proposed JSON Canonicalization Scheme standard; verify when choosing a codec.

These are not evidence of the proposed framework's performance. The prototype must verify latency, cost, limits and failure behavior.
