# 04. Decision log

## ADR-007 — refactor sources before adding mechanisms (2026-12-03)

The owner's handoff from `doc2` was preserved in `docs/handoff/2026-12-03`. The refactor starts from current main `3e0eff6`, without including Cloudflare work. Governance PR #1 remains open and is neither duplicated nor merged automatically. File organization changes neither protocol, validation semantics nor public package exports. Classes and significant contracts have named modules; small shared envelope contracts remain grouped in Message.ts, and validation helpers remain in validation.ts modules. Indexes contain re-exports only. The handler WeakMap stays private in AbstractService; the internal accessor is not a public package export.

New sequence: structure acceptance first, then a separate dependency refactor (08), then component communication and real HTTP/WS (09). The construction graph remains acyclic; the future allowed-connection graph may contain cycles with a bounded hop/deadline budget. Connection Manager retains responsibility for client handling; Egress is optional, without a mandatory Network Gateway. Future contracts and cryptography remain handoff proposals, without implementation in this PR.

## Established by the project owner

- TypeScript; abstract classes and inheritance for the framework API.
- Initial Router/Load Balancer, ability to activate additional DOs; separate Egress.
- Auth makes decisions; Security handles JWTs and keys; Gateways may verify JWTs locally.
- RedisGateway / D1Gateway as optional intermediaries, direct Redis for Auth; infrastructure RPC returns results to the caller.
- Shared message format, transport and persistence adapters, Env per component.
- Modules can be disabled, with a minimal path without Auth/Gateway; selection follows operation configuration.

## Proposals in this specification (pending approval)

- Immutable ConfigProvider per runtime instead of a global mutable singleton.
- JSON and canonical digest, token types, TTL, dedicated RPC entrypoints, narrow delegation; fail-closed and deny by default.
- Separate runtime classes / Cloudflare adapters; Core without platform imports.
- Optional GenericGateway, AbstractComponent, declarative manifest, decorators after MVP.
- Persistence policies and minimal/full profiles; provisional class/field names and monorepo layout.

## Open ADRs

1. Exact protocol schema (JSON canonicalization, binary codec, versioning).
2. Capability delegation and service identity for shared entrypoints; issuer, key rotation, revocation SLA.
3. Redis provider and actual ACLs; per-domain versus shared DB.
4. Delivery guarantees, MessageStore retention, transactional outbox, offline clients.
5. Dynamic configuration versus generated manifest; safe policy version rollout.
6. Sharding algorithm and measurements; value of multiple Workers versus local components.
7. Exact MVP scope, package manager, schema/JOSE/decorator libraries, project name.

## ADR-001 — stages 0–1 scope and packages (accepted, 2026-12-03)

Selected npm workspaces: `core`, `adapters/in-memory`, `adapters/cloudflare`, `sdk/browser`, `examples/minimal`. Core compiles with ES2022, without Node/DOM types or runtime dependencies. The in-memory integration provides a clock and `randomUUID` through Node, outside Core. Strict TypeScript, ESLint and built-in `node:test` are sufficient at this stage; the lockfile pins tools. Tests run without process isolation between files (`--experimental-test-isolation=none`), making executed cases visible in the report in the current Node 26 environment too.

Cloudflare and browser have explicitly empty packages, without fake APIs. CMS, Auth/Security, Gateway, queue, balancer, Egress and MessageStore remain outside scope. No deployment was performed. Corresponding `true` flags and policies requiring these modules cause configuration errors, including when a client declares a weaker policy.

## ADR-002 — manifest, Env and policies (accepted, 2026-12-03)

Stage 1 accepts a configuration object (for example a TypeScript manifest); it does not load YAML or `.env`. `ConfigProvider` validates, copies and deeply freezes configuration, and freezes the provider itself. Only limits and disabled module flags have defaults. Each operation explicitly declares `access`, `signing`, `delivery`, `dataAccess`, `persistence`, `response`, `transport`, `binding`, `allowedCallers`, address and version. Missing declarations do not create a public operation. Duplicates, component dependency cycles, unknown keys and references to undeclared components are rejected.

The registry key is `(destination, operation, version)`. Router and service share the same configuration snapshot; the dispatcher checks consistency with component configuration. The manifest selects a static binding and the adapter holds its actual implementation. `dataAccess: direct` requires a declared dependency identifier and injected adapter. `none` injects no database. Config contains no bindings or secrets; each component's Env has its own type and required schema. The Env container is shallowly frozen to avoid freezing live binding state.

