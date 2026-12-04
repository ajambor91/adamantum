# Instructions for agents implementing Adamantum

## Handoff and current priority

Read the [2026-12-04 owner handoff](docs/handoff/2026-12-04/10-NETWORK-AND-SECURITY.md), the [Network/Security plan](docs/plans/2026-12-04-network-security.md), ADR-013/014 and IMPLEMENTATION_STATUS.md. The previous 2026-12-03 handoffs remain historical context. The accepted Core chain is consolidated on a review branch, with paused Cloudflare excluded. Distinguish Component Architecture, Logical Network Architecture and Physical Deployment Architecture. Static Network Definition/discovery and pure minimal metadata projection are implemented in core/network. Next integrate projected configuration with runtime at N2, then the explicit Security gates; generic infrastructure and the A/B/C multi-topology demo follow stabilization. No mandatory central registry/router or global CommunicationManager.

The owner's latest instruction supersedes the earlier Cloudflare-before-Security ordering. Preserve existing Cloudflare work and keep further implementation paused until network/security contracts stabilize. Work in separate testable branches/PRs with explicit dependencies, Conventional Commits and progress pushes. No automatic main/release merge, force push, deployment, package publication or release. Read the status before starting; do not rebuild the framework or replay overlapping PR histories.

## Goal and constraints

Implement the framework, not a CMS. TypeScript is the first reference implementation; the target specification is language independent. A CMS will be a future reference application. Read README, IMPLEMENTATION_STATUS.md, docs and module specifications before making changes. Documents also describe future features; do not present pseudocode as working implementation. Do not deploy anything to the cloud or create paid resources without a separate instruction. Git authorization applies only to https://github.com/ajambor91/adamantum; do not change other repositories.

## Mandatory rules

- Keep Core independent of Cloudflare, Node, Redis SDKs and any particular database; platform types and libraries belong only in adapters/integrations. Convenience classes may be exported from integration packages.
- Use inheritance for the framework's public API; use composition for transport, configuration, cryptography, persistence and runtime. No multiple inheritance or cyclic dependencies.
- A trusted runtime adapter invokes the controlled dispatcher. Do not expose unprotected subclass business methods through RPC; TypeScript provides no runtime `final` guarantee.
- Every component has a typed, validated Env and immutable Config; do not store request context or user permissions in a singleton.
- Modules are optional. A minimal application works without Auth, SecurityService, Redis, a queue, DO, Gateway or separate Egress when public operations and transport are deliberately configured. A module required by an operation must cause a configuration error or denial when missing, never a silent bypass.
- Auth, adapter and DB path decisions belong to trusted operation configuration, not the client. A message only identifies the operation; it may contain preferences that do not weaken policy.
- In the full profile, only Auth has direct access to security Redis; RedisGateway has its own restricted access to application namespaces, and D1Gateway mediates database access. In the direct profile, the service itself may hold a D1 binding. Auth does not issue JWTs or hold issuer signing keys.
- Do not implement cryptographic primitives. Use a reviewed JOSE library / Web Crypto in an adapter. Always verify token type, algorithm, issuer, audience, exp, scope and message binding.
- Bindings are not created dynamically from messages. Map logical IDs to previously declared bindings. Do not execute arbitrary SQL or Redis commands received from a client.
- Queues are at-least-once; persistent mutations require idempotency, bounded retries and a DLQ. Do not claim exactly-once. Do not promise delivery to a closed WebSocket.
- Do not log tokens, secrets or full payloads by default. Enable strict TS, runtime validation, negative tests and a lockfile.

## Sequence

Follow the stages in docs/03-roadmap.md. Start with contracts, in-memory transport, configuration and a minimal flow test. The current Network/Security plan takes priority over the historical platform stage order. Make small, testable changes. Do not generate dozens of Workers before one flow works.

