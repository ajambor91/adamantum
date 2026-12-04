# Operation dependencies (API 0.2)

A handler receives `(input, context, deps)`. Context contains immutable metadata only. Code declares aliases and `DependencyToken<T>`; the manifest assigns contract/provider/binding/allowedOperations/capabilities to aliases. The composition root builds a closed DependencyRegistry. Missing or extra aliases and incorrect contracts/providers/bindings/capabilities reject startup.

LocalDependencyProvider shares a resource without user state; FactoryDependencyProvider acquires a request-scoped lease only after policy and input validation. Cleanup runs after success, errors and partial acquisition; a global pool is not closed per request. Scope closes after invocation, and facades reject later use and expired deadlines.

Example: `dependencies: { ordersDb: databaseToken, auditDb: databaseToken }`, with `deps.ordersDb.execute(...)` in the handler. Each manifest alias has its own binding and allowedOperations. databaseToken rejects forbidden IDs before invoking the adapter. A custom non-database contract token supplies a runtime validator and a strategy creating a restricted facade; it must call access.assertAllowed/assertActive. This is trusted code, not a sandbox or a function loaded from a message. Generic types/instanceof alone do not prove semantic permissions.

Breaking migration from 0.1: context.database and operation fields dataAccess/database are removed. Explicit dependencies (including `{}`) replace them. AbstractDatabaseAdapter and the envelope are unchanged. Resolver and scope objects are internal and are not exported to handlers. Proxy/service/agent are not advertised as ready providers; local and factory are currently available.
