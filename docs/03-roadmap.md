# 03. Implementation plan for agents

Priority update, 2026-12-04: the [new owner handoff](handoff/2026-12-04/10-NETWORK-AND-SECURITY.md), ADR-013/014 and [Network/Security plan](plans/2026-12-04-network-security.md) supersede the earlier Cloudflare-before-Security sequence below. Current starting increment: integrated Core review plus Network/Security design, then static definition/projection and explicit security gates. Cloudflare stays paused. Historical stage descriptions are retained.

Status as of 2026-12-04: **stages 0 and 1 are implemented locally**, and increments 08/09 are ready for review (dependencies, communication, real Node HTTP/WS). Scope, executed checks and limitations: [implementation report](06-implementation.md). Stages 2–6 remain planned.

Updated handoff order: first 1a — source file refactor; after acceptance, 1c — generic operation dependencies (08); then component communication and real HTTP/WS (09). The first local [post-refactor benchmark](../benchmarks/README.md) measures validation/codec and 1/5/10 hops; there is no comparable pre-change result. Cloudflare/D1 is deferred, and work on `feature/cloudflare-runtime` is preserved. The [handoff](handoff/2026-12-03/00-START-HERE.md) describes the direction; [ROADMAP](../ROADMAP.md) describes current scope and review order.

## Stage 0 — repository and contracts

Strict TypeScript, optional monorepo/workspaces (npm proposed), lockfile, lint/typecheck/test, ADRs. Define core, adapters/cloudflare, adapters/in-memory, sdk/browser and examples packages. Update documentation with code. Do not migrate the old CMS at this stage.

## Stage 1 — minimal vertical flow

Message envelope and schema validation, ConfigProvider, OperationRegistry, AbstractComponent/Router/Service, AbstractTransport + InMemoryTransport, fake DatabaseAdapter, direct inline response. Public read/write operations on test data. Test configuration with disabled modules. This must work without Redis/Auth/DO/gateways. Acceptance: in-memory end-to-end test and negative policy tests.

## Stage 2 — Cloudflare runtime and DB

Worker adapter, private RPC, manifest → binding map, typed Env, local D1 adapter and D1Gateway proxy. The same service works in direct and gateway modes without handler changes. Tests use local Wrangler/Miniflare runtime, without remote deployment. Validate operation registry and permissions.

## Stage 3 — Security and Auth

CredentialVerifier with a test issuer, separate Auth and Security, Redis adapter or fake, JWT with audience/typ/message hash, entrypoint identities, Gateway delegation and rotation. Test signatures, expired/forged/wrong-audience tokens, router bypass attempts and denial during outages. No real secrets in the repository.

## Stage 4 — WSS / Egress

Connection DO, registry, client SDK, multiplexing, correlation, heartbeat and reconnect. Egress remains logically independent. Test multiple clients, hibernation, epoch, user isolation and delivery to the correct session. Best-effort first.

## Stage 5 — queues and persistence

MessageStore adapter, QueueTransport, durable idempotency, retry/DLQ, resume/ACK, deadline and job reauthorization. Crash tests (before/after commit, before ACK, before sending), duplicates. RedisGateway and cache are optional. Test differences in adapter capabilities.

## Stage 6 — balancer and full mesh

Deterministic shards, limits, adaptive strategy, telemetry, manifest/configuration generator, decorators after contract stabilization. Benchmark RPC, auth and gateway overhead, costs, failures and throttling. CMS demo only after SDK stabilization. Record results; do not present forecasts as measurements.

## Definition of done for each stage

Build, typecheck, unit/integration tests, usage example, decisions and limitations, no secrets, no implicit dependencies and no public internal endpoints. Report missing tools/tests instead of guessing.