If a requirement is ambiguous, record the decision and rationale in docs/04-decisions.md. Choose fail-closed for security blockers. Keep framework code separate from examples. At the end of each stage, report tests run, limitations and the next step. Do not claim to have run tests you did not run.

## Git, review and releases

- Start each new task on a branch from current `main`: `feature/*`, `fix/*`, `refactor/*`, `docs/*`, `experiment/*` or `chore/*`.
- The owner authorizes automatic branch creation, commits, pushes and Pull Requests to `main`. Commit logical units using Conventional Commits; also push progress during larger tasks.
- `main` contains integrated code that passes tests; `release` contains only approved stable releases. After initialization, do not push directly to these branches, merge PRs automatically, force push or rewrite history destructively.
- Preserve user changes and existing history. On conflicts or missing permissions, preserve local work and describe the specific obstacle.
- Before publication, inspect files and the history being published for secrets and run the required checks. Do not print discovered secret values.
- A PR describes the result, architectural decisions, tests, limitations and next step. Do not weaken CI or validation to obtain a green result.
- Follow SemVer and update CHANGELOG.md. Change `release` and `vX.Y.Z` tags only after separate release approval from the owner. The initial implementation is not production ready.
- After every session, update IMPLEMENTATION_STATUS.md with the branch, last meaningful commit, working features, tests actually run, issues and exact next step. Do not try to include a commit's own SHA inside that commit; reference the previous meaningful commit and explain the report's role.
- Do not start deployment or package publication automatically. Follow the updated Network/Security gates in ADR-013/014 before resuming platform work.

## Multilanguage direction

Develop protocol, security, configuration and capability contracts in `specification/`, linking to existing specifications instead of copying them. Preserve the possibility of future Java/Quarkus/GraalVM, Python, C#/.NET/Native AOT runtimes, broker/database adapters and hybrid deployments. Do not implement additional languages or all adapters now. The minimal application must still work in one process without distributed infrastructure.

## Mandatory standards effective 2026-12-04

- Implement significant mechanisms as encapsulated classes; use abstractions and Strategy/Adapter/Factory/Builder/Transformer only when justified. Simple leaf helpers may remain functions. Do not grow aggregate validation.ts files; extract responsible validators.
- Put every significant class/contract/DTO/enum in a named file; small inseparable contracts may be grouped. Add responsibility directories with their code, without empty structures. Index files only re-export; internal imports are direct.
- Represent shared codes/types/policies/versions/limits as domain runtime constants using as const and derived types. Do not mechanically extract every literal or create a global collection of constants.
- Specialized exceptions extend FrameworkError. Separate internal diagnostics from safe wire messages; do not log exceptions containing secrets.
- Separate message domain models from plain DTOs; factory/codec owns the envelope. Do not weaken parseJson for class instances.
- Handlers receive only restricted deps, never a global registry/resolver, Env or bindings. Dependencies and scoped clients are not serialized into the envelope.
- Integrate PR #1 and #3 only on a review branch; no automatic main/release merge. Implement 08 and 09 in separate dependent increments; Cloudflare is paused.
- Write project documentation, comments and explanatory text in English. Preserve protocol identifiers and intentional Unicode test data.

## Network and Security standards

Separate logical component/address, admitted physical instance, endpoint, transport, deployment platform and communication policy. Static/dynamic discovery never grants permissions. Project minimal local configuration without secrets or global registries in handlers. Preserve construction DAG checks and bounded communication cycles. Do not silently change current public API/wire semantics to fit topology metadata.

Strict duplicate-aware JSON must precede signing. Separate component signing keys from SecurityService issuer keys, user principal from component actor, message integrity from authorization and channel authentication. Use reviewed JOSE/JCS/crypto adapters and language-neutral vectors; do not claim cryptography from interfaces or mocks. Protected requirements fail closed; loopback public profiles are explicit. Preserve historical benchmark artifacts; new runs use exclusive timestamp/source files. Agents System business logic remains outside this repository.
