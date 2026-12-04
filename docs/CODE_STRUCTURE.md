# Code structure

`index.ts` contains static public API re-exports only. Internal imports point to named modules with the `.js` extension (ESM). Packages export only entrypoints declared in package.json; resolver, scope and handler registry access remain internal. Build output is not an editing source.

| Module | Responsibility |
|---|---|
| `core/protocol/messages` | Immutable AbstractMessage, RequestMessage, ResponseMessage, ErrorMessage models |
| `core/protocol/dto` | Separate serializable header/routing/payload/transit/envelope DTOs |
| `core/protocol/factories`, `codecs` | MessageFactory and AbstractMessageCodec/JsonMessageCodec; explicit model ↔ DTO transition |
| `core/protocol/validators` | JsonValidator, EnvelopeValidator and small leaf helpers; compatibility wrappers in validation.ts |
| `core/protocol/constants`, `exceptions` | Types/versions/fields/addressing/codes/safe messages/limits and specialized FrameworkError subclasses |
| `core/config/validators` | Separate component, graph, policy, module and limit validators; immutable ConfigProvider |
| `core/dependencies` | Token, declaration, Registry, Resolver, Scope, local/factory providers and lifecycle lease |
| `core/communication` | OperationContract, restricted OperationClient and local CommunicationManager |
| `core/messaging`, `service` | Controlled dispatchers/operation registry, AbstractService and RequestContext metadata |
| `core/persistence`, `transport`, `runtime`, `routing` | Abstract API and contracts; databaseToken enforces DB scope |
| `adapters/in-memory/src` | Replaceable transport/database implementations and composition root |
| `adapters/node-rpc/src` | HTTP receiver/transport, immutable config and loopback endpoint validation |
| `adapters/node-websocket/src` | Peer/server, pending registry, admission limiter, immutable config and loopback address |
| `examples/minimal/src` | Separate service/router, schemas, manifest and application composition root |
| `specification/protocol`, `conformance` | Language-neutral v1 profile, JSON Schema and conformance vectors |
| `benchmarks` | Reproducible measurement script and raw local results |

Every significant class, DTO, interface, type or enum has a named file. Small inseparable contracts may stay together. Responsibility directories are introduced with implementation. Do not create empty directories or classes that merely wrap functions. Inheritance serves the framework API; transport, configuration and persistence use composition. A token's Strategy scopes the supplied implementation; Factory creates messages and request-scoped dependencies. Add Builder/Transformer only when a need is demonstrated.

Shared semantic values belong to their domains: ProtocolFields/MessageType/ProtocolVersion/ErrorCode/AddressScheme/MessageLimitBounds/SafeErrorMessages in protocol, OperationPolicyValues in config, defaults in adapters. Prefer runtime `as const` objects and types derived from their values. Local nonrepeated literals do not require mechanical extraction.

FrameworkError and its subclasses hold internal diagnostics. Error codes select fixed safe wire messages; do not copy adapter or handler exception text. parseJson still rejects class instances. A handler receives only a closed scoped deps container, never a global registry/Env/bindings. A configuration snapshot does not mean freezing live connections; facades enforce scope and expiration.

## Automated enforcement

`npm run check:barrels` analyzes Core/adapters/examples/sdk source AST: indexes contain re-exports only, at most one class per module, filename matches class name, FrameworkError codes come from constants. Tests cover rejections and leaf helpers. The export fixture checks the intended public API and absence of privileged exports; update it deliberately when adding API.

ESLint rejects platform imports in Core; `npm run check:core` independently checks the import graph (including type-only imports), cycles, escapes into adapters, dynamic loading, ambient globals and package/tsconfig dependencies. Current result after the static network increment: 124 modules, 468 edges. `run-tests.mjs` requires complete, disjoint test group assignment. Governance from PR #1 and AST checks from PR #3 were preserved together in PR #4.

These checks neither prove semantic contract correctness nor sandbox hostile code running in the same process. Review checks justified abstractions, responsibilities, encapsulation and permission scope.

## Next architecture increments (design only)

[Network](../specification/network/README.md) and [Security](../specification/security/README.md) specify future responsibilities; no empty source directories or placeholder exports were added. Network metadata belongs to a focused Core network module when N1 implements validation/immutable topology/static discovery. Local inbound config and outbound routes remain separate in projection. Physical endpoints/keys/platform SDKs stay in trusted deployment adapters. Security parser/codec contracts and policy are distinct from reviewed JOSE/JCS implementations. Use named contracts/classes and domain constants as behavior is introduced; do not create the entire proposed hierarchy upfront. ADR-013/014 and the staged plan supersede earlier platform sequencing.

## Static network metadata implementation

core/network has named contracts and domain constants, separate component/logical/deployment validators, cross-reference TopologyValidator, immutable NetworkDefinition, local NetworkRegistry/Topology and scoped-data NetworkConfigProvider projection. discovery contains AbstractComponentDiscovery and its working StaticComponentDiscovery strategy. Validators remain internal exports. Each significant class/contract has its own file; leaf array/choice/uniqueness helpers remain functions. This is metadata functionality; it adds no privileged handler API, platform import, automatic socket/discovery admission or authentication.
