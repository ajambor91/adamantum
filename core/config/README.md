# Configuration Core

## API 0.2 implementation

[`ConfigProvider`](ConfigProvider.ts) accepts an object manifest, validates it during construction and exposes a frozen snapshot. Version, components and complete operation policies are required. Modules default to disabled; enabling them and requesting later-stage policies currently cause configuration errors. Validation also covers duplicates, component cycles and named operation dependencies. A component's dependencies field defines construction resources (DAG); optional outbound defines allowed connections and may contain cycles bounded by the global hop/deadline. [`minimalManifest`](../../examples/minimal/src/index.ts) shows the working format. The merge layers and full profile below are designs for later stages.

## Env and configuration

Every Router, Balancer, Service, Auth, Security, Gateway and runtime adapter receives its own Env type. Env contains actual bindings and secret references. Config contains only validatable settings, policies and adapter identifiers; it does not serialize bindings or secrets.

| Layer | Example |
|---|---|
| Framework defaults | message limits, timeout, deny by default |
| Application manifest | service and operation registry, profiles, permissions |
| Component config | identity, allowed dependencies, transport, namespace |
| Environment override | dev/staging/prod, endpoints, shard sizes |
| Env bindings/secrets | D1, SERVICE, queue, signing key, Redis credentials |
| Request context | user, trace, correlation, deadline; per request |

Merge: defaults → manifest → component → trusted environment overrides; check deployment constraints last. Do not accept client overrides. Config is immutable, versioned and validated at startup (or first invocation in serverless). Generate the routing manifest and binding contracts from one source and check consistency in CI. Do not allow Router and Service policies to diverge.

## Singleton?

Recommendation: inject `ConfigProvider` through the runtime. Normalized immutable config may be memoized per runtime/isolate and configuration version; it is not a global cluster singleton. Do not cache request context, sessions or an object instance holding bindings from a previous Env. Version changes and tests must allow configuration to be recreated. Do not require .env in production; the platform supplies Env.

## Modules and operation policies

Available module ≠ module required by an operation. The manifest declares which modules exist. An operation defines routing, authorization (`public`, `authenticated`, `authorized`, `system`), signing, delivery, named dependencies (contract/provider/binding/allowedOperations/capabilities), persistence and response (`inline`, `egress`). Missing access declaration means deny by default. `public` must be explicit; it does not require a user JWT but does not imply anonymous access to internal gateways.

Routing uses `destination + operation + version` from the message; operation configuration selects its path. A client cannot submit `auth=false`, `database=direct`, `gateway=disabled`, `signing=off` and force their use. A trusted dispatcher may choose within allowed policy, for example a queue for heavy tasks.

Dependency validation:

- Authenticated/authorized requires a configured verifier and appropriate auth mechanism; if a signature is required, an issuer and verifier must be available. Do not disable protected operation requirements during an outage.
- Every named dependency requires a matching token, provider, declared binding, capabilities and allowed operations. Local/factory are implemented; a remote Gateway remains planned.
- `queued` requires a queue and retry/idempotency policy; `egress` requires response routing; reliable resume requires a durable MessageStore.
- Balancer is optional; without it, use a single binding or deterministic DO. Without MessageStore, best-effort is allowed, but redelivery is not guaranteed.
- Disabling a module in production must pass dependency validation. A missing required module is an error, not a fallback to a less secure mode.

Examples: [minimal](../../examples/minimal.yaml), [full](../../examples/full-mesh.yaml). YAML files describe a design/historical variant and are not loaded by the runtime; the working TypeScript manifest demonstrates API 0.2.

API 0.2 update: infrastructure is supplied through named operation dependencies as the handler's third argument; context.database and dataAccess/database are removed. [Migration and scope](../dependencies/README.md). Envelope v1 is preserved.
