# Implementation status

2026-12-04; branch `chore/integrate-core-review`. Previous meaningful commit: `e0150de` (English translation over the complete accepted Core chain). This report is the integration/stabilization checkpoint before publication, not its own commit SHA. Main/release and the paused Cloudflare branch are unchanged.

## Current increment

Reviewed PR #1–#8 and preserved #9 translation. Accepted heads are ancestors of this branch; Cloudflare #2 is excluded. No duplicate cherry-picks or protected-branch merges. Remote PRs were mergeable at inspected main 3e0eff6. [Review report](docs/reviews/2026-12-04-core-integration.md) documents findings, architecture/API/lifecycle/resource checks and limitations.

Fixed rejected HTTP streaming-body cancellation and shared/drained dependency cleanup completion. Two regressions exercise real connection closure and concurrent close with failing reverse-order cleanup. Public exports and wire v1 unchanged. Benchmark script now creates exclusive timestamp/source files; historical baseline JSON/CSV are untouched. A new 150-series run and a qualified comparison are preserved in the review report.

## Verification

Baseline: npm ci --offline --ignore-scripts --no-audit --no-fund and npm run check, 90/90. After fixes: npm run check on Node24.21.0, 92/92, zero skipped/todo; AST/lint/strict typecheck/build/Core/example pass. The same full check passed on Node22.13.0 (92/92). Core unchanged: 94 modules/375 edges, no platforms/cycles/runtime dependencies. Actual HTTP/WS loopback tests require sandbox listen permission. npm run benchmark wrote separate JSON/CSV; no production/network/security claims.

## Exact next step

Publish the verified integration review PR; then prepare a separate detailed Network Definition and Security Architecture design/ADR increment. The latest owner instruction puts these contracts and security before further Cloudflare development, superseding the earlier stage order. Do not start generic infrastructure or a multi-host demo before those gates. Review and merge remain owner-controlled; no automatic main/release merge, deployment, package publication or release.

The prior integration chain is #4 (#1+#3) → #5 dependencies → #6 communication → #7 HTTP → #8 WS → #9 English documentation. Preserve all history and existing CI. Original untracked doc2/ and docs/struktura remain untouched. Existing runtime remains public/local only: no signatures/JWT authorization/replay store/queues, no CMS. Local application code and provider cleanup are trusted; timeouts do not stop already running effects or guarantee rollback.
