# Adamantum — operation dependency refactor

**Date:** 2026-12-03 | **Repository:** https://github.com/ajambor91/adamantum

**Task:** `refactor/operation-dependencies` | **Priority:** after the source structure refactor, before further Cloudflare/D1/Gateway development.

## 1. Instruction and goal

Continue the existing TypeScript Core. Do not rebuild the framework. Remove special treatment of a single database in `RequestContext` and dependency resolution. An operation must be able to use zero, one or multiple explicitly named dependencies with different contracts: DB adapters, cache, service clients, Gateways, connectors, clock, AI agents or local libraries. Core must not assume all dependencies are databases or remote components.

Preserve the message-driven architecture, `AbstractComponent`, `AbstractService`, controlled dispatcher, handler registry, platform-independent Core, optional modules and security rules. Do not implement HTTP, WSS, Cloudflare, real brokers, new runtimes or a full DI container as part of this task.

This document extends handoff `00–07` and updates the work order: a separate **1c — generic operation dependencies** stage after source organization and before stage 2. If a B0–B2 baseline already exists, preserve it and repeat it after the change; a missing baseline does not justify invented results.

## 2. Pre-change audit

- Read `AGENTS.md`, `IMPLEMENTATION_STATUS.md`, roadmap, ADRs, handoff and current sources. Check `git status`, current branches and PRs. Account for changes made since this document was written.
- Locate all uses of `RequestContext.database`, `AbstractDatabaseAdapter`, `dataAccess`, `dependencies`, `OperationDefinition`, `RegisteredHandler`, `ServiceDispatcher`, `OperationRegistry`, manifests and composition root factories. Names and paths may differ after earlier refactoring.
- Reproduce test status from the lockfile, `npm run check` and `npm run example` (or current equivalents). Record results and commit. Do not assume the historical 47 tests are the current result.
- Do not combine this task with mechanically splitting `index.ts`. If an earlier PR is incomplete, finish it separately; respect review rules and do not merge it yourself. A new branch should start from approved current `main`.

## 3. Target responsibilities

| Element | Responsibility |
|---|---|
| `RequestContext` | Metadata for one execution; no infrastructure adapters |
| `OperationDefinition` | Input/output schema, handler and typed contract for required dependencies |
| Operation manifest | Explicit allowed alias-to-resource bindings and scope/capabilities |
| `DependencyRegistry` | Trusted provider/contract registry and static bindings |
| `DependencyResolver` | Validate declarations, resolve dependencies and create a restricted operation scope |
| Provider | Supply a contract-conforming implementation, local or proxy |
| `ServiceDispatcher` | Caller/policy check, validation, scope creation, invocation, response validation |
| Business handler | Execute logic using explicit dependencies, without topology/deployment knowledge |

`RequestContext` remains immutable per request. Remove `database` from the target contract; retain existing metadata. Do not replace it with `context.get(anyName)` or `context.env` containing a full binding map.

Keep `AbstractDatabaseAdapter` and existing DB adapters; change how they are supplied. Do not change the message protocol to carry dependency objects. Dependencies and DI tokens are runtime-local, not part of the serialized envelope.

## 4. Proposed TypeScript contracts

The following is an API sketch, not implementation ready to paste. Adapt it to current `Schema`, `JsonValue`, `Env` and dispatcher types. Keep the public API strongly typed; do not use `any` as the solution.

```ts
export interface DependencyToken<T> {
  readonly id: string;
  // Bind T to the token at the type level and provide actual
  // runtime validation of the contract/capabilities.
  readonly validate: (value: unknown) => value is T;
}

export type DependencySpec = Readonly<
  Record<string, DependencyToken<unknown>>
>;

export type ResolvedDependencies<D extends DependencySpec> = {
  readonly [K in keyof D]: D[K] extends DependencyToken<infer T>
    ? T
    : never;
};

export interface OperationDefinition<
  Input extends JsonValue,
  Output extends JsonValue,
  D extends DependencySpec = Record<string, never>
> {
  readonly operation: string;
  readonly version: number;
  readonly input: Schema<Input>;
  readonly output: Schema<Output>;
  readonly dependencies: D;
  readonly handler: (
    input: Input,
    context: RequestContext,
    dependencies: ResolvedDependencies<D>,
  ) => Output | Promise<Output>;
}
```

Simpler generics are acceptable if they preserve alias → contract → handler type correlation and runtime checks. `dependencies: {}` is valid for operations without dependencies; an optional API shorthand is acceptable only if unambiguous and safe. Keep operation registration simple, including handlers ignoring the third argument.

