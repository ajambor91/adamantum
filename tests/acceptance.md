# Acceptance test matrix

## Current verification — 2026-12-04

Static network metadata adds 9 tests (101 total): immutable definition/discovery/projection, explicit multi-instance routing, minimal peer disclosure, zero-inbound clients, DAG versus communication cycles, reference/duplicate/capability/profile/secret-field denials and bounded/accessor-safe input. tests/types also enforces projection readonly and peer shape. These do not assert projected runtime execution or authenticated discovery.

Integration review adds rejected HTTP streaming-body cancellation and concurrent/reverse-order dependency cleanup regressions: **92/92** tests. The 90-test results below describe the preceding implementation baseline; [review evidence](../docs/reviews/2026-12-04-core-integration.md) and IMPLEMENTATION_STATUS record current commands.

`npm run check` was executed on Node 22.13.0, 24.21.0 and 26.10.0: **90/90 tests**, no skipped/todo; AST, lint, strict types (including compile-time negative cases), build, Core independence and the read/write example pass. Core: 94 modules and 375 edges, without platforms or cycles. Network tests use real 127.0.0.1 sockets and require sandbox listen permission.

| Scope | Executable evidence |
|---|---|
| Minimal profile, policy validation, config/Env, dispatch and sanitization | protocol-config, protocol-review, runtime, runtime-resources, flow-limits |
| DB/transport interchangeability, boundary copies, named operations | adapters and runtime |
| Dependencies: zero/two DBs/non-DB, alias types, contract/provider/binding/caps | dependencies, tests/types/dependencies.ts |
| Denial before effects, scope expiration, concurrency isolation, partial/error cleanup | dependencies |
| Models vs DTOs, factory/codec, request/response/error, safe errors | communication |
| Client → router → A → B → A → client, independent config/runtime | communication-fixture used in communication, http-rpc, websocket |
| Global trace/deadline/hop, cyclic allowed connections and construction DAG | communication |
| HTTP: path/method/media, fatal UTF-8, bytes, pending, timeout, correlation, immutable limits | http-rpc — real listeners |
| WS: simultaneous requests in both directions, out-of-order, pending/late replies, disconnect/reconnect without replay | websocket — real channel |
| WS: wrong sender, malformed/binary/oversize/Origin, heartbeat/backpressure, work limit after disconnect | websocket |
| Schema and independent codec, exact UTF-8 bytes, structural and runtime rejections | conformance, specification/conformance/v1 |
| Barrel-only, class ownership, domain codes, API exports | barrels |
| Transitive/type-only platform imports, escape, cycles, ambient globals and package/tsconfig dependencies | core-independence |
| Every test in exactly one CI group | test-groups |

`tests/fixtures/core-exports.json` describes the intended API after additions; the initial 1a refactor preserved exports, and new public mechanisms were added explicitly. Privileged internals remain unexported.

## History and boundaries

Stages 0–1: 47 tests; structure refactor: 51; governance integration: 60; task 08: 67; models/communication: 71; HTTP: 75. The current 90 preserve historical scenarios with an explicit API 0.2 migration (context.database → deps). The [historical report](../docs/06-implementation.md) does not replace current results.

The [benchmark](../benchmarks/README.md) was run locally after the refactor. It is not a network or durable database load test or a CI gate. No comparable pre-refactor measurement exists.

## Deferred features and future criteria

| Future area | Criterion before claiming support |
|---|---|
| Security/Auth, TLS/peer identity, JWT/JCS/JWS | Versioned profile and cryptographic vectors: issuer/audience/alg/typ, tampering, expiry, replay, delegation |
| Cloudflare/D1/Gateway | Stage 2 after 08/09 stabilization; local runtime, the same handler direct/gateway, ACL and fail-closed |
| Client WSS/Egress | Sessions/epoch, reconnect on another node, user isolation, response to the correct session |
| Queues and persistence | At-least-once, durable idempotency/outbox, retry/DLQ, crash tests and reauthorization |
| Additional languages | Shared normative fixtures plus runtime-specific conformance tests |

Protected policies and unsupported capabilities remain rejected. Public JSON v1 retains JSON.parse without duplicate-key detection; a canonical profile requires separate version selection and tests. Timeout does not imply rollback. No exactly-once, durable WS, public listener, deployment, CMS or production auth.
