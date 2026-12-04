# Service Core

## API 0.2 implementation

[`AbstractService`](AbstractService.ts) extends `AbstractComponent`; protected `defineOperation` registers versioned handlers and input/output schemas. [`ServiceDispatcher`](../messaging/index.ts) snapshots the registry at startup and enforces the manifest, caller identity, deadline and schemas independently of the router. Each operation receives a separate immutable metadata `RequestContext` and a third `deps` argument containing only declared scoped dependencies. Tokens, the manifest and trusted registry are checked at startup; local/factory providers perform cleanup after every invocation. The dispatcher has no special DB path. A subclass cannot replace the dispatcher with its own public method. Decorators, an abstract repository, auth and durable idempotency remain planned.

`AbstractService` holds the handler registry; the controlled dispatcher composes validation, per-request context, policy enforcement, scoped dependencies, responses and errors. An optional `AbstractRepository` provides domain persistence abstraction, but is not a mandatory layer. Developers extend the class and define their handlers, not transport. Decorators `@Operation`, `@Public`, `@Authorize`, `@Queued`, `@InjectGateway`, `@Idempotent` are a provisional API; an explicit manifest can be used first to avoid dependence on a particular TS decorator model.

```text
Runtime entrypoint
  validate message + version + caller
  resolve allowlisted operation / trusted policy
  enforce user authorization if required
  establish immutable request context
  check idempotency if required
  invoke registered handler of child class
      optional repository
      adapter / gateway call(s)
  persist result if required
  emit response to egress OR return inline according to policy
  sanitize errors / trace / cleanup
```

Handlers have no access to the Security key or a global mutable context. They cannot arbitrarily change trusted replyTo. The framework restricts RPC exposure to a controlled entrypoint. A repository may use a local DatabaseAdapter or a D1Gateway proxy; in the full profile it does not receive a raw DB binding. In the direct profile it receives a restricted local adapter. A service may communicate with another service through a declared [OperationClient](../communication/README.md), directly or through an approved route.

API 0.2 update: infrastructure is supplied through named operation dependencies as the handler's third argument; context.database and dataAccess/database are removed. [Migration and scope](../dependencies/README.md). Envelope v1 is preserved.