Multilayer configuration merging, manifest generation and dynamic rollout are not yet implemented. The composition root creates a new provider on version changes. Dependency identifiers that do not name components identify adapters; runtime checks required resources. Stage 1 has neither a global DI container nor global user context.

## ADR-003 — protocol and execution boundary (accepted, 2026-12-03)

The implemented v1 subset covers `REQUEST`, `RESPONSE`, `ERROR`, JSON `schemaVersion: 1`, integer Unix millisecond timestamps and `routing.operationVersion`. Unknown types/versions/fields, `__proto__`, `constructor`, `prototype` keys, non-JSON objects, getters, cycles and oversized/deep data are rejected. Default limits: 64 KiB, depth 32, 16 hops and lifetime 60 s. Configuration may change them within validated bounds; adapters and domain schemas may apply narrower limits.

This stage accepts neither a security section nor tokens. No digests, signatures or cryptographic canonicalization. The full security schema remains open until stage 3. Ordinary JSON validation is not an RFC 8785 implementation.

`AbstractService` registers handlers in a private module registry. `ServiceDispatcher` snapshots the approved set at startup. An endpoint is a closure exposing one `dispatch` method, not a public subclass method; received names are not used to invoke methods dynamically. The adapter assigns caller identity; the receiver always checks policy again. Ingress overwrites `source`, `replyTo`, trace, attempt and hop count. It does not expose system or gateway addresses through the public registry.

An invalid envelope rejects the call through `FrameworkError`. An error after lookup for a valid envelope returns a correlated `ERROR` with a fixed message. Handler exceptions and output errors produce `INTERNAL_ERROR`; exception text reaches neither clients nor logs. Each invocation has a separate immutable context. There is no default payload logger.

## ADR-004 — adapter interchangeability and guarantees (accepted, 2026-12-03)

The public API uses inheritance; infrastructure uses composition. `AbstractTransport` declares request/send/durable; runtime rejects inline without request. `InMemoryTransport` copies data at boundaries and has a closed binding map. `send` is awaited best-effort. The database exposes only named registered operations through `AbstractDatabaseAdapter.execute`, without arbitrary client SQL or commands. `FakeDatabaseAdapter` is neither durable nor transactional.

Deadline is checked before execution and after awaited work completes; this stage does not interrupt an already running handler and has no rollback mechanism. A timeout does not prove that no write occurred. No retry, durable idempotency, resume or exactly-once. No queue or WebSocket guarantees are promised. The next stage implements a local Cloudflare adapter and D1 direct/gateway paths using the same handler.

Executed checks and current limitations are recorded in the [implementation report](06-implementation.md).

## ADR-005 — Git, CI and release approval (accepted, 2026-12-03)

The owner selected `ajambor91/adamantum` and authorized automatic branches, commits, pushes and PRs. The repository had no history; `main` and `release` were initialized with stages 0–1. Subsequent changes require a working branch and PR to `main`; no automatic merge, direct main/release changes or force push. Releases, release branch updates and tags require separate approval. The code remains a prototype.

Missing local Git credentials were handled by publishing through the existing GitHub connector and fetching published objects. The original local snapshot was preserved on an auxiliary branch; tree equality was checked before switching to main. Connector tokens are not copied into the shell. CONTRIBUTING describes target PR/review/status protections; unavailable administrative tooling does not mean rules have been configured.

CI covers lint, strict typecheck, build, disjoint test groups, example and structural Core independence checks. It does not deploy or publish packages. IMPLEMENTATION_STATUS records session state and the next step; existing docs/core continue to define architecture.

## ADR-006 — multilanguage direction (accepted, 2026-12-03)

TypeScript is the first reference implementation. The target standard should allow Java/Quarkus/GraalVM, Python, C#/.NET/Native AOT runtimes and a hybrid mesh. Adapter direction and contract planning are recorded in `specification/README.md`, linking to existing specifications. TS types are not an interoperability standard; cross-language conformance is not yet claimed, and this task implements no additional runtimes. Unstable schemas and missing cryptographic test vectors remain explicit limitations.

## ADR-008 — explicit operation dependencies (2026-12-04)

Integration of #1/#3 was prepared in PR #4 (without merging main). Task 08 depends on it as instructed by the owner. API 0.2 removes special DB access from context/dispatcher and dataAccess/database from the manifest. Code defines tokens, the manifest assigns scope/binding, and the registry supplies implementations. Providers are local or factory; exact alias/token agreement, capabilities and allowed operations are enforced. Cleanup follows every run, without automatic retries. Token/scope strategy is trusted code, not a sandbox. The envelope is unchanged. Generic metadata and the operational connection graph are not a full DI container.

