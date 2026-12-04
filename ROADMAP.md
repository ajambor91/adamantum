# Roadmap

Current owner priority (2026-12-04): [integration review](docs/reviews/2026-12-04-core-integration.md) and [Network/Security plan](docs/plans/2026-12-04-network-security.md). R0 consolidates the accepted Core history excluding Cloudflare; D0 defines three architecture levels and security gates. N1 static definition/discovery and pure local metadata projection are implemented and tested; next: N2 runtime projection integration → S1 strict secured JSON → S2 integrity/vectors → S3 authorization/replay → S4 authenticated peer profile. Generic infrastructure and the A/B/C multi-topology demo follow these gates. These are planned capabilities, not implemented runtime APIs.

Status as of 2026-12-04: stages 0–1 work locally. Governance/source refactor integration, task 08 and three task 09 increments are prepared for review, without merging into main/release.

| Increment | Result ready for review |
|---|---|
| Integration of #1 and #3 — PR #4 | Preserved history, four conflicts resolved; CI, test groups, AST and documentation |
| 08 — PR #5 | Generic operation dependencies, scoped providers, API 0.2 and migration |
| 09 Core — PR #6 | Models/DTOs/factory/codec, restricted clients and global call budget |
| 09 HTTP — PR #7 | Real local request/reply, the same handlers and contracts |
| 09 WS — PR #8 | Full duplex, pending/cleanup/heartbeat/backpressure/reconnect without replay; schema/fixtures and measurement baseline |

Review order: #4 → #5 → #6 → #7 → #8. Current branch, commit, tests and PR: [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). Dependent PRs explicitly include previous increments until integration; they are not merged automatically.

Further Cloudflare/D1 development is paused until dependencies and communication stabilize; its working branch is preserved. The new Network/Security gates now precede resumed platform work; historical stages 2–6 remain context. Internal WS does not implement client sessions, Egress or DO. This task includes no CMS, additional languages or deployments.

Detailed plan: [docs/03-roadmap.md](docs/03-roadmap.md), [handoff](docs/handoff/2026-12-03/00-START-HERE.md), [specification](specification/README.md). The [benchmark](benchmarks/README.md) is the first local baseline after refactoring; no comparable pre-change measurement exists.
