# 09. Adamantum: object-oriented communication and protocol

Status: proposed implementation handoff, 2026-12-03. Polish conversation decisions are consolidated here. This document extends 01–08, especially 02 (connections), 03 (security), 07 (guardrails), and 08 (dependency resolver). It does not assert that the future wire/security profile already exists. Keep existing accepted ADRs unless an explicitly documented migration supersedes them.

## 1. Resume and scope

- Inspect local status, remote branches, PRs and IMPLEMENTATION_STATUS.md; preserve existing changes. The last inspected remote implementation used RouterDispatcher → MessageDispatcher → InMemoryTransport → ServiceDispatcher, with only public/direct/inline operations. A real network transport and first-class service-to-service client were not yet present.
- Finish the source-file refactor, then the operation-dependencies refactor (08). Do not combine mechanical file moves with protocol changes. Work in small PRs from an integrated baseline; if prerequisites are unmerged, document the dependency instead of silently branching from stale main or merging yourself.
- Next: `feature/component-communication` (object-oriented messaging, scoped clients, local E2E), then `feature/internal-rpc-transport` (real Node-to-Node HTTP RPC), then `feature/internal-websocket-transport` (real bidirectional WS). These are proposed branch names. A working RPC or WS is the first network milestone; aim to complete both in separate tested increments. Cloudflare native RPC and DO integration follow. Do not start Kafka/RabbitMQ/security/federation in the same PR.
- Existing Git rules apply: Conventional Commits, push verified logical units, PRs, no direct main/release changes, no automatic merge/deploy/publish, no paid resources, no credentials in code or logs. Maintain IMPLEMENTATION_STATUS.md, ROADMAP, CHANGELOG, ADRs and tests, with actual test results only.

## 2. Architectural invariants

Inheritance for structure; composition for behavior; configuration for deployment. Meaningful classes have one responsibility, private state, explicit contracts and separate PascalCase files. `index.ts` is a barrel only. Pure leaf functions may remain functions; do not make a class per helper, or hide procedural global state in static utility classes. Do not expose mutable registries. Avoid circular imports. Preserve public ergonomics and strict TS.

- Every runnable component (Service, Auth, Security, Router, Gateway, Agent and later others) can receive and/or originate messages through a trusted runtime adapter if its policy permits. No requirement to instantiate a network listener or socket for every object. Multiple logical components can share a deployment/listener, while retaining isolated identities and permissions.
- `AbstractComponent` does not directly import Node, DOM, WebSocket libraries, broker SDKs, Cloudflare bindings or JOSE implementations. Keep core independent of concrete runtime and existing zero-runtime-dependency policy unless an ADR explicitly changes it.
- CommunicationManager is a local runtime object (or scoped facade), NOT a mandatory central server. It composes MessageFactory, Dispatcher, Receiver, codec, resolver and transport registry. Inject constrained clients into operation dependencies; do not expose an unrestricted messenger to business handlers or allow an arbitrary transport/binding selection by callers.
- Client-facing Connection Manager remains a separate logical responsibility: HTTP request lifetime, WebSocket connection ownership, session registry and response delivery. Internal WebSocket peer management is a transport adapter responsibility. Egress stays optional. No architectural rewrite or obligatory new gateway.
- The network graph may contain cycles; construction dependencies may not. Separate initialization DAG from allowed communication edges. Avoid recursive synchronous cycles, enforce a bounded call chain/deadline and document deadlock risks. Do not establish N² sockets; use configured peers, shared listeners, brokers or routing bridges as appropriate.

## 3. Suggested modules and contracts

```
core/
  communication/
    AbstractCommunicationManager.ts
    CommunicationManager.ts
    AbstractMessenger.ts
    ComponentMessenger.ts
    OperationClient.ts
    OperationContract.ts
    MessageReceiver.ts
    PendingRequestRegistry.ts
    TransportRegistry.ts
  protocol/
    messages/AbstractMessage.ts, RequestMessage.ts, ResponseMessage.ts, ErrorMessage.ts
    contracts/  # wire DTOs and shared fields
    factories/MessageFactory.ts
    validation/EnvelopeValidator.ts, RequestValidator.ts, ResponseValidator.ts
    codecs/AbstractMessageCodec.ts, JsonMessageCodec.ts
    addressing/LogicalAddress.ts, AddressValidator.ts
  transport/
    AbstractTransport.ts
    RequestTransport.ts, SendTransport.ts, ReceiveTransport.ts
    TransportCapabilities.ts, DispatchEndpoint.ts
adapters/
  in-memory/
  node-rpc/       # real HTTP request/reply transport
  node-websocket/ # real full duplex peer channel
  cloudflare/     # later native RPC bindings, DO transport
specification/
  protocol/       # normative wire schema, examples, compatibility policy
  conformance/    # language-neutral fixtures and negative vectors
```