A token represents a contract, not a specific instance or credential. Its ID must be unambiguous and versioned where needed. The manifest and composition root must check token/provider agreement; TypeScript generics or `instanceof` alone cannot prove semantics or permissions. Runtime validators are trusted code, not functions received in a client message.

`RegisteredHandler` remains a unified internal representation. It should capture dependency declarations and validated parse/invoke functions. If heterogeneous handler types require erasure, restrict casts to one well-documented internal adapter after validation. Do not allow untrusted handler invocation with an arbitrary deps object. Prefer a controlled pipeline without public unvalidated dispatch/invoke methods.

## 5. Target usage example

```ts
// Tokens are created/registered by trusted application code.
// ordersDbToken and auditDbToken may share the same DB contract.
this.defineOperation({
  operation: 'orders.read',
  version: 1,
  input: orderRequestSchema,
  output: orderResponseSchema,
  dependencies: {
    ordersDb: databaseToken,
    auditDb: databaseToken,
    customerService: customerClientToken,
  },
  handler: async (input, context, deps) => {
    const order = await deps.ordersDb.execute('orders.read', input);
    // Validate/type the adapter result according to the domain contract.
    await deps.auditDb.execute('audit.write', {
      messageId: context.messageId,
    });
    // Another service's client exposes only the allowed contract.
    // Its exact signature depends on the future ServiceClient.
    return orderResponseSchema.parse(order);
  },
});
```

The example illustrates multiple databases and a service client; it mandates neither the future client API nor cross-database transactions. A non-database test at this stage may use an ordinary local object with a method, without implementing a full ServiceClient.

## 6. Manifest and providers

Example configuration shape (pseudoconfiguration, not an existing format):

```yaml
operations:
  - destination: service://orders
    operation: orders.read
    version: 1
    dependencies:
      ordersDb:
        contract: database.v1
        provider: local
        binding: orders-db
        allowedOperations: [orders.read]
      auditDb:
        contract: database.v1
        provider: local
        binding: audit-db
        allowedOperations: [audit.write]
      customerService:
        contract: customers.client.v1
        provider: local
        binding: customer-client
        allowedOperations: [customers.read]
  - destination: service://orders
    operation: health.check
    version: 1
    dependencies: {}
```

Retain the existing `(destination, operation, version)` key and other policies (access, signing, transport, delivery, persistence, response, allowedCallers, etc.). Do not introduce a second independent source of truth. Code declarations define expected aliases/contracts, the manifest assigns approved bindings, and the composition root supplies implementations. Validate agreement across all three layers.

A local/in-memory provider and simple resolver suffice at this stage. Optionally add a test proxy with the same contract if it requires no new subsystem. Target `Gateway`, `Service`, `External`, `Agent` providers remain extensions, not empty stubs advertised as working API. A provider need not be a network component or extend `AbstractComponent`. Use Strategy and Adapter; prefer small classes/interfaces and composition over multiplying abstractions.

## 7. Required lifecycle and security

1. The composition root builds a closed registry of local resources and providers; the configuration snapshot is immutable. Do not let a client choose a binding, alias, provider, URL, permission or contract through the envelope.
2. At startup, validate required aliases, absence of extra declarations, unknown bindings, contract/capability agreement, unsupported provider types and policies. Reject invalid or ambiguous data fail-closed. Distinguish configuration validation from temporary unavailability of a real service.
3. The dispatcher checks envelope validity, deadline/hops, caller identity and operation policy before acquiring request-scoped access or invoking dependencies. Preserve input/output validation and error sanitization. Continue rejecting protected operations when auth is not implemented.
4. Inject only the aliases and permitted functions for the operation. Merely hiding other aliases does not enforce permissions within an adapter. Example: with `allowedOperations: [orders.read]`, the DB facade must reject `orders.delete` before invoking the raw adapter. A service/Gateway client must also enforce target scope at the receiver when remote integration exists.
5. Do not pass a global registry, full Env, platform secrets, raw bindings or scope escalation capabilities to handlers. Do not deeply freeze live connections/adapters; freeze the dependency container and use restricted facades. `Object.freeze` does not guarantee adapter method security.
6. Create a separate scope per invocation. Stateless adapters/pools may be shared within the runtime, but user context, decisions and delegated credentials must not leak between requests. If a provider needs cleanup, run it after errors too; do not release a global pool after every request. Do not add complex lifecycle machinery unless initial adapters require it.
7. Security applies to the controlled runtime path. Subclass code in the same process may have other host permissions; DI is not a sandbox. Real isolation of untrusted code requires separate execution boundaries and resource limits.
8. Map configuration and execution failures to existing `FrameworkError`/codes; do not return secrets, private binding names or internal exceptions to clients. Do not introduce automatic side-effect retries. Timeout still does not imply rollback.

## 8. Existing code migration

