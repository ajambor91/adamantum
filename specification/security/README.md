# Security Architecture — design draft

Status: proposed secured profile and implementation gates, 2026-12-04. **No security provider, signer, issuer, replay store or production multi-host profile is implemented here.** Current public JSON v1 and its rejection of protected policies are unchanged. See ADR-014 in [the decision log](../../docs/04-decisions.md) and the [plan](../../docs/plans/2026-12-04-network-security.md).

## Trust model and responsibilities

Treat network bytes, source/replyTo fields, tokens, discovery results and external identities as untrusted until validated. Trusted composition selects policy, profile, peer bindings and key sources. Application code/providers in the same process are not sandboxed. Separate component identity, user identity, authentication, authorization, message integrity, delegation, key management and channel protection.

| Mechanism | Responsibility / boundary |
|---|---|
| AbstractIdentityProvider | Verify external/user or peer evidence according to a configured profile; return VerifiedIdentity, never trust arbitrary claims. |
| AbstractAuthorizationProvider | Evaluate a verified principal/actor, operation/resource and trusted policy. AuthService composes decisions; it owns no issuer signing keys. |
| AbstractKeyProvider / KeyRegistry | Adapter-controlled private signing capability / immutable trusted public key metadata, purpose, algorithm, owner, validity and revocation. No caller-selected key URLs. |
| AbstractMessageSigner / AbstractSignatureVerifier | Component message integrity using reviewed JOSE/cryptographic adapters. Component private keys are distinct from authorization issuer keys. |
| AbstractSecurityProvider | Compose required verification stages into a controlled runtime pipeline; no single mandatory remote service. Do not create a facade class before it has real behavior. |
| ComponentIdentity / VerifiedIdentity | Configured component/domain/instance identity / evidence-bound verified identity with purpose and expiry; user principal remains a separate issuer/subject/tenant identity. |
| SecurityContext / SecurityPolicy | Immutable per-invocation verified evidence / trusted required mechanisms and scopes. Not a mutable singleton or envelope-supplied policy. |
| AuthorizationProof | Narrow issuer-signed operation authorization, distinct from a component's own message signature. |
| SecurityService | Controlled proof issuance and issuer key operations after a verified Auth decision; never an arbitrary signing oracle. |
| ReplayStore | Atomic bounded replay admission with explicit consistency scope. It grants no authorization. |

Network TrustDomain definitions are shared references, not a duplicate security-owned membership list. Registry/configuration identifies trusted issuers, peer/key ownership and allowed delegation. A role, JWT signature or TLS connection alone is not operation authorization.

## Explicit wire migration

Keep public JSON v1 unchanged. Introduce a separately versioned secured JSON envelope (proposed header.version = 2) only with normative schemas and vectors. A trusted binding selects allowed codec/security profiles before parsing. Protected operations reject public v1 even when a sender asks for fallback. Unknown/mismatched profiles fail closed; mixed profiles require an explicit authorized bridge.

Before signing, bound raw bytes and nesting, reject malformed UTF-8, duplicate object names (including escaped equivalents and nested objects), invalid Unicode/surrogates, unsafe keys, nonfinite/out-of-range profile numbers and trailing/ambiguous input. A reviver after JSON.parse cannot recover duplicate names. Select a reviewed tokenizer/parser that preserves key occurrences, or implement a separately tested bounded JSON parser; do not invent cryptographic primitives. Plain-object ingress still undergoes prototype/accessor/cycle validation. The v1 fixtures remain unchanged and continue to test their documented legacy behavior.

