# Transport adapters

## Current implementation

[`AbstractTransport`](AbstractTransport.ts) declares request/send/durable capabilities and operates on the narrow `DispatchEndpoint.dispatch` interface. Available [`InMemoryTransport`](../../adapters/in-memory/src/InMemoryTransport.ts) has a closed binding map and copies JSON at the call boundary. Request is required for inline; send is awaited best-effort without durability. Separate Node [HTTP RPC](../../adapters/node-rpc/README.md) and [WebSocket](../../adapters/node-websocket/README.md) adapters also work, restricted to loopback. Queue and the remaining profiles in the table are planned. A custom adapter may replace the implementation without changing handlers; conformance tests also check an alternative transport.

AbstractTransport defines the shared contract and capabilities; concrete adapters implement supported operations only. Use composition with MessageDispatcher/CommunicationManager instead of making Core depend on a particular runtime.

| Adapter | Capabilities | Limitations |
|---|---|---|
| InMemoryTransport | request, awaited send | no durability, tests |
| RpcTransport | request/response, awaited send | not a durable queue |
| WebSocketTransport | bidirectional frames, multiplexing by correlationId | reconnect and backpressure in its own protocol |
| QueueTransport | durable enqueue, consume, retry | at-least-once; no inline request/response |
| HttpTransport | request/response | bounded request lifetime |

The broader contract below is a design; current send awaits request/reply and is not a separate durable acknowledgement.

Pseudocontract: normalize → validate capability → encode → send → decode result / accepted receipt. An adapter returns a typed result and distinguishes denial, timeout, transport failure and business error. Deadline travels in the message; cancellation applies only when supported. Do not pretend a queue supports synchronous requests. A connection adapter registers receiver callbacks with trusted endpoint context.

Target client WebSocket (separate from the current internal peer): WSS, configured Origin validation, handshake and message limits, heartbeat, reconnect with backoff, bounded pending requests and buffers; close invalid/overloaded connections. Do not put JWTs in URLs or tokens in logs. Anonymous sessions are allowed only for explicitly public operations. Authenticate through a dedicated first message or secure handshake, with an authentication timeout where required. Generate a new connectionEpoch on reconnect.
