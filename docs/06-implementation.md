# 06. Stages 0 and 1 implementation

Status: 2026-12-03. This document distinguishes executed code from the target architecture in the other specifications.

## Stage 0 — repository and contracts

Added npm workspaces: `@adamantum/core`, `@adamantum/in-memory`, `@adamantum/cloudflare`, `@adamantum/browser` and `@adamantum/example-minimal`. The two future integration packages do not yet export an API. Core compiles separately with ES2022 and without platform types; ESLint additionally prohibits platform and adapter imports. Added strict TypeScript with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, declaration builds, a lockfile and lint/typecheck/test/example scripts. Working implementation contracts are exported through `core/index.ts`; decisions are recorded in ADR-001–004.

Stage verification: lockfile installation (`npm ci --offline --ignore-scripts --no-audit --no-fund`), lint, strict typecheck and build. No Core runtime dependencies. Limitations: private packages, no publication; Cloudflare/browser are reserved placeholders. Stage 0's next step was the minimal stage 1 flow below.

## Stage 1 — minimal vertical flow

Executed flow:

```text
client endpoint → RouterDispatcher → MessageDispatcher → InMemoryTransport
  → ServiceDispatcher → AbstractService handler → FakeDatabaseAdapter
  → correlated inline RESPONSE/ERROR
```

`ConfigProvider` validates and freezes the manifest. `OperationRegistry` shares one policy snapshot. Router and service extend abstract components with validated Env; transport and database are injected. Policy selects the route and database access. A public client cannot select bindings, weaken authorization or export subclass methods. Endpoints expose only `dispatch`; endpoint factories belong to the trusted composition root and must not be exposed remotely.

[`examples/minimal/src/index.ts`](../examples/minimal/src/index.ts) defines `RecordService`, `IngressRouter`, the manifest and public `records.read` and `records.write` operations on volatile test records. No optional module is required. [`run.ts`](../examples/minimal/src/run.ts) performs write and read. The example is not a CMS.

Tests cover:

- Public read/write E2E without Auth, Redis, DO, Gateway, queue or Egress; a separate test exchanges transport and database without handler changes.
- Missing or unavailable required dependency, missing handler, component/registry configuration mismatch, unsupported capabilities and later-stage requirements.
- Unknown operations and versions, policy override attempts, direct service invocation by a forbidden caller and `source` spoofing.
- Envelope structure, input/output schemas, UTF-8 size and depth limits, deadline/hop limits, cycles, getters and prototype pollution.
- Immutable configuration and independent data copies, response correlation/addressing, error sanitization and no default secret-bearing logs.
- Concurrent calls from different clients without shared request context; deadline after a write without a false rollback promise.

Stage verification: `npm run check` — lint, typecheck, build and **47/47 passing tests** — plus `npm run example`, which returned matching write/read results. Executed on Node.js 26.10.0 and npm 11.19.1. Commands do not start external services. Scope matrix: [`tests/acceptance.md`](../tests/acceptance.md).

## Limitations and next step

Supported: `REQUEST`/`RESPONSE`/`ERROR`, JSON, explicit public operations, direct delivery, dataAccess none/direct, persistence none and inline responses. Without Auth/Security, protected operations are rejected during configuration. No cryptography, tokens, HTTP/WSS/platform RPC, queues, Gateway, D1, DI container, durable idempotency or retry. Domain schemas are application-provided `Schema<T>` implementations; the framework additionally validates the JSON they return. Runtime injects the clock and ID generator.

InMemoryTransport and fake databases provide no durability, transactions or exactly-once. Exceeding a deadline does not interrupt an already running operation or undo its effects. Cloudflare, JWT, WebSocket and crash recovery tests were not run; these mechanisms are not implemented. No deployment or cloud resources were created.

Next step according to the roadmap: **stage 2**, a local Worker/runtime adapter, explicit binding map and D1 direct/D1Gateway proxy, with local tests and no remote deployment. Token security remains stage 3.