## ADR-009 — v1 models and communication (2026-12-04)

Request/Response/ErrorMessage models extend AbstractMessage and hold immutable DTOs. Existing public API names RequestMessage/ResponseMessage still mean wire DTOs; classes are exported as Request/Response to preserve typed plain objects. MessageFactory creates metadata; JsonMessageCodec handles JSON text, and transport owns bounded UTF-8 bytes. ParseJson still rejects class instances. Type/correlation/addressing/unknown-field rules of v1 are unchanged. The cryptographic profile in handoff09 is a design, without security fields or signatures in current v1.

CommunicationManager is a local runtime coordinator; a handler receives only OperationClient through a dependency strategy. The contract binds schemas and a logical operation. New messageId, shared trace, narrowed deadline and increasing hopCount. Each receiver checks its own policy. Optional component.outbound separates allowed connections from the dependencies construction DAG; omitting outbound preserves previous declarations. Network connections may contain cycles; execution must respect the global budget.

Significant JSON/envelope/config validators were extracted into classes, wire codes/types into domain constants, and FrameworkError subclasses added. Internal diagnostics do not reach clients. AST checks enforce class naming/ownership, barrel-only indexes and semantic error codes; leaf helpers remain functions. ESLint builtin paths are exact names, so local constants directories are not confused with Node constants; the platform prohibition and independent graph check remain active.

## ADR-010 — first real HTTP transport (2026-12-04)

@adamantum/node-rpc is a separate Node adapter. The profile allows only static 127.0.0.1 endpoints, with no public listeners or production identity claim. The composition root assigns a fixed receiver; header/source does not select the caller. Two local listeners and independent A/B config/runtime pass real E2E tests. Bounded UTF-8 bytes, pending, timeout, response correlation and cleanup; no retry. Listen permission is required: the sandbox returned EPERM, and all 75 tests passed after authorized local execution. HTTP status is separate from the ERROR envelope; details are in the adapter README.

## ADR-011 — internal WebSocket and bounded resources (2026-12-04)

A separate Node package uses pinned ws, without Core depending on Node/DOM/ws. A peer transports request/reply in both directions; incoming dispatch does not use the outgoing pending map. The trusted composition root assigns receiver/caller, and public source grants no permissions. The profile listens only on 127.0.0.1 and rejects browser Origin. Loopback is a demo restriction, not a production identity guarantee; multi-host use requires a separate authenticated profile.

Pending has a cap, deadline, unique IDs and cleanup. Replies check addresses/operation/version/correlation; an unsolicited or late reply cannot complete another request. Frame bytes, UTF-8, incoming concurrency, write buffers and peer count are bounded. The global work limiter retains its permit after disconnect until the handler finishes, preventing connection churn from bypassing limits. Heartbeat detects a silent peer. Reconnect is explicit, has bounded backoff and returns a fresh capability for the root to inject again. It never replays pending calls; timeout/disconnect do not undo effects. Tests use real listeners and the same handlers as InMemory/HTTP.

## ADR-012 — public v1 profile and measurements (2026-12-04)

Extracted a normative schema for the actual supported public JSON v1 and language-neutral valid/invalid/UTF-8 fixtures in specification. Ajv is a test dependency, not a Core dependency. The schema validates structure; runtime enforces time relationships, bytes/depth/hops, ACL and correlation. Adding security/causation/new types requires an explicit profile or version. Legacy JSON.parse and duplicate-key semantics are unchanged; JSON.stringify is not presented as JCS.

Secured JSON remains an open Security-stage decision: protected header+routing+payload projection, RFC8785 JCS, detached JWS with pinned alg/kid/typ, separate authorization JWT bound to digest/issuer/audience/scope and verified caller. Details and the unresolved signer model are in handoff09 §6. No implementation, keys, signatures or cryptographic vectors in current v1; protected policies remain fail-closed. We do not independently select an issuer model or custom primitives.

The first post-refactor benchmark separates raw-domain, validation/copies, codec and full InMemory paths with 1/5/10 hops. It measures 3 payload sizes, 2 concurrency levels, percentiles/throughput/CPU/RSS/heap and separate V8 allocation sampling. Raw-domain has no equivalent guarantees; heap delta is not total allocations. Results record the source fingerprint and method, without production forecasts, a CI threshold or a regression claim against a nonexistent pre-change baseline.

## ADR-013 — component, logical network and physical deployment (2026-12-04)