Names and exact grouping are proposals; reuse existing MessageDispatcher, OperationRegistry, ServiceDispatcher and RequestContext where appropriate rather than invent duplicates. A `ServiceDispatcher` can be generalized/composed into a trusted component receiver when the need is demonstrated. Keep endpoint exposure restricted to controlled dispatch; no dynamic method reflection from incoming operation names. The receiver re-checks binding/target, caller authorization and schema independently of sender.

Use abstract base classes for shared behavior and interfaces for capabilities, not a hierarchy requiring every transport to implement fake request/send/receive. Example signatures, to adapt to existing API:

```ts
abstract class AbstractTransport {
  abstract readonly capabilities: TransportCapabilities;
  abstract hasBinding(binding: string): boolean;
}
interface RequestTransport {
  request(binding: string, message: WireRequest): Promise<WireResponse>;
}
interface SendTransport {
  send(binding: string, message: WireMessage): Promise<SendReceipt>;
}
interface ReceiveTransport {
  // registration occurs only in trusted composition root
  registerReceiver(receiver: TrustedReceiver): Promise<void>;
}
```

Define semantics of SendReceipt: local acceptance vs broker acknowledgement, never business success or durable delivery unless explicit capabilities justify it. Separate connection lifecycle (start/close) from per-call operations. A transport may provide multiple capabilities, with validation at startup. Keep request/reply, one-way send, publish/subscribe, durability, ordering scope, acknowledgements and cancellation explicit; unsupported policies fail at configuration/dispatch, never silently emulate stronger guarantees.

A scoped `OperationClient` knows the allowed destination/operation/version and input/output schemas. Handler code calls e.g. `deps.auth.request(AuthOperations.VerifySession, {sessionId})`; generic output type comes from an actual operation contract, not an unchecked caller-provided type assertion. The runtime generates all protocol metadata. Direct and routed calls use the same contract. Internal component identity comes from a trusted binding or authenticated channel, never a self-asserted JSON source. Separate caller component identity from original user principal and delegation context; do not confuse a trusted peer with authorization for every operation.

Nested call: new unique message ID; inherit trace and bounded deadline from parent; preserve causation where supported by wire profile; enforce outbound policy and receiver's inbound policy; validate response sender/receiver, operation/version, correlation ID, expiry and expected peer. Do not reset a global hop/call budget on a nested call. Keep per-request state separate, pending requests bounded, clean on timeout/disconnect, and never retry side effects automatically. An expired request may have already changed state.

## 4. Message object vs wire representation

Keep business/runtime objects object-oriented and immutable. `AbstractMessage`/concrete Request, Response, Error own their logical invariants; factory/codec construct validated objects. DTOs are plain JSON data; no JS class instance, function, prototype, or live binding crosses wire. Explicit `toWire()`/codec methods produce validated DTOs and `decode()` reconstructs appropriate message objects using an allowlisted type registry, not reflection on arbitrary names. The current parseJson rejects class instances by design; do not weaken that safeguard to accommodate message classes. Keep domain schema validators separate from envelope validators. Do not treat readonly TS or Object.freeze alone as a sandbox.

The first network stage preserves the implemented v1 subset (`REQUEST`, `RESPONSE`, `ERROR`; header/routing/payload/transit), including its strict unknown-field rejection and existing defaults. Extract a normative schema and fixtures from actual code. The following secured profile is a proposal, not a drop-in compatible message for current v1. Adding security, causation, new address kinds, new message kinds or changed expiry rules requires an explicitly selected/versioned profile or protocol version, schemas, compatibility tests and an ADR. Never silently accept unknown fields or downgrade security.

Target logical envelope:

- header: protocol version, kind, messageId, createdAt, expiresAt, correlationId for response; optional causationId in a future profile.
- routing: logical source, destination, operation, operationVersion, trusted replyTo where applicable. A physical transport hop or binding is not part of this destination. Validate logical address syntax separately from permission and route resolution. A registry of allowed address schemes may replace hardcoded schemes in a future profile.
- payload: schemaVersion, contentType, data (JSON first). Domain validation selected by trusted contract.
- security (future): message signature, authorization proof and optional separate user/service identity credentials. No self-assigned privileges. Never put secrets in payload examples.
- transit: traceId, attempt, hopCount; mutable only by trusted processing hops. A global signed deadline and local enforcement remain authoritative. Untrusted transit values cannot grant access or extend a deadline. Use authenticated hop metadata, bounded routing and replay protections; unsigned hop counts alone do not prevent malicious resets.

