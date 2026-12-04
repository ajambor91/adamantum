# Adamantum Framework

**Status: API 0.2.0, 2026-12-04 — reference implementation prepared for review; no approved release.**

A modular framework for applications ranging from a single process to a distributed mesh. Applications extend base classes and declare operations and dependencies; the trusted runtime selects adapters and enforces policy. TypeScript is the first implementation, while network contracts are developed independently of the language.

The minimal public read/write flow, typed operation dependencies, message objects and scoped component clients work. The same A/B handlers run over InMemory, real local HTTP and bidirectional WebSocket. Network profiles are restricted to loopback. Auth/Security, durable queues, a CMS and deployments are not implemented. Further Cloudflare development remains paused.

## Run locally

Node.js ≥22.13 and npm:

```sh
npm ci
npm run check
npm run example
```

`check` covers structural AST checks, lint, strict typecheck, Core independence, build, all tests and the read/write example. HTTP/WS tests need local sockets and use no external services. Separate commands are available: `test:unit`, `test:integration`, `test:e2e`. The [acceptance matrix](tests/acceptance.md) describes the executed scenarios.

```sh
npm run benchmark
```

[Measurements](benchmarks/README.md) separate codec/validation from InMemory paths with 1/5/10 hops. Results are exploratory, without performance thresholds or production readiness claims.

## Packages and working API

| Package | Scope |
|---|---|
| `@adamantum/core` | Configuration, abstract component classes, controlled dispatchers, dependency resolver, v1 models/DTOs/factory/codec, transport and database contracts |
| `@adamantum/in-memory` | Replaceable transport, fake database with named operations, clock/identifiers and composition root |
| `@adamantum/node-rpc` | Real HTTP request/reply, static loopback endpoints and bounded UTF-8 |
| `@adamantum/node-websocket` | Real full duplex channel, bounded pending requests, heartbeat, backpressure and explicit reconnect without replay |
| `@adamantum/example-minimal` | [Read/write example](examples/minimal/src/index.ts), separate from the framework |
| `@adamantum/cloudflare`, `@adamantum/browser` | Reserved workspaces; Cloudflare work is preserved on a separate branch |

A service extends `AbstractService` and registers a handler through protected `defineOperation`, providing its version, schemas and dependency tokens. The handler receives `(input, context, deps)`; `context` contains metadata only. The manifest assigns approved bindings, contracts and scopes to aliases, and the composition root supplies providers. The dispatcher validates all layers and performs cleanup after errors as well. The [API 0.2 migration](core/dependencies/README.md) replaces `context.database` and `dataAccess/database` with `deps`.

A handler does not receive a global resolver, full Env, bindings or unrestricted messenger. `OperationClient` binds a specific operation to actual schemas. `MessageFactory` creates metadata and envelopes; `JsonMessageCodec` transforms models into plain DTOs and reconstructs only allowlisted classes. Classes are exported as `Request`, `Response`, `ErrorMessage`; existing `RequestMessage`/`ResponseMessage` types still represent DTOs.

The runtime invokes registered handlers through a dispatcher outside the subclass. A service instance itself is not an RPC endpoint. Trusted identity comes from the assigned receiver/binding, and the receiver checks policy independently. A client cannot select bindings, adapters or permissions through the envelope. The construction DAG is separate from allowed connections; nested calls preserve trace, narrow the deadline and consume a shared hop budget.

## Documentation and implementation boundaries

Static network metadata is now available: `npm run example:network` demonstrates immutable definitions, multiple instances, static discovery and minimal local projection. Runtime wiring/security remain explicit later gates.

Current next-stage design: [Network Definition](specification/network/README.md), [Security Architecture](specification/security/README.md) and [staged plan](docs/plans/2026-12-04-network-security.md). Network documentation distinguishes the implemented static metadata API from planned runtime/security integration. The latest owner instruction puts their stabilization before further Cloudflare development.

- [Current status, branches and next step](IMPLEMENTATION_STATUS.md), [roadmap](ROADMAP.md), [changelog](CHANGELOG.md).
- [Code structure](docs/CODE_STRUCTURE.md), [contribution rules](CONTRIBUTING.md), [AGENTS](AGENTS.md), [ADRs](docs/04-decisions.md).
- [Dependencies](core/dependencies/README.md), [protocol and models](core/protocol/README.md), [configuration](core/config/README.md).
- [HTTP](adapters/node-rpc/README.md), [WebSocket](adapters/node-websocket/README.md), [shared flow tests](tests/communication-fixture.mjs).
- [Normative JSON v1 profile](specification/protocol/v1/README.md) and [conformance vectors](specification/conformance/v1/README.md): schema, valid/invalid envelopes and exact sample UTF-8 bytes.
- [Handoff](docs/handoff/2026-12-03/00-START-HERE.md), [target architecture](docs/01-architecture.md), [multilanguage direction](specification/README.md).

Module documents also describe future features. YAML and example sketches are neither Wrangler configuration nor implementation. The [stages 0–1 report](docs/06-implementation.md) is historical; IMPLEMENTATION_STATUS describes the current state.

Loopback does not provide production authentication. Protected policies and unsupported capabilities are rejected at startup. Current v1 has no cryptography, canonicalization, duplicate JSON key detection, durable delivery or automatic retries. A timeout does not undo a completed side effect. We do not merge into `main`/`release`, deploy or publish packages without a separate instruction.
