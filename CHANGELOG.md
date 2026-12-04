# Changelog

The project follows Semantic Versioning and uses `vX.Y.Z` tags. There are no approved or published releases yet.

## Unreleased

### Added

- Static NetworkDefinition/Topology/Registry, bounded manifest validators, immutable StaticComponentDiscovery and minimal per-instance metadata projection. Explicit routes select replicas; no secret/live binding or execution/authentication is inferred from topology. Existing API/wire preserved.

- Network/Security architecture design and ADR-013/014: three architecture levels, minimal local projections, static discovery and a separate secured-profile implementation plan. These are design artifacts; Cloudflare remains paused.

- Refactor 1a: named modules, barrel-only AST checks and public export comparison.
- Integration of PR #1 and #3 on a separate branch; four conflicts resolved without losing CI checks.
- Typed operation dependencies, token contracts, local/factory providers, scope/capabilities and cleanup.
- Immutable message models, separate DTOs, MessageFactory/JsonMessageCodec, scoped OperationClient and CommunicationManager.
- Domain constants, specialized exceptions and focused validators; AST checks for class ownership and error codes.
- Real Node HTTP and full duplex WebSocket adapters restricted to loopback, with limits and no replay/retry.
- Normative public JSON v1 schema, language-neutral fixtures and conformance tests.
- Local validation/codec and 1/5/10-hop benchmark, percentiles, CPU, memory and allocation sampling; no regression or production readiness claims.
- TypeScript reference implementation of stages 0–1: npm workspaces, strict build, validated JSON, immutable configuration, abstract classes, controlled dispatchers and replaceable in-memory adapters.
- Public read/write example with inline responses, positive and negative tests, and ADR-001–004.
- Initial `main` and `release` branches in `ajambor91/adamantum`, PR and Conventional Commit rules, status report and release approval process.
- CI workflow, Core independence checks and a language-independent specification direction.

### Fixed

- Cancel rejected HTTP streaming bodies and share/drain dependency scope cleanup completion. Added real-connection and concurrent cleanup regressions.

### Changed

- Write benchmark runs to exclusive timestamp/source-named files, preserving historical baseline artifacts.

- Translate project documentation, handoffs, diagram labels and explanatory text into English; preserve API identifiers and intentional Unicode test vectors.

### Breaking changes

- API 0.2.0: context.database and manifest dataAccess/database are replaced by typed dependencies and the handler's third argument. Tests were migrated without removing scenarios; wire v1 is unchanged.

The public API is a prototype; future contract changes require an entry in this section. Changes remain in PRs for review, without an approved release.