Status: design decision for the next implementation increments; proposed API names are not runtime exports. The owner accepts the current architecture and requests Network Definition before further platform work. [Network design](../specification/network/README.md) defines immutable logical snapshots, separate physical deployment/binding input, static discovery and minimal per-instance projection. CommunicationManager remains local. NetworkRegistry is an optional local index, never a mandatory central service or source of authority. Logical components can have multiple admitted physical instances behind one stable address.

Keep construction DAG, allowed communication graph and physical placement separate. Roles, discovery records and endpoint URLs grant no permissions. Receiver policy remains authoritative. Local projection must separate inbound policies/dependencies from outbound contracts/routes and reveal only required references, never global secrets/providers. Current global ConfigProvider/OperationRegistry assumptions require an explicit compatibility boundary, not deletion of required validation or fabricated remote operations. N1 implements metadata validation/discovery; N2 integrates projection with existing dispatch. No public API or v1 wire change is made by this design PR.

The [new owner handoff](handoff/2026-12-04/10-NETWORK-AND-SECURITY.md) supersedes the earlier Cloudflare-before-Security order: stabilize Network and Security contracts first; preserve paused #2. The [staged plan](plans/2026-12-04-network-security.md) is R0 review/fixes → D0 design → N1/N2 static network/projection → S1–S4 secured parser/integrity/authorization/channel → generic infrastructure and A/B/C demonstrator. Historical ADRs remain historical; no protected-branch merge or production rollout is implied.

## ADR-014 — separate component integrity, issuer authorization and channel security (2026-12-04)

Status: proposed security profile; no signer/provider/issuer/replay implementation in this increment. [Security design](../specification/security/README.md) keeps public JSON v1 unchanged and proposes a distinct secured version. A trusted binding selects profiles; protected operations never downgrade to public v1. Strict raw JSON parsing rejects duplicate/escaped names, invalid Unicode/numbers and resource abuse before reviewed RFC8785 JCS and JOSE signing. Runtime adapters own platform crypto; Core retains policy/contracts and zero runtime dependency unless a later ADR explicitly changes that boundary.

The component signs the exact canonical header+routing+payload projection with a purpose-bound key; transit is mutable and grants no authority. A separate SecurityService issuer, after verified Auth decisions, issues a digest/audience/actor/scope/deadline-bound authorization proof using distinct keys. Both are checked against local policy and admitted peer/key identity. ES256/P-256 detached JWS is the first candidate, with pinned type/algorithm/purpose and no token-selected key URLs; activation requires normative schemas, fixed verification vectors and independent interoperability evidence. No own crypto primitives, global shared signing secret or arbitrary signing oracle.

Replay admission requires atomic bounded state and explicit multi-instance consistency, independently of idempotency/rollback. Delegation is rejected until explicitly supported; fresh nested proofs cannot expand scope, deadline or call budget. TLS/peer authentication is separate from stored-message integrity. Local public profiles remain optional; missing verification fails closed for protected requirements. Generic infrastructure and multi-host demonstrations wait for their Network/Security gates. Standards references and unresolved library/claim details are recorded in the design; documentation and interfaces alone are not implemented security.

## ADR-015 — bounded static network metadata and pure local projection (2026-12-04)

Implemented the first additive Network Definition API in core/network. Plain-object manifests keep logical component/role/address/trust declarations separate from physical process instances, binding descriptors and explicit per-instance routes. Text input is rejected until duplicate-aware parsing exists. Unknown fields, secrets/live bindings, unsupported profiles/platforms/capabilities and invalid/duplicate references fail configuration. Construction dependencies reuse the existing DAG validator; allowed communication cycles remain separate metadata and do not bypass runtime call budgets.

NetworkDefinition is immutable, NetworkRegistry/Topology are local objects, and StaticComponentDiscovery extends the replaceable discovery contract. Multiple instances share a logical address; ambiguous unique lookup and absent explicit routes fail instead of selecting arbitrary targets. NetworkConfigProvider projects only own declarations, relevant direct edges, selected binding/target and minimal peer metadata. It grants no permissions and performs no endpoint lookup or socket creation. Role/trust declarations are not verified identity.

The pure metadata projection implements the data boundary planned in ADR-013. Runtime integration N2 remains separate: no fake operations, copied global configuration or fabricated remote dependency policies were added to legacy ConfigProvider/dispatchers. This is additive API 0.2 with explicit export fixture updates; wire v1 and existing callers are unchanged. Tests cover privacy, mutation isolation, zero-inbound clients, replicas/routes, graph distinction and negative input/capability cases; the executable metadata example is included in full checks and CI. Security design remains unimplemented; Cloudflare is still paused.
