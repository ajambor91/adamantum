# 03. Interoperability, strategies and security

## Principle

Adamantum should enable gradual adoption without replacing existing systems. A Connector translates external framework semantics; a Transport Adapter carries the message. Keep these layers distinct. Bidirectional integration is a goal, not a first-version requirement. Do not reimplement competitors' private protocols.

| Pattern | Application |
|---|---|
| Strategy | Routing, balancer, transport, delivery, auth, retry and transformation selection |
| Adapter | Runtime, database, broker, protocol and provider interfaces |
| Message Translator / Transformer | Envelope, schema, payload, errors, identity mapping |
| Bridge | Separating abstraction from platform |
| Template Method | Controlled abstract class lifecycle |
| Chain of Responsibility | Optional pipeline stages selected by trusted configuration |
| Decorator / Proxy | Observability, cache, gateway, remote client |
| Registry / Factory | Explicit contracts, bindings, composition root |

Inheritance for structure, composition for behavior, configuration for deployment. Use an interface instead of an abstract class when there is no shared behavior. Do not create a class for every strategy combination. Do not add patterns without a concrete need.

## Connectors

Proposed contracts: `Connector`, `MessageTransformer`, `IdentityMapper`, `ErrorMapper`, `ConnectorCapabilities`, `ExternalServiceRegistry`. Map logical destination + operation + version to explicitly registered endpoints, methods and contracts. Core does not import connector libraries. A connector runs as a runtime adapter or separate isolated component when a particular language/SDK is required.

| Priority | Integration | Approach (confirm for the SDK version) |
|---|---|---|
| 1 | REST / OpenAPI | HTTP and explicit operation, schema and error mapping |
| 2 | Dapr | Public HTTP/gRPC APIs, service invocation; pub/sub and state later |
| 3 | Moleculer | Bridge based on official ServiceBroker, actions/events |
| 4 | gRPC | Protobuf and public service definitions |
| 5 | Orleans | Separate .NET bridge with the official grains client |
| 6 | Camel, Restate | Public endpoints/integration routes/ingress; identify durability semantics |
| 7 | Spring, NestJS, Symfony, Laravel | Standard HTTP/gRPC/brokers first; dedicated connectors only when useful |

The order is a recommendation. Do not implement all integrations at once. First demonstration: one existing REST service and one Adamantum service, calling both ways without rewriting existing domain code. Then Dapr or Moleculer.

Each connector must declare real capabilities (request/reply, send, event, ordering scope, ack, durable, retry semantics, max payload, deadline/cancellation). Fail fast when configuration requires guarantees unavailable in the external system. Do not claim exactly-once or universal rollback. Retry only safe/idempotent operations; map external errors to stable codes without leaking secrets. Bound timeouts, hops, fan-out and dedupe; enforce egress ACL and SSRF controls. A registry grants no permissions.

Transformations must be explicit, versioned and validated before/after; schema v1→v2→v3 migrations must not select ambiguous paths or lose required data. When signed content changes, verify the original, perform authorized mapping and issue a new restricted credential; retain provenance. A Transformer does not sign tokens.

## Security: three separate responsibilities

- **AuthService** authenticates and makes authorization decisions through replaceable providers; manages sessions and may use dedicated security Redis directly. Holds no JWT issuer private keys.
- **SecurityService** issues credentials based on verified, restricted decisions; stores keys or delegates signing to KMS/Vault. It is not a general oracle signing arbitrary claims.
- **Security Core** in every trusted component verifies identity/credentials locally where possible and enforces local policy. It does not rely solely on the router.

Credential types: user credential, service identity, short-lived message-bound authorization proof and restricted infrastructure delegation. Separate types and audiences. Validate issuer, alg, kid against trusted configuration, exp/nbf, audience, tenant, scope, operation, destination, ID/digest and deadline according to contract. Do not trust client claims. Pinned public key sources, rotation, revocation SLA and replay protection require ADRs; no custom cryptography. An external token is not automatically an internal token. User ID is at least `(issuer, subject)` within tenant context; account mapping is explicit and escalation prohibited.

## Identity and authorization adapters

- Identity verification / login: standard OIDC (Keycloak, Entra ID and other conforming providers), OAuth access-token verification/introspection according to contract; SAML and LDAP/AD later. An OIDC ID token does not replace an API access token. Do not store passwords or pass them through the mesh.
- Authorization: local RBAC/ABAC, OPA, OpenFGA, an existing system through a dedicated adapter. Auth chooses policy per operation and may combine decisions with an explicit deny-precedence rule; failure of a required service means fail-closed.
- Key provider: local test signer, later Vault/KMS. Federation/token exchange per RFC 8693 where supported; do not assume automatic exchange between arbitrary issuers.
- `IdentityTransformer` maps verified attributes; `PermissionMapper` narrows permissions. They are not issuers. Both sides of a bridge have trusted aud/issuer and delegation policy.

Conceptual example: `employee.read` uses Entra ID + OPA, `customer.update` Keycloak + OpenFGA, `posts.read` is explicitly public. Configuration comes from the operator, never client preferences. Do not introduce these adapters before working Security Core and a test issuer.

## Infrastructure Gateways

RedisGateway, D1Gateway, later R2, PostgreSQL, MongoDB, etc. In the full profile, they hold their own credentials/bindings, verify caller and operation, execute allowed parameterized operations and reply directly. D1 direct remains an option in trusted configuration. Do not execute arbitrary SQL or Redis commands from payload. Do not guarantee cross-database transactions; batch/transaction applies only within actual adapter support. Separate security Redis from application state (prefer separate instances or genuinely enforced ACLs).

## Tests

Connector contract: request/result/error mapping, wrong version, deadline, source spoofing, unsupported capabilities, unauthorized endpoint, retry side effects and dependency failure. Security: wrong issuer/audience/type/alg, expired, revoked according to policy, forged, cross-tenant, replay, payload changes after signing, direct RPC bypass, incorrect permission mapping and rotation. Document actual guarantees and missing cases.
