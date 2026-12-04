# 10. Owner direction — Network Definition and Security

Date: 2026-12-04. English record of the owner's next-stage instruction. Continue the existing framework; do not rebuild it. The owner accepts separation of business logic, dependencies, communication, protocol and transport. Start with accepted-change integration and Network Definition design, with detailed Network/Security plans and ADRs before their runtime implementation.

## Required architectural boundaries

Distinguish Component Architecture (local AbstractComponent/Service, CommunicationManager, resolver/scope, clients/contracts, factory, dispatcher and adapters), Logical Network Architecture (components/roles, logical addresses, instances, allowed connections, dependencies/routing, policies/trust domains, transport and delivery capabilities), and Physical Deployment Architecture (one/multiple processes, Docker/Kubernetes, Workers/DO, private servers and hybrid platforms). Physical placement changes should preserve business code. CommunicationManager is local to components, not a central microservice.

Review PR #1–#8 and their shared history; integrate accepted changes on a review branch, excluding paused Cloudflare. Check OO design, public API, encapsulation, protocol, dependency lifecycle, memory/resource retention, concurrency, timeout, backpressure, errors, cleanup and Core independence. Preserve historical benchmarks. Do not merge main/release automatically.

## Network Definition

Consider NetworkDefinition/Manifest/ConfigProvider/Topology/Registry, ComponentDefinition/Instance/Address/Role, TransportBinding, DeploymentBinding, ConnectionDefinition, TrustDomain, NetworkPolicy and TopologyValidator. Names may adapt to existing architecture. Separate logical component, physical instance, logical address, physical endpoint, transport, deployment platform and communication policy. One logical component may have many physical instances.

No mandatory central registry/router. Start with static configuration and StaticComponentDiscovery behind a justified AbstractComponentDiscovery strategy; allow later admission/discovery/federation without claiming implementation now. Project the network manifest into minimal local component configurations; components need not receive the whole environment. No secrets in public manifests.

## Security

Design and implement Security as a separate layer: component/user identities, authentication/authorization, message signing/verification, delegation, keys and transport security remain distinct. Consider provider abstractions for identity, authorization, keys, signing and verification, with immutable contexts/policies, ComponentIdentity, VerifiedIdentity, AuthorizationProof, TrustDomain and KeyRegistry.

Analyze JOSE/JWT/JWS/JCS against their RFCs; no custom cryptographic algorithms. Resolve duplicate/ambiguous JSON before signing. Preserve language independence and deliver deterministic canonical/verification vectors for future Java/Python/C#/PHP. Sign destination, operation, ID, payload and deadline; distinguish immutable signed data from transport metadata. Component signatures and SecurityService authorization proofs are separate.

Prevent spoofing, tampering, replay, unauthorized retargeting, privilege escalation, invalid delegation, expired-message acceptance, algorithm confusion and unauthorized key access. Policy comes from trusted configuration. No production-secure multi-host claim before the corresponding profile is complete. Public local modules remain optional; missing SecurityService never bypasses required authorization.

## Infrastructure and demonstration after stabilization

Connection Manager owns client protocols, connection context/sessions/lifecycle and reply delivery; distinguish stateless HTTP from stateful WS. Router roles separate Abstract/Generic/Ingress/Egress and routing strategies. Load balancers compose RoundRobin/Weighted strategies; later load/latency/availability/cost/hardware strategies require evidence. Gateway composes restricted infrastructure/external adapters and is optional. AuthService authenticates users and makes decisions; SecurityService handles controlled crypto/proof/key operations. Do not combine them automatically. Every infrastructure component uses existing local Core/dependency/communication mechanisms.

Support single-process applications, modular monoliths, microservices, multiple routers, event-driven/hybrid deployments and future AI-agent networks through replaceable classes/strategies/adapters. Configuration selects topology and implementations without bypassing safeguards. Defaults should work without requiring distributed infrastructure.

Demonstration target: Client, Connection Manager, Ingress, Service A/B/C and Gateway. A calls B and C through explicit scoped dependencies. Reuse one business implementation across one-process, HTTP, WS and mixed local compositions; E2E tests verify equal behavior. Separate containers/hosts wait for the security profile. Agents System business logic remains outside Adamantum; future node/agent registration, capabilities, tasks/status/results, delegation, monitoring and container orchestration use universal mechanisms, not project-specific code.

## Work rules and current sequence

Use named files for significant classes/models/DTOs/interfaces/contracts, responsibility directories, domain constants, specialized errors, encapsulation and justified inheritance/composition/Strategy/Adapter/Factory/Builder/Transformer/Template Method. No artificial function-wrapper classes or procedural index.ts modules. Retain AST and Core boundary checks. Documentation remains English.

Each increment has a branch, implementation or explicitly marked design artifact, appropriate tests/checks, full verification, updated AGENTS/status/roadmap/changelog/CODE_STRUCTURE/ADRs, commit/push and PR with dependencies/limits. Preserve and compare benchmarks under equivalent conditions. No automatic merge/deployment/publication/release. Cloudflare stays paused until network/security contracts stabilize. Distinguish design, implementation, local/integration tests and production readiness; interfaces, documentation and mocks do not prove working features.

Current actionable breakdown: [plan](../../plans/2026-12-04-network-security.md), [Network design](../../../specification/network/README.md), [Security design](../../../specification/security/README.md), [integration review](../../reviews/2026-12-04-core-integration.md). The latest owner instruction supersedes conflicting older roadmap order.
