# Language-independent specification

Adamantum aims to define contracts allowing components to interoperate across runtimes, regions and infrastructure. TypeScript is the first reference implementation, not the definition of the standard. The current v1 subset is a prototype; a complete versioned interoperability specification and certified cross-language conformance do not yet exist.

## Contract sources and directory plan

[Network Definition](network/README.md) and [Security Architecture](security/README.md) now contain design drafts for the next increments. They distinguish local components, logical topology and physical deployment, with explicit projection and security gates. They do not claim implemented APIs or cryptographic vectors.

We do not copy existing descriptions. Until stable contracts are extracted, these documents are the design sources:

| Area | Existing source | Target conformance artifact |
|---|---|---|
| Message Protocol and addresses | [protocol](../core/protocol/README.md), [ADR-003](../docs/04-decisions.md) | Versioned contract and message schemas independent of TS types |
| Security | [security](../core/security/README.md) | Token profiles, canonicalization, signatures and cryptographic test vectors |
| Lifecycle | [messaging](../core/messaging/README.md) | State machine and error/ACK/retry semantics |
| Configuration | [config](../core/config/README.md) | Validated manifest and dependency rules |
| Capabilities | [transport](../core/transport/README.md), [persistence](../core/persistence/README.md) | Shared requirements and adapter conformance tests |
| Implementation conformance | [test matrix](../tests/acceptance.md) | Shared input, result and rejection fixtures for each runtime |

A [public JSON v1 schema](protocol/v1/README.md) and [conformance vectors](conformance/v1/README.md) have been created and are checked independently by Ajv and the Core codec. Cryptographic vectors have not yet been created. Stage 1 JSON validation is not a canonicalization or signature standard. Before further implementations, settle number/time representation, encoding, versioning, signature scope and error semantics, then capture them in TS-independent fixtures.

## Architectural direction

Planned runtimes: TypeScript, Java/Quarkus/GraalVM, Python and C#/.NET/Native AOT. Potential adapters include Kafka, RabbitMQ, NATS, Redis Streams and Cloudflare Queues; HTTP, gRPC, WebSocket, Cloudflare RPC and InProcess; PostgreSQL, MariaDB, MongoDB, Redis, D1 and SQLite. Platforms include Cloudflare, Kubernetes, Docker, Proxmox and on-premise infrastructure.

This is a development direction, not a claim of support for these technologies. This task does not implement additional languages or the complete adapter list. The minimal application still needs no broker, Auth, Redis, Gateway or cluster. Trusted configuration selects modules, adapters, authorization and data paths; client messages cannot weaken this policy. The public API retains idiomatic inheritance in each language, while transport and infrastructure contracts use composition.

API 0.2 update: infrastructure is supplied through named operation dependencies as the handler's third argument; context.database and dataAccess/database are removed. [Migration and scope](../core/dependencies/README.md). Envelope v1 is preserved.