Use [RFC 8785 JCS](https://www.rfc-editor.org/rfc/rfc8785) for canonical bytes after strict parsing. JCS requires unique property names and constrained JSON data; do not normalize Unicode strings or present sorted JSON.stringify as JCS. Large exact integers/money use schema-defined strings. Choose and pin a reviewed implementation only after official vectors and independent verification pass.

## Component integrity and issuer authorization

Proposed protected projection is exactly `{header, routing, payload}` including every validated field. It covers protocol version/kind, messageId, createdAt/deadline, source, logical destination, operation/version, replyTo when allowed, payload/schema/contentType and response correlation. `security` and `transit` are excluded; only trusted hops may update transit. Unsigned hops cannot establish security or extend the signed deadline. Local execution budgets and authenticated hop/causation rules must prevent a nested caller from resetting a bounded call chain. The proposed v2 signed header call-chain record binds root ID/deadline, parent digest, depth and limit. Root authority is restricted to configured ingress/system initiators; nested proof issuance must verify the parent, increment depth, narrow expiry and enforce allowed edges. A component cannot reset the chain by declaring a fresh root. Exact field names and negative vectors are a required S2/S3 schema gate.

Canonical UTF-8 projection bytes are signed by the component using [RFC 7515 detached JWS](https://www.rfc-editor.org/rfc/rfc7515#appendix-F), with standard base64url-encoded payload signing input. The first candidate is ES256, pinned to P-256 and exact protected `alg`, `kid`, `typ: adamantum-message-v2+jws`; final activation depends on library/runtime/vector compatibility. No `none`, symmetric/asymmetric substitution, unapproved algorithms, unrecognized critical headers or token-directed key retrieval. Key purpose/algorithm/source ownership are checked from trusted configuration. Use reviewed JOSE/Web Crypto in adapters; Core holds platform-neutral policy/contracts only. This profile choice and strict type rules follow [JWT BCP RFC 8725](https://www.rfc-editor.org/rfc/rfc8725).

A separate authorization JWT has distinct issuer keys and exact `typ: adamantum-authorization-v2+jwt`. Proposed required claims: trusted iss, aud for the receiver, sub, iat/nbf/exp, jti and a versioned Adamantum claims object with component actor, operation/version, scope, policy version and `base64url(SHA-256(canonical projection bytes))`. Define exact normative names in S2 before activation. Subject and actor are not interchangeable. The issuer verifies the Auth decision, requesting component, requested destination/scope/deadline and key purpose before issuance. Receivers verify both component signature and required proof, then intersect them with local policy. A component cannot authorize itself by signing its own claims.

Do not hash signatures or authorization proofs into their own digest. Sign responses independently with expected receiver/sender, correlation and original request deadline checks. Changing destination, operation, payload, ID, deadline or replyTo invalidates integrity; authorized transformation requires verification plus new provenance-bound signing and authorization.

## Delegation, replay and lifecycle

Initial secured activation permits no implicit delegation. A nested call creates a new ID and narrowly authorized proof for its own destination; it cannot reuse a parent proof with a different digest/audience. Later explicit delegation uses separate actor/subject evidence, depth/scope/expiry bounds and issuer reauthorization. [RFC 8693](https://www.rfc-editor.org/rfc/rfc8693) informs the actor/subject distinction but does not itself define Adamantum's trust model or grant federation compatibility. Reject unsupported delegation profiles rather than ignore their fields.

Before effects, an atomic ReplayStore reserves `(trustDomain, verifiedCaller, messageId)` with the projection digest and bounded retention through expiry plus configured skew/retry windows. Conflicting digests and unauthorized reuse are rejected. Live reservations cannot be silently evicted to admit more traffic; capacity/outage follows fail-closed policy. Store only necessary identifiers/digests, not bearer tokens. A local in-memory implementation can protect one process only. Multi-instance/multi-host claims require a shared atomic implementation or proven ownership/partition scheme; message signing alone does not prevent replay.

Replay admission is separate from durable idempotency/outbox and business transactions. A timeout may follow a completed write. Cancellation is best-effort; retries require explicit idempotency policy. Do not claim exactly-once. Key rotation pins purposes/algorithms with overlapping validity, bounded cache TTL, revocation SLA and outage behavior; clocks and skew are injected/tested, never extended from untrusted timestamps.

TLS/mTLS or an equivalently reviewed authenticated channel protects transport separately from stored/forwarded messages. Peer identity must match admitted component/instance/domain and message signer before protected dispatch. No public or multi-host transport is called production secure until S4 verifies channel identity, shared replay bounds, rotation and denial cases. Local public operation profiles remain an explicit option; absence of SecurityService never bypasses a protected requirement.

## Deterministic interoperability vectors — delivery gate, not existing artifacts

S1/S2 must publish language-neutral inputs, exact canonical bytes/hex, digests, public test keys, stored component JWS/proof JWT and expected verification results for Java, Python, C# and PHP. Fixed timestamps/IDs/keys and expected outcomes make the suite deterministic. An ECDSA signer need not emit byte-identical signatures on every run; stored verification vectors and canonical bytes remain fixed. Private fixture keys must be conspicuously test-only, never deployment credentials, with documented provenance and scanning policy.

Include escaped/nested duplicate keys, invalid UTF-8/Unicode/numbers, field-order equivalence, every protected-field mutation, permitted transit changes without privilege/hop bypass, wrong key/purpose/issuer/audience/type/algorithm, expiry/skew, actor/subject substitution, scope escalation, forbidden delegation, replay races, capacity/outage and independent response tampering. Test two receivers sharing a replay store. At least one independent verifier must reproduce the published bytes and results before claiming cross-language conformance. Interfaces, this document and mocks are not security implementation.
