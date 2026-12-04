# Messaging Core

## Current implementation

[`index.ts`](index.ts) exposes `OperationRegistry`, `RouterDispatcher`, `ServiceDispatcher` and transport `MessageDispatcher`. Direct awaited calls and correlated inline responses are available. The registry references static bindings only; results must match correlationId, addresses and operation. Handler errors are sanitized. Deadlines are checked at execution boundaries and do not roll back writes. Local CommunicationManager and scoped OperationClient are implemented in [communication](../communication/README.md). Publish/subscribe, cancel, queue, Egress and MessageStore described below are not yet available.

`AbstractMessagingClient` offers conceptual operations: request, send, respond, publish, subscribe (when supported by the adapter), cancel. `MessageDispatcher` selects transport and does not implement business rules. `MessageSerializer` and `MessageValidator` are shared components. `MessageStore` is an independent persistence adapter.

## Two response types

- Main task: Service emits RESPONSE/ERROR to Egress, routed by trusted replyTo and correlationId. It need not logically return through every component.
- Auxiliary call: Service ↔ Gateway (or another explicitly available Service). RPC returns the result to the caller rather than emitting the client's response.

```mermaid
sequenceDiagram
 participant C as Client
 participant R as Ingress
 participant A as Auth
 participant K as Security
 participant S as Service
 participant G as D1 Gateway
 participant E as Egress
 participant W as Connection DO
 C->>R: REQUEST + user JWT (via Connection DO)
 R->>A: authorize
 A->>K: issue restricted credential
 K-->>A: signed JWT
 A-->>R: decision + token
 R->>S: dispatch signed message
 S->>G: infrastructure request + delegated credential
 G-->>S: result
 S->>E: RESPONSE + trusted replyTo
 E->>W: deliver
 W-->>C: WebSocket response
```

Public operations skip Auth/Security according to policy. No Egress means an inline response through the local adapter. If a task must outlive the RPC context, use a durable queue; invoking without await does not guarantee execution. HTTP: inline response or 202 with jobId and a status endpoint; a response cannot be sent over an already closed HTTP connection.

## Delivery

Best-effort: no resume guarantee. Reliable: queue, idempotency and result persisted before queue ACK. Acknowledged: additional client ACK and bounded result retention. Duplicate responses are deduplicated by messageId/correlationId. A client timeout does not cancel the operation. Retry with backoff, jitter and a limit; after exhaustion, use a DLQ or explicit FAILED state. Do not retry irreversible operations without an idempotency key.

Proposed states: RECEIVED → VALIDATED → AUTHORIZED (or PUBLIC) → DISPATCHED/QUEUED → PROCESSING → COMPLETED → DELIVERED → ACKNOWLEDGED. FAILED/EXPIRED/CANCELLED depend on actual status. Separate execution status from delivery status. Durable transitions use MessageStore only when required by policy.
