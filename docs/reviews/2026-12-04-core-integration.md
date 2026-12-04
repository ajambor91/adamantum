# Core integration review — 2026-12-04

Status: review branch `chore/integrate-core-review`; no protected-branch merge. Baseline is `e0150de` (English documentation on top of the completed Core chain). This review covers the implemented public/local profile, not production authentication or the paused Cloudflare implementation.

## History and PR inventory

| PR | Head | Review disposition |
|---|---|---|
| #1 governance | 96856cd | Included through #4; CI, complete/disjoint test grouping and Core boundary checks retained |
| #2 Cloudflare | d843971 | Paused and excluded; no Cloudflare implementation commit is an ancestor of this review branch |
| #3 source structure | 35e70c7 | Included through #4 with its history and barrel-only checks |
| #4 integration | 6c8ac21 | Both parent histories retained; four previously resolved conflicts remain resolved |
| #5 dependencies | b66861f | Included once; metadata-only RequestContext, typed scoped aliases and fail-closed providers |
| #6 communication | f87ab0e | Included once; models/DTOs, fixed clients and global trace/deadline/hop budget |
| #7 HTTP | 37e25ab | Included; real loopback transport and response checks |
| #8 WS | 6a52a48 | Included; duplex peers, admission/pending/backpressure/cleanup and conformance fixtures |
| #9 English text | e0150de | Included to preserve the owner's latest documentation changes |

Remote PR #1–#9 were open and mergeable against main `3e0eff6` when inspected. This is a snapshot, not permission to merge. Local ancestry checks prove inclusion of each accepted head and exclusion of the paused Cloudflare head. A fast-forward integration of the existing chain avoids replaying overlapping commits. No force push, main/release changes, deployment or package publication.

## Findings and fixes

1. **HTTP rejected streaming response leak.** HttpRpcTransport rejected an HTTP status/media type before consuming or cancelling the body. A peer could keep that response stream open after the pending counter and timer were cleared. The adapter now cancels the body before rejecting. A real streaming server test checks both an error status and invalid media type, observes connection closure, and checks pending cleanup.
2. **Concurrent dependency scope close.** A second close returned before the first cleanup completed, and the cleanup array retained disposer closures after use. Close now shares one completion promise, drains the array and performs all disposers once in reverse acquisition order. A barrier-based regression test proves concurrent callers await the same cleanup, subsequent leases still close after one fails, and repeated close does not run cleanup again. Internal cleanup details remain sanitized by the dispatcher.
3. **Benchmark overwrite hazard.** The previous script wrote to fixed historical filenames. New runs use timestamp/source-named files with exclusive creation. Original JSON/CSV are byte-for-byte unchanged. No boundary validation was removed for performance.

## Review evidence and limits

| Area | Inspection and executed evidence |
|---|---|
| OO architecture/API | Named mechanisms, inherited AbstractComponent/Service/Transport and composed runtime/providers. AST and export fixtures remain active. No public API or wire contract change in this increment. Internal related options may share their owning module; no mass mechanical refactor. |
| Encapsulation | Private handler registry, captured dispatcher endpoints, fixed clients and hidden resolver/scope exports. Client fields cannot select bindings/policy/caller. In-process application code remains trusted; readonly/freeze is not a sandbox. |
| Protocol | Independent JSON Schema/codec fixtures, strict envelope fields, bounded JSON and response correlation/address/operation/version checks. Legacy public v1 still loses duplicate keys; no signing is enabled on that parser. |
| Dependency lifecycle | Acquisition follows policy/input checks; per-request scope, denied commands before effects, concurrent context isolation, partial/error cleanup and expired facade tests. New close regression covers completion and reverse order after failure. |
| HTTP | Real listeners, method/path/media/UTF-8/body limits, timeout/pending cap, immutable limits, wrong response rejection and new rejected-stream cleanup. |
| WS | Simultaneous bidirectional requests, out-of-order replies, bounded pending/incoming/write buffer, heartbeat, timeout/disconnect/reconnect without replay. Server-wide permits remain held until work finishes, including after disconnect. |
| Errors/security | FrameworkError hierarchy and fixed safe wire messages; malicious handler/adapter diagnostics do not reach clients or default logs. Protected policies still reject configuration. Loopback is not authenticated peer identity. |
| Resource limits | Tests establish bounded counters/registries and observable cleanup paths, not absence of all leaks under arbitrary applications. Running handlers/providers are not forcibly cancelled; hanging application cleanup can delay completion. There is no rollback or graceful job recovery guarantee. |
| Core independence | ES2022 without Node/DOM or runtime packages; transitive/type-only import, cycle, ambient-global and compiler/package boundary checks. 94 modules/375 edges remain unchanged. |

Baseline: lockfile installation and `npm run check` passed 90/90. After fixes: 92/92 with zero skipped/todo; lint, strict types, build, AST, Core checks and example pass. Commands and exact runtime/CI results are recorded in IMPLEMENTATION_STATUS. No Cloudflare, JWT, distributed-host or production load tests were represented as executed.

## Benchmark comparison

Historical [JSON](../../benchmarks/results/local-baseline.json) and [CSV](../../benchmarks/results/local-baseline.csv) are preserved. The new [JSON](../../benchmarks/results/run-20261204T004025413Z-ee67d942eec3.json) / [CSV](../../benchmarks/results/run-20261204T004025413Z-ee67d942eec3.csv) use the same script cases, Node v24.21.0, hardware, payloads, concurrency, warmup/repeat/sample settings and allocation sampling. Both runs contain 150 measured series. The new source fingerprint and dirty parent are recorded in the artifact.

1024-byte text, concurrency 1; median p50 across three repeats (ms):

| Case | Historical | Integration review |
|---|---:|---:|
| json-validate-copy | 0.0063 | 0.0059 |
| codec-encode | 0.0512 | 0.0482 |
| codec-decode | 0.0546 | 0.0509 |
| in-memory-1-hops | 0.1835 | 0.1702 |
| in-memory-5-hops | 0.8652 | 0.8018 |
| in-memory-10-hops | 1.7042 | 1.5983 |

These are observations on a shared host, not evidence that the fixes improved performance or established a statistically significant regression bound. JIT/GC, load and run order differ; measurements do not include HTTP rejection cleanup or real DB/security latency. See the [method and limitations](../../benchmarks/README.md).

## Next increment

Prepare the Network Definition and Security Architecture plan/ADRs as a separate dependent change. No central registry/router is mandated. Static manifests and local projections come before dynamic discovery; strict secured JSON parsing comes before signing. Cloudflare stays paused. The new owner instruction changes the earlier stage-2-before-Security sequence; record that explicitly without rewriting historical ADRs.