Inline responses return to caller; async responses can target registered reply contexts via optional Egress. Never deliver to arbitrary URLs from message fields. Response is separately authenticated/authorized according to its profile, not implicitly trusted by correlation alone. HTTP response status and business ERROR envelope semantics must be documented separately. Future EVENT/ACK/CONTROL/CANCEL are separate typed contracts; do not implement stubs that advertise support.

## 5. JSON first, bytes second

JSON UTF-8 is the mandatory first codec. SOAP-inspired envelope is useful but do not implement SOAP/XML. Every wire message eventually becomes bytes; not necessary to invent proprietary byte offsets. HTTP has framing; WS has message boundaries; Kafka/RabbitMQ deliver records/messages. For future raw stream transports only, specify explicit bounded length framing (e.g. 4-byte unsigned big-endian length and payload) in its own adapter/protocol profile. Do not duplicate network framing or use delimiter splitting that can corrupt content. Avoid raw binary attachments in initial JSON profile; later use authorized references with content hash/size/expiry or a defined binary codec.

Use UTF-8 byte limit before decode, depth and resource limits during/after decoding, reject malformed UTF-8, duplicate JSON object keys (before ordinary JSON.parse loses them), nonfinite numbers and invalid Unicode for canonical profile. Define interoperable numeric rules (safe integers for IDs/time counters; large integers and exact money/decimal as schema-defined strings; finite binary64 for floating point). Do not claim ordinary JSON.stringify is canonical. Ensure no user-controlled prototype/accessor execution in ordinary DTO traversal; hostile code/proxies within process are outside that guarantee.

Existing defaults 64 KiB, depth 32, hop 16, lifetime 60s are MVP values, not universal guarantees. Transport-specific caps may be narrower; reject oversized frame/body before allocation as far as runtime allows. Keep configurable limits bounded. Long AI jobs use accepted task + result/event later, not unbounded requests. Define bounded clock skew explicitly for distributed profiles; inject clock for tests. Keep current validation unchanged until migration.

Future binary codec: evaluate deterministic CBOR (RFC 8949) or Protobuf/MessagePack using benchmarks. If signing binary bytes directly, define a distinct interoperable profile (e.g. COSE per RFC 9052 for CBOR); never assume raw bytes of two encodings yield identical signatures. For cross-codec translation preserve the same signed canonical logical projection only where exact data equivalence and profile rules are proven; otherwise verify, authorize transform and sign a new message with provenance. Do not implement binary mode now.

## 6. Signature design (ADR/spec now; implementation in Security stage)

Do NOT invent cryptography. Separate channel TLS/mTLS, message integrity/authenticity and operation authorization. TLS protects individual links, not a message after storage/forwarding. A signature is not encryption or authorization. Existing Auth decides; Security issues authorization JWTs and holds issuer private keys. Services verify via trusted public key material. No unapproved signing oracle and no private issuer keys in every component.

Candidate secured JSON profile:

1. Define protected projection **exactly** as a JSON object with `header`, `routing`, `payload` (including all their fields; no `security` or `transit`). Header version/kind and signed destination, operation, versions, message ID, expiry are included. Define domain/profile binding via authenticated JWS protected `typ` (e.g. `adamantum-message+jws`) and strict verifier. Do not use this profile until normative vectors/ADR are complete.
2. Canonicalize projection according to RFC 8785 JCS; encode UTF-8. Use a reviewed implementation and language-neutral conformance vectors. JCS sorting, numbers, invalid Unicode and duplicate-key rejection require interoperability tests. No ad hoc recursive sort + JSON.stringify presented as JCS.
3. Sign canonical bytes using RFC 7515 detached JWS (standard base64url-encoded payload signing input; detached compact form `protected..signature`). Protected header pins `alg`, `kid`, `typ`. Receiver reconstructs the canonical bytes and uses JOSE verification. Choose one supported asymmetric algorithm profile initially (ES256 is a reasonable candidate; validate available runtimes and library support before ADR). Reject `none`, unexpected alg/typ, unknown/revoked key, untrusted key URLs; never trust key selection directly from the message. Use tested cryptographic libraries, including signature encoding rules.
4. Independent authorization JWT issued by SecurityService contains a message digest (`base64url(SHA-256(canonical projection bytes))`), audience, issuer, subject, authorized operation/scope, expiry, unique proof ID and explicit delegation/actor context where needed. Define exact claim names, typ and validation rules before implementation; verify against the message projection and independently enforced policy. No circular digest of the signature/proof itself. Bind asserted principals to verified proof and expected signer/caller; prevent substitution of unrelated credentials. A valid signature alone cannot grant access.
5. Signer model is an open ADR: either SecurityService signs only an authorized canonical message on behalf of a verified requester (cost/hotspot), or scoped component message-signing keys separate from issuer keys. Do not silently give every component JWT issuer authority. When using on-behalf signing, validate source/subject against issuer's attestation and trusted channel; in component-key model bind key to source in trusted registry. Signed responses require equivalent sender and correlation binding. External inbound source is assigned before internal signing; never rewrite signed routing afterwards without a new authorized message/proof.
6. Replays require idempotency/replay registry with appropriate retention and trusted scope; do not claim cryptographic signature prevents replay. Transit is excluded to permit routing but mutable only under hop trust; use link authentication, local bounded deadlines and authorization per receiver. Integrity of hop history may later use distinct authenticated hop records; not part of MVP.
7. Optional encryption is a later ADR (standard JWE/AEAD, metadata confidentiality/threat model). Do not add a homegrown encryption or signing scheme. Keep keys out of logs/tests except ephemeral fixtures. `security` unsupported in present public profile; protected operations reject configuration until verification and enforcement really exist.

