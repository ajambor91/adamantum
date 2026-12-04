# Network and Security implementation plan

Date: 2026-12-04. Status: design published as PR #11 after integrated Core review #10; N1 static metadata and the pure local projection boundary are now implemented on a separate branch. Runtime projection consumption remains N2. The owner's latest instruction supersedes the older Cloudflare-before-Security sequence. Documents are English; main/release merges, deployment, publication and releases remain separately controlled. No work in Agents System or other repositories.

## Scope and gates

Start with integration/stabilization and Network Definition design. Do not implement the entire future infrastructure catalog in one PR. [Network design](../../specification/network/README.md) defines the three architecture levels; [Security design](../../specification/security/README.md) defines trust and wire migration. Existing public/local functionality remains supported. All names below are proposed until their increment implements and tests them.

| Increment / branch | Deliverable | Acceptance gate and exclusions |
|---|---|---|
| R0 / chore/integrate-core-review | Accepted #1/#3–#8 history plus #9, audit and two cleanup fixes; historical benchmark preserved | 92/92 local tests, real HTTP stream closure and concurrent cleanup regressions, AST/Core checks, separate benchmark JSON/CSV; no #2 Cloudflare code |
| D0 / docs/network-security-design | ADR-013/014, detailed contracts and staged plan | Traceable separation of component/logical/physical architecture, projection/privacy rules, security threat/vector plan and explicit implementation status; no fake runtime classes |
| N1 / feature/static-network-definition | Bounded NetworkManifest + separate deployment input validation; immutable NetworkDefinition/Topology/Registry; StaticComponentDiscovery | Uniqueness/references/DAG versus cyclic edges, multiple instances per logical address, immutable snapshots, unknown/ambiguous targets, capability/profile denials. Static discovery does not grant authorization. No sockets or dynamic enrollment. |
| N2 / feature/component-network-projection | Minimal per-instance inbound config, outbound routes/contracts and trusted adapter descriptors; compatibility bridge to existing runtime | Unrelated policies/resources absent, no secrets/live providers, zero-inbound component, config/version agreement, existing example/API preserved, receiver enforcement. Do not fabricate remote dependency declarations for the legacy global ConfigProvider. |
| S1 / feature/strict-secured-json | New explicit secured codec profile, strict raw JSON parsing and reviewed JCS adapter | Duplicate/escaped/nested keys, limits, UTF-8/Unicode, numeric rules and official canonicalization vectors before any signing. Public v1 remains unchanged. No own crypto primitives. |
| S2 / feature/component-message-integrity | Key provider/registry, reviewed JOSE signer/verifier, versioned schema and fixed public vectors | Signed header/routing/payload, independent response verification, tampering/alg/type/key/purpose/source tests; independent verifier. Component signing keys are not issuer keys. No production transport claim. |
| S3 / feature/operation-authorization | Identity/Auth decisions, separate controlled SecurityService proof issuance, policy/context and atomic ReplayStore adapters | Receiver intersection of verified caller/proof/local scope; issuer/aud/hash/actor/subject/expiry, race/capacity/outage tests. Local replay scope explicit; no implicit delegation. Provider absence fails closed. |
| S4 / feature/authenticated-peer-profile | Authenticated TLS peer/channel adapter and admitted instance binding, shared replay protection and rotation | Two-instance/multi-host negative tests, peer/signer mismatch, replay on another receiver, revocation/skew/outage/cleanup/backpressure. Only after this consider container/host deployment. No deployment in ordinary tests. |
| I1 / feature/generic-infrastructure | Minimal useful Connection Manager, routing/balancing strategies and Gateway using local Core | Stateless HTTP lifetime distinct from WS owner/session lifecycle. Controlled dispatcher, scoped clients, exact reply owner. Introduce classes only with working behavior, not empty APIs. |
| E1 / feature/topology-demonstrator | One Client → CM → Ingress → A → B/C → Gateway application in process, HTTP, WS and mixed topology | One business implementation; A uses two scoped clients, Gateway validates named access. E2E behavior/correlation/error/trace equality, forbidden scopes, cleanup and concurrent isolation across all four local compositions. Containers/hosts wait for S4. |

N1/N2 establish the model before S1–S4 activation. I1 requires stable Network/Security contracts and the relevant enforcement mechanisms. Optional public local operation policies remain deliberate, but cannot weaken a required secured policy. Cloudflare stays paused until network/security contracts and tests stabilize; a later Cloudflare PR must adapt the preserved #2 work, not reset or discard it.

## Infrastructure responsibilities after the gates

Connection Manager owns client protocol adapters, trusted connection context, sessions, lifecycle and response delivery; it is separate from internal peer transport. HTTP inline needs no persistent session registry; WS needs an owner and bounded session/epoch rules. Egress is optional and cannot deliver to arbitrary URLs.

AbstractRouter/GenericRouter with Ingress/Egress compose an AbstractRoutingStrategy operating on logical addresses and allowed routes. Existing AbstractRouter remains an extension point. AbstractLoadBalancer/GenericLoadBalancer compose balancing strategies; RoundRobin and positive bounded Weighted strategies get deterministic selection tests over admitted instances. Missing/unavailable targets do not broaden policy or automatically replay effects. Adaptive latency/load/cost/hardware policies remain later extensions based on actual telemetry.

AbstractGateway/GenericGateway compose an AbstractGatewayAdapter for registered infrastructure/external operations; Gateway is optional. AuthService authenticates users and evaluates authorization; SecurityService controls issuer keys/proof issuance. They are not automatically combined. Each infrastructure component uses existing local Core, CommunicationManager, DependencyResolver and dispatcher rather than a second communication stack.

## Test and evidence discipline

For each increment: create a branch from current main, explicitly include prerequisite review history when unmerged, implement the bounded scope, add meaningful positive/negative tests, run lockfile install and full `npm run check`, update docs/status/changelog, scan files/history, commit/push and open a PR describing dependencies/limits. Keep AST, export fixtures, test grouping, strict types and Core boundary checks. No automatic protected-branch merge or force push.

Use actual local listeners for network claims. Inject clock/IDs for deterministic vectors; test failures before effects. New unsupported policies must reject configuration. Store plain DTOs separately from immutable behavior-bearing models; no Env, scoped dependency or connection handle in an envelope. Keep semantic constants in their domain and exceptions sanitized. Do not add a class solely to wrap a leaf function.

Preserve every benchmark result. New timestamp/source files use exclusive creation. Compare equivalent cases/runtime/hardware/config/guarantees and record variance; do not infer security or network performance from InMemory. Repeat the relevant baseline after N2/S2/S3, separately measuring parser/codec/crypto, routing and actual transport latency. Do not remove checks to improve measurements or gate shared CI on noisy thresholds.

## Completion definition for the present request's starting increment

R0 and D0 prepare a coherent reviewable baseline and actionable Network/Security design. They do not claim a working NetworkDefinition runtime, secured codec, cryptographic vectors, generic CM/Gateway/balancer or the A/B/C demonstrator. The exact next implementation is N1; its first test constructs two admitted instances for one logical component, rejects ambiguous/undeclared references and verifies immutable discovery snapshots. Later stages remain explicit backlog, not completed features.
