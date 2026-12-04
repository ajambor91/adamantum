# Runtime Core

## Stages 0–1 implementation

[`AbstractComponent`](AbstractComponent.ts) accepts a required typed Env schema and immutable component configuration. Env is validated and shallowly frozen. The composition root is explicit in the [example](../../examples/minimal/src/index.ts). An endpoint is a dispatcher closure, without exporting service methods; only trusted runtime configuration invokes the `endpoint(callerIdentity)` factory. Request context is created separately for every invocation. Request-scoped DependencyRegistry/providers/cleanup and local CommunicationManager are implemented in separate modules. The full IoC container, lifecycle hooks, client sessions/DO and queue below remain planned.

Future runtime design: immutable config, identity, logger and explicit dependencies. The composition root builds the component and adapters; DependencyContainer distinguishes factory (new instance), singleton per runtime (without user state) and request scope. Do not cache a mutable Entity as a singleton. Runtime controls lifecycle and injects context per invocation, including concurrent invocations.

A WorkerEntrypoint / DurableObject adapter is a separate platform class composing AbstractService/Router/Gateway, etc. TypeScript has single inheritance. RPC exposure is restricted to trusted adapters, not all public application methods. InMemory runtime is used for tests.

## Connection Manager

On Cloudflare, a DO holds the WebSocket through the Hibernation API. It assigns sessionId, connectionId, connectionEpoch, nodeId. The registry identifies the current connection owner; an old disconnect must not remove a new entry (compare epoch). Attachments are bounded metadata, not private keys or durable storage. After hibernation, reconstruct state from attachments/storage; reauth and expiry still apply. Egress invokes deliver on a specific DO and does not own the socket itself.

## Queue / Dispatcher

A queue adapter starts a consumer with the appropriate runtime context. Validate → check policy and credential freshness → deduplicate → execute → persist result/outbox → ACK. Retry transient errors only; use a DLQ for permanently unprocessable jobs, with status available to authorized clients. Do not use persistent timers/loops in an ordinary Worker; use schedulers/alarms only when justified. Bound size, concurrency and fan-out.

## Registries

Session Registry, Service Registry and Endpoint Registry have separate contracts. They may use DO storage or Redis Gateway according to configuration. Discovery does not create bindings or grant permissions. Each registry has a scope and configuration version. Runtime modules are optional according to the profile.
