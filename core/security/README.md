# Security Core

## Separation of responsibilities

AbstractAuth / GenericAuth / application implementation: user authentication, sessions, permissions and authorization decisions. No JWT signing keys of its own. May use security Redis directly.

AbstractSecurity / GenericSecurity / application implementation: JWT issuance, signatures, key management and rotation; controlled RPC only, not an arbitrary signing oracle. Does not decide user roles. Does not share private keys with other components.

CredentialVerifier, KeyProvider, PolicyEngine: local Core libraries. Every Gateway, Service and Router may verify JWTs without a remote call. Public keys come from trusted configuration or trusted JWKS (TTL cache, overlapping validity during rotation, no fetching from token-provided URLs).

## Credential types

| Type | Issuer | Purpose |
|---|---|---|
| User access JWT | Security at Auth's request | User identity and session |
| Authorization JWT | Security after Auth's decision | Authorization for a specific business request |
| Service credential | Security / trusted provisioning | Component identity and infrastructure permissions |
| Delegated capability | Security after authorized delegation | Access to a specific Gateway, operation and data scope |

Each type has a distinct validation profile (`typ`, `iss`, `aud`, `sub`, `iat`, `exp`, `jti`, `kid`, allowed algorithm). Do not accept a user JWT as a service credential. Authorization JWT binds operation, logical destination, session, messageId and envelope digest. Tokens are not encrypted by default; do not include secrets. Use a short TTL (provisionally 60 s for synchronous authorization tokens), rotation and clock skew controls. Queues require a separate validity policy, described below.

## Service identification

In the first prototype: a private dedicated named RPC entrypoint with a narrow interface, assigned only to a particular caller through trusted deployment. The entrypoint assigns identity from configuration, never from a client-provided source field. This is a deployment-controlled capability, not automatic sender discovery by Cloudflare. Alternative for shared entrypoints and other runtimes: an individual service credential issued and verified by Security Core; for a stronger model, proof-of-possession and request signing with the service's own key (separate from the JWT issuer key). Do not use one shared secret for all services.

Each receiver enforces component and operation allowlists independently of the Router. A trusted runtime adapter, rather than a public subclass method, is the entry boundary. Binding and JWT permissions are intersected with local policy, not combined as a union. A protected operation requires a credential even through direct RPC.

## Gateway access control

```text
receive RPC
  validate envelope / schema / deadline
  establish caller identity from trusted entrypoint or credential
  look up operation and allowed caller/resource scope
  if user context required:
      verify delegated JWT locally (issuer, audience, type, scope, hash, exp)
      check user/resource policy and bind subject to request
  check replay/idempotency where needed
  execute only registered operation using trusted adapter
  return result to original caller; audit decision
```

A Gateway need not call Auth or Security every time. Trusted service identity plus a local allowlist may suffice for system operations. For user-dependent operations, a token addressed to PostService is insufficient for D1Gateway. Proposed variants: a preauthorized scoped Gateway capability issued with the main decision; or on-demand exchange/delegation with Auth and Security checking the permitted scope. Do not let a service expand scope on its own. Prefer dedicated entrypoints plus narrow DB operations in the MVP; add a restricted capability when user context is required. Delegation protocol details remain an ADR pending approval.

## Revocation, queues and replay

Local signature validation does not detect revoked JWTs immediately. Auth checks sessions and revocation in Redis; receivers rely on short validity or optional online checks for sensitive operations. A credential that expires in a queue cannot be extended automatically: reject it or reauthorize from durable trusted job context. Do not store raw user tokens in a queue. Distinguish replay (security) from retry of a legitimate task (idempotency); retrying an authorized messageId must not repeat the business effect. Auth/Security/Redis failure for a protected operation means fail-closed. Public paths without those dependencies remain available.

## Other boundaries

TLS/WSS, Origin, rate limits, sizes, schemas and log redaction. Issuer keys belong only in Secrets/an appropriate key store; separate keys by environment. Key rotation and compromise require a procedure. Optional payload encryption comes later; a nonce must never repeat for the same key, including after hibernation. Do not design a custom cryptographic protocol.
