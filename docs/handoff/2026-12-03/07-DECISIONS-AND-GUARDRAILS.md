# 07. Decision summary, open ADRs and change boundaries

## Preserve existing decisions

- Message-driven framework, TypeScript as the first implementation, platform-independent Core. Abstract classes and public API inheritance, strategy composition, trusted dispatcher.
- Distinguish logical classes, library modules and deployment units. Modules may run in one process or independently; do not force microservice deployment on a small project.
- Ingress Router and Balancer are separate responsibilities; Egress is optional. Minimal profile without Auth/Security, DB gateway, DO, queue or separate Egress, with explicitly public operations only.
- Auth makes decisions, Security signs and holds keys, Core verifies locally. Optional Gateways isolate infrastructure; their RPC replies return directly. Exception: Auth → dedicated security Redis.
- Immutable config snapshot, typed Env, static logical binding mapping, per-request context. Do not trust client policy, identity, source/replyTo. Missing required functionality means denial or configuration error.
- Common protocol and capabilities, transport/persistence adapters, optional profiles. Do not promise exactly-once. A timeout does not imply absence of side effects.

## Latest directional extensions

- Connection Manager remains the client handling layer. HTTP/WS are adapters, HTTP inline needs no DO or stateful registry, WSS has an owner, Egress is optional. Do not add a mandatory Network Gateway. This is the handoff's most important decision.
- Framework interoperability: connectors and transformers instead of requiring existing applications to be replaced. Standards and small vertical flows first.
- Security interoperability: identity provider, authorization provider, key provider, trust mapping. An external system cannot weaken local policy.
- Polyglot: TS, Java/Quarkus/GraalVM, C#/.NET, Python, PHP (including SDKs for existing CMSs). One specification and shared tests.
- Agent-first: versioned Markdown, templates, installer/CLI, contracts and automatic checks; preparation for multiple agents.
- Agents System: an independent project; agent as client, component or operator, controlled development/operations collaboration, eventual federation. Not a current runtime requirement.
- Runtime, cost and agent ergonomics benchmarks provide evidence of value. Positioning: an interoperable modular framework for building and connecting heterogeneous systems, not a promise of superiority over existing products.

## Open ADRs (resolve before implementing the relevant feature)

1. Exact class names/adapter protocol, shared context and reply capability; HTTP route/status/error/cancellation mapping.
2. WSS ownership/session registry, epoch, hibernation, timeout, reconnect, backpressure, offline/retention policy.
3. Wire protocol: schema version, canonicalization, cross-language numbers, extensibility and test vectors.
4. Trust: service identities, message-bound proofs, revocation SLA, replay/dedupe, token exchange, delegation bounds and key rotation.
5. Durability, idempotency, ACK, transactional outbox, DLQ and transaction boundaries; partial failures.
6. Connector interfaces, capabilities, mapping and error model; external system version compatibility.
7. Additional runtime order, specification conformance and Agent Kit/CLI versioning.
8. Federation/placement, partitions, data locality, admission/enrollment, costs and agent autonomy policies.

File and future package names, implementation order for later adapters, broker selection, benchmark methodology, CLI UX and enterprise model are recommendations, not frozen contracts. Make reversible decisions, document significant changes and avoid premature abstractions. Do not assume new documents have already been integrated into the repository.

## Prohibitions and permissions

- Work in `ajambor91/adamantum` according to current AGENTS.md; do not modify other repositories. Do not merge PRs without permission, push directly to main/release or force push. No automatic deployments, publication, releases or paid resources.
- Preserve local user work and history. Do not use destructive commands or overwrite existing repository instructions without inspection.
- No real secrets, customer data or production data in fixtures/logs. Do not bypass auth, lint, tests or CI for convenience. Pseudocode is not a deployment.
- Do not independently expand agent autonomy. Production and security policy changes require operator control. Authorized environments only; experiments belong in a sandbox.

## Repository status sources

- Main tree: https://github.com/ajambor91/adamantum/tree/3e0eff6d97f37bb1b004251ab99f3516cf153dda
- Governance tree: https://github.com/ajambor91/adamantum/tree/96856cd1d462e1497466394fbdaf408171f51958
- Governance PR: https://github.com/ajambor91/adamantum/pull/1
- Existing report: https://github.com/ajambor91/adamantum/blob/main/docs/06-implementation.md

Remote read on 2026-12-03. The handoff contains no new implementation; no build/tests or GitHub changes were performed. The agent must verify local state and branch freshness. If the repository changes later, do not roll back work; update the checkpoint and apply the rules to current code.
