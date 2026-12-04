# Message Protocol v1

## Current public v1 implementation

[Validators](validators/EnvelopeValidator.ts) implement the JSON subset: `REQUEST`, `RESPONSE`, `ERROR`, `routing.operationVersion`, Unix timestamps in milliseconds, schemaVersion 1 and contentType application/json. `validateRequest` accepts an object or encoded JSON and checks structure, deadline, hop count, byte and depth limits. `validateResponse` checks structure; the dispatcher additionally checks correlation and addresses. Validation creates a deeply frozen copy and rejects unknown fields, getters and unsafe keys, among other inputs. There is no security section, digest, signature or other message types described below yet. Details: [ADR-003](../../docs/04-decisions.md).

`Request`/`Response`/`ErrorMessage` models extend AbstractMessage and hold immutable DTOs. MessageFactory creates requests, responses and safe errors; JsonMessageCodec encodes DTOs and reconstructs allowlisted models. parseJson does not accept class instances. Existing RequestMessage/ResponseMessage types remain DTOs. The [normative public profile](../../specification/protocol/v1/README.md) and [conformance vectors](../../specification/conformance/v1/README.md) define the actual wire format. The security/causation/ACK/cancel extensions below are designs for a future explicitly selected profile.

A message is a neutral data representation, not a Cloudflare `Request`, WS object or Queue record. Core operates on the model; the adapter encodes/decodes and transmits it. JSON first; optional MessagePack later. Reject unknown versions/operations, unsafe keys and data exceeding limits before expensive processing.

| Section | Fields / semantics |
|---|---|
| header | version, messageId, type, correlationId, causationId, createdAt, expiresAt |
| routing | source, destination, operation, replyTo (sessionId, connectionId/epoch or internal receiver) |
| security | userToken only to ingress/auth; authorizationToken; serviceCredential; optional encryption metadata |
| payload | schemaVersion, contentType, data |
| transit | traceId, attempt, hopCount, targetInstance, delivery metadata |

`REQUEST`, `RESPONSE`, `ERROR`, `EVENT`, `ACK`, `CONTROL`, `CANCEL`. ACK may mean acceptance, execution or receipt, with an explicit phase. CANCEL is a best-effort request, not a rollback of a completed write. A response has its own messageId and a correlationId referring to the request. An idempotency key persists across retries; an event has causationId.

## Addressing

`service://posts`, `gateway://d1`, `system://auth`, `client://session/<id>`, `topic://posts/updated`. Do not interpret these as fetch URLs. Ingress overwrites source and replyTo using the actual channel, and rejects reserved addresses and system types from clients. A client provides a logical operation and payload. Physical routing is determined only by the registry.

## Integrity

A credential binds the digest of the canonical immutable message projection (messageId, runtime-assigned source, logical destination, operation, replyTo, expiresAt, payload and its schema). The protocol version defines canonicalization, for example RFC 8785 for restricted JSON, UTF-8 and SHA-256. Verify the same scope before execution. Do not sign a changed payload again without a new decision. Transit fields do not change authorization; runtime enforces hop limits and deadlines. Do not include a token in its own hash.

Payload encryption is optional; TLS is required for external production connections. Application encryption requires a separately agreed cryptographic profile; we do not promise E2E before establishing the trust model. Auth cannot inspect encrypted payload semantics without access to the necessary data; the receiver must enforce resource rules.

## Message configuration

A message identifies a version and operation. The dispatcher selects `OperationPolicy` from its trusted registry. No untrusted field disables a module. A client request for a delivery mode, for example, is only an allowed preference. An internal signed execution plan may convey the chosen route, but the receiver still applies local policy.

Proposed application limits: 64 KiB for a normal envelope (including tokens), a JSON depth limit and initially at most 16 logical hops. These are design values, not Cloudflare limits. The adapter respects actual transport limits and directs large files to storage through controlled references.