- Remove DB specialization from `RequestContext`, `ServiceDispatcher` and `RegisteredHandler` where it concerns resource injection. Preserve the `WeakMap`/registry snapshot mechanism and private dispatch endpoint.
- Replace `dataAccess: none/direct/gateway` with uniform operation dependency declarations. Keep them separate from `delivery`, `transport` and `persistence`: access mode applies per dependency, not per operation. Message persistence remains a separate policy.
- Inspect the existing component `dependencies` field: if it describes topology/bindings, do not overload it with new semantics without distinguishing scope. Preserve infrastructure graph validation; do not treat all local dependencies as network edges. Message loop protection remains required.
- Migrate the in-memory adapter, example `RecordService`, factory/runtime and tests. Existing `records.read`/`records.write` should produce the same results; clients should not change how they invoke them. No changes to the envelope, addressing, correlation or public response schemas.
- This is an intentional handler-author and manifest API change, not a purely mechanical refactor. As the framework is early, prefer one coherent migration over two permanent paths. Check the declared version/SemVer and consumers; if a compatibility period is required, propose an explicit temporary migration adapter with tests and a removal plan. Never silently fall back to broader permissions.

## 9. Proposed file structure

```text
core/
  service/
    AbstractService.ts
    RequestContext.ts
    OperationDefinition.ts
    RegisteredHandler.ts
    internal/ServiceHandlerRegistry.ts
    index.ts
  dependencies/
    DependencyToken.ts
    DependencyDefinition.ts
    DependencyProvider.ts
    DependencyRegistry.ts
    DependencyResolver.ts
    DependencyScope.ts
    index.ts
  persistence/                 # retain existing DB abstractions
adapters/
  in-memory/                   # local implementations and fixtures
```

Do not create a file for every trivial helper if readability suffers. Significant classes and contracts are separate; `index.ts` only exports, and internal imports avoid unnecessary barrels/cycles. Do not publicly export the handler registry, privileged resolver or endpoint factories intended for trusted runtime. Verify package exports. Class names are proposals; adapt them to the project's current style.

## 10. Acceptance tests and Definition of Done

- [ ] An operation without dependencies works in the minimal profile; it needs no DB, provider registration or additional external service.
- [ ] One operation receives two independent instances of the same DB contract under different aliases; reads/writes reach the correct instance.
- [ ] An operation uses a local non-database dependency, for example a test service client; Core does not import its concrete implementation.
- [ ] Replacing an implementation of the same contract in the composition root changes neither handler nor client message.
- [ ] Compile-time: an unknown alias or incorrect handler dependency type causes a TypeScript error (for example controlled `@ts-expect-error` tests).
- [ ] Runtime: missing required aliases, extra aliases, duplicates in formats that preserve them, incorrect contracts, unknown providers/bindings and incompatible capabilities are rejected. Do not claim to detect duplicates lost by the parser before validation.
- [ ] Operations of the same class receive different scopes; `health.check` gets no DB, and `orders.read` gets no forbidden client. A forbidden command through an allowed facade is rejected without side effects.
- [ ] A client cannot replace bindings, providers, dependencies, identity or policy through a message; unauthorized requests invoke neither handler nor request-scoped provider.
- [ ] Concurrent requests share neither context nor delegated permissions; cleanup is tested if the provider owns request-scoped resources.
- [ ] Invalid input/output, duplicate handler, deadline, correlation, error sanitization and dispatcher protection tests are retained. Do not weaken existing tests to obtain green CI.
- [ ] `npm run check`, `npm run example`, Core independence and all new tests actually executed; results and limitations documented. Explain why any test cannot run.
- [ ] README, service/dependencies/config documentation, manifests, ADRs, specification, acceptance matrix, `ROADMAP.md`, `CHANGELOG.md`, `IMPLEMENTATION_STATUS.md` and applicable benchmark fixtures updated; examples match the new API.

## 11. Git and next-agent report

Follow existing governance rules. Use a separate `refactor/operation-dependencies` branch (or conforming name), logical Conventional Commits, push and PR to `main` after secret checks. Do not push directly to main/release, force push, merge, publish or deploy automatically. If an earlier PR blocks the start, preserve state and clearly describe the dependency rather than introducing conflicting changes.

Final report: contract changes, concrete before/after examples, scope and migration decisions, executed commands and results, any measurement regressions, commit/branch/PR, open issues and exact next step. Update `IMPLEMENTATION_STATUS.md` during work too, so another agent can resume after token exhaustion.

**Architectural criterion:** a handler declares what it needs and performs its operation; runtime decides how and where to supply those resources under trusted policy. A database is not a special case in Core. Do not change Adamantum's philosophy.
