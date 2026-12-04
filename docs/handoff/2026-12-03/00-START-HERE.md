# Adamantum — project handoff to an agent

Date: 2026-12-03. Repository: https://github.com/ajambor91/adamantum

## Primary task

Continue the existing framework; do not rebuild it. Preserve its message-driven, edge-native architecture, abstract classes, interchangeable strategies, Auth/Security separation, optional Gateways and minimal profile. New ideas extend the architecture rather than replace it.

**Organize the repository and source code first, then establish benchmark baselines. Do not implement the whole backlog at once.**

## Reading order

1. This file and `01-RESUME-AND-REFACTOR.md` — mandatory first session.
2. `02-ARCHITECTURE-CONNECTIONS.md` — HTTP/WSS decision and architectural invariants.
3. `03-INTEROPERABILITY-SECURITY.md` — future connectors, identity and strategies.
4. `04-POLYGLOT-AGENT-KIT.md` — multilanguage specification and agent tooling.
5. `05-AGENTS-SYSTEM-MESH.md` — Agents System integration vision for a later stage.
6. `06-ROADMAP-BENCHMARKS.md` — priorities, tests, measurements and acceptance criteria.
7. `07-DECISIONS-AND-GUARDRAILS.md` — decision log and autonomy boundaries.

Also read existing `AGENTS.md`, `README.md`, `docs/01-architecture.md`, `docs/03-roadmap.md`, `docs/04-decisions.md`, `docs/06-implementation.md`, module specifications and governance documents available on your branch.

## Status and instruction hierarchy

- Stages 0–1 are already implemented in the repository. Other mechanisms are roadmap items, not working code.
- This material is a handoff, not an automatic replacement of existing files. Preserve it, for example in `docs/handoff/2026-12-03/`; add a link in `AGENTS.md` and update relevant ADRs and the roadmap on a separate branch.
- The owner's latest decision: retain Connection Manager, HTTP/WSS as adapters, optional Egress and no mandatory additional network Gateway.
- Specific new class names and directory layouts are provisional. Preserve the current API and naming where possible. If existing contracts conflict with a new idea, document the conflict and propose the smallest change.
- Do not expand the first PR with new features. All later stages describe a proposed sequence, not authorization for production deployment.

## First instruction to the agent

> Read this handoff and existing documentation. Check local Git and remote status, resume governance PR work and inspect current code. Refactor index.ts files according to 01-RESUME-AND-REFACTOR.md without behavior changes, with tests and a status update. Use the appropriate branch, commit and push according to repository rules, and prepare a PR without automatic merge. Do not begin HTTP, Cloudflare or new mechanisms before completing this task. Record the next step and work state so another agent can resume after the token limit is reached.