## 7. Implement one real network path now

First real adapter: HTTP RPC (Node integration package, not platform imports in Core). Explicit endpoint such as `POST /adamantum/dispatch`, bounded UTF-8 JSON, stable mapping to trusted receiver. No arbitrary service method exposure or client-provided URLs. Use local loopback-only integration demo until service authentication implemented. Make trust assumptions explicit: loopback alone is not production identity and arbitrary peers are not trusted. For any multi-host usage require TLS plus authenticated peer identity/authorization, or a separately documented trusted private binding with actual identity guarantees. No public unsecured listener. Receiver identity is established by configured trusted binding/channel, not by accepting `routing.source` or a caller header.

Next real adapter: Node WebSocket (reviewed library), configured peer registry, two-way messages, unique ID correlation with bounded pending registry, concurrent requests, independent incoming request dispatch, response validation, close/error cleanup, heartbeat and backpressure, max frames/pending/queues, reconnect with bounded backoff. No automatic replay on reconnect; stale connections and late replies rejected. Only trusted peer context may set sender identity. Use loopback test server(s) and no production exposure until authentication. WS must be internal component-to-component, not only browser SDK. Do not require WSS mesh for ordinary Cloudflare Workers; later private service-binding RPC adapter exposes only dispatch and uses DO for long-lived connection ownership when needed. Cloudflare native RPC is platform specific, not the polyglot network protocol.

Do not change existing Connection Manager to a global peer relay. External HTTP can use inline return via original request handler; external WS can use registered connection owner + Egress. Internal communication follows the same logical envelope regardless of those choices.

## 8. Acceptance criteria and tests

- Original minimal example and all existing security/config tests remain green after intentional API migrations. `npm run check`, build, example and core independence checks run; report actual results.
- Two distinct business components A and B; A calls B through operation-scoped dependency. Client → Router → A → B → A → Client, same handler and contract for InMemory and real HTTP RPC. Separate actual processes or test servers with separate listener and runtime composition roots; do not call an in-process mock a network test. Add WS variant with simultaneous bidirectional requests and out-of-order replies. No external paid services.
- Calls to Auth/Security/Gateway use same communication contract once those runtime components exist. Do not implement fake authentication to demo communication. Test zero dependencies and multiple scoped dependencies (08).
- Missing transport/binding/capability, forbidden caller/target/operation, spoofed source/replyTo, wrong response ID/source/version, mismatched contract, malformed JSON, duplicate keys (canonical profile), oversized body, deadline, bounded pending map, disconnect cleanup, concurrent trace isolation, cycle/budget exhaustion. Preserve fail-closed behavior; test no arbitrary dynamic dispatch.
- Measure actual codec/validation/copy cost separately from transport latency. Benchmark 1/5/10 hops, payload sizes, concurrency and allocations. No unsupported performance claims; do not remove boundary validation to make benchmark green.
- Publish normative fixture files: valid wire requests/responses/errors, exact UTF-8 bytes, invalid fixtures. Security-stage fixtures include canonical bytes/hash/JWS verification, tampering each protected field, mutable transit behavior, wrong key/algorithm/audience, expiry/replay. Java/C#/Python/PHP must later pass same conformance vectors. No need to implement them now.

## 9. References

- JCS: https://www.rfc-editor.org/rfc/rfc8785.html
- JWS (including detached content Appendix F): https://www.rfc-editor.org/rfc/rfc7515.html
- CBOR: https://www.rfc-editor.org/rfc/rfc8949.html
- COSE: https://www.rfc-editor.org/rfc/rfc9052.html
- WebSocket: https://www.rfc-editor.org/rfc/rfc6455.html
- Cloudflare private RPC: https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/

At handoff, list completed files, actual verification, known limitations, open ADRs and exact next action. No deployment, no feature claims without implementation and tests. Preserve the existing architecture; extend it incrementally.
