# Implementation status

2026-12-04; branch `docs/network-security-design`, dependent on [integration PR #10](https://github.com/ajambor91/adamantum/pull/10). Previous meaningful commit: `607ed376512687eb78201e8bcce7e90525277f31` (integrated Core review and cleanup fixes). This separate design report does not include its own SHA. Main/release remain 3e0eff6; Cloudflare #2 remains d843971 and paused.

## Completed starting increments: R0 and D0

R0 reviewed PR #1–#8 and preserved #9 translation. Accepted heads are ancestors of chore/integrate-core-review; Cloudflare implementation is excluded. No duplicate cherry-picks or protected-branch merge. Remote PR #1–#9 were mergeable at inspected main. [Review report](docs/reviews/2026-12-04-core-integration.md) covers architecture/API/encapsulation/protocol/lifecycle/concurrency/timeouts/backpressure/errors/resource cleanup/Core independence and explicit limits.

R0 fixes rejected HTTP streaming-body cancellation and shared/drained dependency cleanup completion. Regression tests exercise actual connection closure and concurrent close with failing reverse-order cleanup. Public exports and wire v1 unchanged. Benchmark script creates exclusive timestamp/source files; historical baseline JSON/CSV are byte-for-byte unchanged. New 150-series JSON/CSV and a qualified comparison are preserved in the review report.

D0 provides [Network Definition design](specification/network/README.md), [Security Architecture design](specification/security/README.md), ADR-013/014 and a [detailed staged plan](docs/plans/2026-12-04-network-security.md). The [English owner handoff](docs/handoff/2026-12-04/10-NETWORK-AND-SECURITY.md) records the new priority. AGENTS, roadmap, changelog, README, specification index and CODE_STRUCTURE reflect it.

Design separates component/logical/physical architecture; no mandatory central registry/router/CommunicationManager. It defines static discovery, one-to-many component instances, minimal per-instance projection and an explicit compatibility boundary for current global ConfigProvider/OperationRegistry. Security separates component integrity, issuer authorization, user/actor identity, replay admission, delegation, key purposes and authenticated channels; strict JSON/JCS precedes signing. Existing v1 is unchanged.

## Actual verification

- Locked install: npm ci --offline --ignore-scripts --no-audit --no-fund. Baseline npm run check: 90/90.
- R0: npm run check on Node24.21.0 and Node22.13.0: **92/92**, zero skipped/todo; AST/lint/strict typecheck/build/Core/example pass. D0 repeats the full check on Node24: 92/92. Full verification also passed on Node26.10.0 (92/92).
- Core remains 94 modules/375 edges, without platforms, cycles or runtime dependencies. Real HTTP/WS loopback tests require sandbox listen permission; no external services or deployment.
- npm run benchmark wrote separate 150-series JSON/CSV. Historical artifacts unchanged; no statistical improvement or production/network/security claim.
- Documentation links/fences/English audit passed; D0 changes documentation only. Runtime equals the tested R0 tree. No cryptographic or new network-runtime tests are claimed.
- Files/history scanned before R0 publication; GitHub tree matched local index. New design files are checked before their publication as well.
- Remote CI for #10 has no run yet at the last API check; workflow is active. Previous #9 CI passed both versions. Do not equate mergeable/clean with a new successful CI run. Final PR metadata records any later observed result.

## Exact next step

Review R0/D0 and implement N1 on a separate feature/static-network-definition branch with explicit prerequisites. First acceptance: two admitted physical instances behind one logical address, copied/frozen static discovery snapshot, duplicate/unknown/ambiguous reference denials and construction DAG versus bounded communication cycles. No sockets or dynamic enrollment in N1. N2 then implements local projection with preserved API/receiver policy; S1–S4 implement secured parsing, integrity/vectors, authorization/replay and channel authentication before generic infrastructure or multi-host claims.

The owner's new instruction supersedes the older Cloudflare-before-Security order. No NetworkDefinition runtime, secured parser/signature/proof/replay implementation, cryptographic interoperability vectors, generic CM/Gateway/balancer or A/B/C demonstrator is completed by D0. These are explicit next increments, not working features inferred from documents/interfaces/mocks. Existing runtime remains public/local only; running application effects/cleanup are cooperative and timeouts do not guarantee rollback.

No automatic main/release merge, force push, deployment, package publication, release, CMS or Agents System business logic. Original untracked doc2/ and docs/struktura remain untouched. Local push credentials are unavailable; authorized publication uses the GitHub connector, then fetch plus verified tree synchronization. Administrative branch protections are not configured through this tool.

Resume note: recovered the design-only files from owner backup d6dfe39 without rewriting that branch or adding its duplicate source materials to this PR. Original doc2/ and docs/struktura are preserved.
