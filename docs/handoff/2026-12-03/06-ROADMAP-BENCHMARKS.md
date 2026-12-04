# 06. Roadmap, benchmarks and Definition of Done

The order below extends the existing 0–6 roadmap rather than mechanically replacing it. Reconcile stage details with current code and record them in `ROADMAP.md`, `docs/03-roadmap.md` and `IMPLEMENTATION_STATUS.md`. Each stage is a separate small PR; do not start dependent stages without a stable foundation.

| Order | Scope | Gate |
|---|---|---|
| 0–1 | Existing TS/in-memory Core | Confirm current tests; do not rebuild |
| 1a | Source refactor and governance | Preserve public API and tests, PR review |
| 1b | Benchmark baseline and v1 specification stabilization | Reproducible report, conformance fixtures |
| 2a | HTTP inline and local Cloudflare Worker runtime | Same handler, no DO/Egress, local tests |
| 2b | Private RPC, binding map, D1 direct and Gateway | Same handler direct/proxy, negative tests |
| 3 | Auth, Security Core, test issuer, Redis fake/adapter | Token, ACL, replay/delegation, fail-closed |
| 3a | OIDC and first external policy adapter | Explicit trust domain and mapping |
| 4 | WSS owner/CM, registry, SDK, Egress | Isolation, correlation, reconnect, hibernation |
| 5 | Queue, MessageStore, durable job/status, idempotency, retry/DLQ | Crash tests and honest guarantees |
| 6 | Balancer, discovery, telemetry, manifest generator | Limits, shards, chaos/benchmark, rollback |
| 7 | REST/OpenAPI and one Dapr/Moleculer connector | Bidirectional integration with an existing application |
| 8 | Second runtime and conformance, later Java/C#/Python/PHP | Cross-language E2E and performance comparison |
| 9 | Agents System E2E and hybrid federation | Two nodes, controlled remediation and audit |

Agent Kit v0 (Markdown, API-consistent templates, schemas) may follow 1a independently of later stages, on a separate branch. Develop CLI and kit iteratively only when repeated use provides value. The order of 3a and 7–9 remains a proposal and may depend on the first demonstration. Do not build a control plane/marketplace/enterprise offering before proving Core's value.

## Runtime benchmark: baseline before new layers

Benchmarks are not unit tests or arbitrary marketing targets. They measure marginal overhead, costs, limitations and the value of modularity. Start after refactoring; do not publish results that were not obtained. If a pre-refactor baseline is possible without code changes, preserve it for comparison.

| ID | Variant |
|---|---|
| B0 | Direct invocation of the same domain logic with equivalent validation and copying when comparing framework overhead |
| B1 | In-memory Router/Service/Dispatcher, public inline |
| B2 | B1 + direct database adapter; fake and real database measured separately |
| B3 | B2 + gateway RPC; same operation, database and data |
| B4 | Protected request with Auth/Security, local verification; baseline with equivalent security |
| B5 | Async/queue, Egress, durability; measure end-to-end to the result, not just enqueue time |
| B6 | Distributed: different runtimes, cloud/edge/on-prem and connector; separate network tests |

B0–B2 can be measured now only within existing mechanisms. B3–B6 require implementation first. For B0, report raw calls separately from a feature-equivalent baseline; do not compare no security against full authorization as pure routing overhead.

### Metrics and method

- Throughput at different concurrency levels, p50/p95/p99 (p99.9 only with sufficient samples), error/timeout rate, queue lag, CPU time, RSS/heap and allocations, data size/serialization overhead, cold/warm startup.
- Different payloads within allowed limits; identical operation, environment, dataset and required guarantees. JIT warmup, separate cold starts, several repeats, median and spread. Record hardware, OS, runtime/SDK, commit, config, command, timestamp and background load. Do not mix local fake performance with real DB performance.
- Network: latency and failures, load shedding, backpressure, retry bounds, timeout after side effects, recovery and cost spikes. For durable mechanisms, inject faults before/after commit, before ACK and before sending.
- Raw measurements in CSV/JSON and Markdown with method, limitations and conclusions. Scripts in `benchmarks/` or the existing layout. CI runs smoke/functional checks; performance regression runs on a controlled runner. Do not block merges with a random threshold on a shared runner.
- Compare TS with Java JVM/native, C# JIT/AOT, Python and PHP only when profiles are truly equivalent. Cold start performance does not prove better throughput.

### Economics

Hypothesis: independent scaling and on-demand activation may reduce costs, especially with uneven component load. Additional RPC, queues, storage, egress, crypto, registries and monitoring may increase costs. Measure cost per million completed operations, not per million incoming requests. Include fixed costs, platform and broker fees, DO active time, DB/Redis, transfer, retries and operational work. Verify provider prices as of measurement time. Do not treat earlier Cloudflare estimates as current prices or benchmarks. Cost-aware placement requires data; respect SLA, affinity, data sovereignty and allowed regions.

## Value demonstrations

1. One handler implementation running in-memory and in Cloudflare HTTP, then WSS and D1 direct/proxy.
2. An application with existing REST/Dapr/Moleculer and a new Adamantum component; migrate an operation without changing its consumer.
3. The same service in two supported runtimes with cross-language tests.
4. Agents System: deterministic alert → task → PR → review/test → staging → approval → outcome measurement. No global scale required.

## Shared Definition of Done

- Build/lint/strict typecheck, unit/integration and stage-appropriate negative tests, working example, no platform imports in Core or implicit dependencies.
- API/manifest/spec/ADR/acceptance up to date; each new mechanism has an example and actual implementation or an explicitly marked placeholder. Do not weaken validation or tests.
- Security review, secret scan, no public internal endpoints, no deployment/publication without permission.
- Report commands actually executed, results, blockers, SHA, branch and exact next step. PR for review, without automatic merge.
