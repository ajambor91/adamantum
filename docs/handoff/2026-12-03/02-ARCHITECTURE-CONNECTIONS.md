# 02. Connection Manager, protocols and architecture preservation

## Directional decision (accepted by the owner)

Do not create a mandatory separate Network Gateway/API Gateway merely to support HTTP. Retain the existing Connection Manager (CM), Ingress Router, Balancer and optional Egress Router. CM is a logical client handling layer with replaceable protocol adapters; it need not be a single deployment unit or participate in every request. HTTP has a lightweight path without a stateful WebSocket owner or persistent connection registry. If a platform requires a separate entrypoint, that is a runtime/deployment decision, not a Core model change.

## Full profile

```mermaid
flowchart TD
  C[Client SDK] <-->|WSS| W[CM: WebSocket adapter / DO owner]
  C <-->|HTTP| H[CM: HTTP adapter / stateless handler]
  W --> IR[Ingress Router]
  H <-->|inline RPC| IR
  IR <-->|decision| A[Auth Service]
  A <-->|credential issue| SEC[Security Service]
  A <--> RS[(Redis security)]
  SEC --> K[Keys / signer]
  IR --> LB[Optional Balancer]
  LB -->|direct| S[Business Service]
  LB -->|async| Q[Optional Queue / Dispatcher]
  Q --> S
  S <-->|sync| DG[D1 Gateway]
  S <-->|sync| RG[Redis Gateway]
  DG <--> D[(D1)]
  RG <--> R[(Redis app state)]
  S -->|async response| ER[Optional Egress Router]
  ER --> SR[Session Registry]
  ER --> W
  S -. inline result .-> IR
```

Logical arrows do not require separate processes. An infrastructure Gateway responds directly to its caller. The minimal profile remains `client → router → service → local adapter → inline response`; no Auth/Security for explicitly public operations, no queue, balancer, DO, separate Egress or gateway. A public operation still requires validation and an allowed-caller policy.

## Responsibility boundaries

| Element | Responsibility | Does not handle |
|---|---|---|
| Protocol/Ingress Adapter | HTTP/WS/gRPC parsing, envelope mapping, protocol limits, error and response mapping | Business authorization, arbitrary binding selection |
| Connection Manager | Stateful connection lifecycle, trusted context, owner identification, client transport delivery | Business logic, operation routing decisions, all application state |
| Ingress Router | Validation, registry, policy, context binding, Auth, dispatch | Socket handles in Core |
| Balancer | Allowed target selection | ACL bypass, platform scaling guarantees |
| Egress Router | Optional result addressing, response/correlation verification, connection owner lookup | Arbitrarily opening a client HTTP connection |
| Response Delivery Strategy | Result delivery through a trusted reply context | Permission changes, arbitrary callback URLs |
| Service | Validated domain contract, business effect, result/error | HTTP/WS/Egress/broker details |

Provisional names: `AbstractConnectionManager`, `GenericConnectionManager`, `ConnectionContext`, `ConnectionRegistry`, `ProtocolAdapter`, `ResponseDeliveryStrategy`. Core may contain platform-neutral contracts only; Request/Response/WebSocket/DO types belong in runtime adapters. Do not model a connection handle as a serialized envelope field; use an unpredictable scoped identifier or trusted local context. Do not add abstractions without a real use case.

## Protocol paths

**HTTP inline (first increment):** client → HTTP adapter (ordinary handler/Worker) → existing dispatcher/router → request transport → service → RESPONSE/ERROR → same handler → HTTP response. No durable CM registry/DO or Egress. Do not assume a separate Worker can take ownership of the Response object or original connection. Egress may logically pass a result to the request owner, but this requires rendezvous, deadline and cleanup; do not implement it in the MVP. Runtime, not Core, manages HTTP keep-alive/HTTP2.

**WSS (later):** client ↔ CM/owner → Ingress → service → optional Egress → CM/owner → client. On Cloudflare the owner is a Durable Object; an ordinary Worker handles ingress/upgrade and routes to the appropriate DO. The registry binds tenant, principal/session, connectionId, epoch, owner and TTL. Hibernation/reconnect do not guarantee local RAM survival; test isolation and metadata reconstruction. Egress delivers only to an allowed owner; an old epoch cannot receive a newer connection's response. Without separate Egress, a response may return locally to CM.

**HTTP async (persistence stage):** 202 Accepted + job ID/status URI only after durable acceptance, followed by authorized polling; later SSE, WebSocket or webhook. 202 is not business success. Webhooks require approved targets, SSRF protections, signatures, deadline and retry/dedupe; never an arbitrary URL supplied in payload.

**gRPC/SSE/queue:** optional later integrations. Do not implement now. SSE is a one-way response stream, usually a separate request; it does not emulate WSS. Fire-and-forget means no result for the client, not guaranteed execution.

## Strategies and policy

Separate ingress protocol, internal transport, execution policy and response delivery. Operation configuration permits particular execution/response modes, and trusted ingress selects an actual reply context consistent with capabilities. Do not duplicate existing policies (`delivery`, `response`, `transport`, etc.); inspect types first. The following is pseudoconfiguration, not an existing parser:

```yaml
operations:
  records.read:
    allowedIngress: [http, websocket]
    allowedResponse: [inline, websocket]
    execution: direct
  reports.generate:
    allowedIngress: [http, websocket]
    allowedResponse: [polling, websocket]
    execution: durable-async
```

Missing required capabilities cause a configuration error or denial. A client cannot replace source/replyTo/binding/identity/policy. Reply context is restricted to client/tenant, operation, correlation and deadline. Do not sign mutable transit as immutable data; canonicalization details belong to the security stage.

## Cloudflare

Ordinary Worker: HTTP ingress, stateless router/service, private service bindings. DO: persistent WebSocket ownership and state/affinity when required. Do not use a DO for every HTTP request. Balancer selects a logical shard/DO or allowed external runtime; the platform scales ordinary Worker instances. Do not require a separate deployment per class. Test locally with Wrangler/Miniflare without creating remote resources. Verify API details in official documentation for pinned tool versions.

## Acceptance criteria

- The same business handler works in-memory and over HTTP without code changes; later WSS too.
- HTTP inline requires no registry, DO, Egress or queue. Errors/deadlines map deterministically; timeout does not imply rollback.
- Test concurrency, unknown routes/methods, invalid Content-Type/JSON, size limits before expensive parsing, schema errors, expired requests, spoofing attempts and unauthorized callers; CORS/CSRF and rate limits according to exposure and authentication method.
- WSS: two clients/tenants, parallel requests, correlation, old epoch, closed connection, hibernation, no response leaks, backpressure and limits; promise no offline delivery without MessageStore.
- Security: the public profile permits explicitly public operations only; a missing policy-required mechanism must not weaken protection. Do not implement fake tokens in stage 2 HTTP.
