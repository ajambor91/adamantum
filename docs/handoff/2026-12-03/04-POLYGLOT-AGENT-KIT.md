# 04. Multiple languages and Adamantum Agent Kit

## One specification, many implementations

TypeScript is the first reference, not the protocol definition. Keep existing workspaces; do not move the whole repository to a new layout now. `specification/` holds language-independent normative contracts; link existing documents instead of duplicating them. Specification changes require ADRs, versioning and conformance tests.

| Target runtime | Profile |
|---|---|
| TypeScript / Node / Cloudflare Workers | Reference, HTTP/WSS, edge and local runtime |
| Java / Quarkus / GraalVM | JVM and native after measurements, enterprise |
| C# / .NET / Native AOT | Enterprise, .NET bridge, test AOT limitations |
| Python / asyncio | AI and data processing, platform dependencies in adapters |
| PHP / CLI / PHP-FPM / FrankenPHP | Client SDK first, Symfony/Laravel/CMS integrations, then worker runtime |

Do not assume PHP-FPM handles persistent workers or sockets like PHP CLI/FrankenPHP. Isolate request state in long-lived processes. Each language may use idiomatic DI, decorators/attributes/annotations without changing contract semantics. Shared JSON v1 format; optional binary codec/MessagePack after conformance.

Normative specification: message types and versions, identifiers and addressing, Unicode and JSON numbers, limits, routing/correlation/errors, timeout/deadline/hops, configuration and capabilities, security claims/canonical bytes/digests/signatures, compatibility. Current v1 supports REQUEST/RESPONSE/ERROR and public inline; EVENT/ACK/CONTROL/CANCEL and durability are separate increments. Establish safe number representations across JS/PHP/Java and reject ambiguous input. RFC 8785 or another selected canonicalization standard requires test vectors; ordinary JSON stringify is not canonical signing.

Conformance suite: golden envelopes, valid/invalid fixtures, expected errors, limits, identical canonical digest/signature test keys, version mapping and cross-language request/response. Only an implementation passing the relevant tests may claim a capability profile. Do not claim full conformance for a client-only SDK.

Target transports: in-memory, HTTP/gRPC, private Cloudflare RPC, WSS, Kafka, RabbitMQ, NATS, Redis Streams, Cloudflare Queues, Unix socket. Platform RPC is not a universal wire protocol; a cross-provider bridge uses the shared format over an agreed transport. Each transport declares guarantees and limits; configuration validates them. TS E2E first, then a small example in a second language, others after stabilization.

## Agent-first: minimal context and enforced contracts

A developer or agent creates a component, not the entire system. The component accepts a verified message, performs its task, returns a result or controlled error, or sends to an explicitly declared receiver. It does not manage global transport, security and routing. Dependencies and side effects are explicit; the agent needs the contract, configuration and tests. This requires architectural discipline, not merely a prompt.

Target `agent-kit/` (first documentation version only after refactoring):

```text
agent-kit/
  AGENTS.md
  architecture.md
  coding-standards.md
  security-rules.md
  protocol.md
  recipes/create-service.md
  recipes/create-gateway.md
  recipes/create-adapter.md
  recipes/create-connector.md
  recipes/create-router.md
  templates/typescript/...
  validation/acceptance-tests.md
  validation/security-checklist.md
```

Usage patterns and manifest files should follow the actual API version. Each component may have its own AGENTS.md/README, schema, manifest and tests. Do not duplicate normative rules in every directory; link versioned documents. Local instructions cannot weaken global security rules. Markdown is information, not a trust boundary.

Example CLI (planned, not working commands):

```text
adamantum init [--existing-project]
adamantum agent install
adamantum generate service|gateway|adapter|connector|router
adamantum validate
adamantum test
adamantum benchmark
adamantum deploy   # later, only after deliberate approval
```

The installer copies versioned instruction files, templates and manifests; provides dry-run/diff; does not overwrite existing AGENTS.md without permission, install secrets or execute unverified remote scripts. Claude Code/Codex support: shared instruction core with thin tool-specific files when needed. Do not assume every agent automatically reads every file.

## Parallel work and validation

Contract-first: an architect agent prepares contracts, developers use independent branches/worktrees, a reviewer has separate permissions, and CI tests compatibility. One owner per contract change; PRs for public API changes; do not let agents modify the same worktree in parallel. Shared tasks, if any, have lease/TTL and idempotent statuses.

Automated gates: schema validation, manifest validator, module boundary linter, contract/negative security tests, Core independence test and CI. Keep the minimal example easy to run. Each new feature needs an example and a negative test. Do not promise agents cannot bypass a test; trusted CI, permissions and review must enforce policies independently of generated code.

Agent ergonomics benchmark: compare identical tasks in Adamantum, NestJS/Quarkus or a simple baseline, using the same model/version, token budget, similar instructions, several repeats and blind acceptance criteria. Measure time, cost, tokens, contract violations, task pass rate, fixes and diff scope. Do not claim Agent Kit saves tokens before measuring it.
