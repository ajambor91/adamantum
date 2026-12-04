# Bidirectional Node WebSocket — local profile

Pinned ws 8.23.1 and @types/ws 8.18.2. Library API/reference: https://github.com/websockets/ws/blob/master/doc/ws.md . Core imports neither ws nor Node types.

WebSocketRpcServer listens only on 127.0.0.1, a random port and /adamantum/peer. It rejects browser Origin. WebSocketPeer is a full duplex transport: independent incoming dispatch and correlated outgoing requests share one channel. Binding and receiver identity are assigned by the composition root, not source, headers or client data. The server has a fixed receiver per listener, and the root can receive an accepted peer through onPeer to send in the reverse direction.

Configuration limits are validated and snapshotted: frame bytes/depth, pending requests, incoming concurrency, write buffer, time and heartbeat. The server-wide work limit also covers operations still running after sockets close, preventing reconnect from bypassing the budget. The pending registry removes entries/timers on response, error, timeout and disconnect. A reply must match the request, addresses and version; a late/unsolicited reply cannot complete another request. Binary/malformed/oversized frames close the channel without execution.

Ping/pong heartbeat detects a silent peer. Reconnect is explicit: peer.reconnect() closes the old channel, performs a bounded number of attempts with backoff and returns a **new transport object** for the root to inject again. It does not replace the binding registry or retry any pending requests or side effects. No automatic replay or durable delivery.

This is not a production authentication profile: other local processes can reach loopback. Multi-host TLS/identity/ACL require a separate Security stage; public and external URLs are rejected. No deployment or external services. Run the demonstration/tests with npm run test:e2e (sandbox listen permission required). Tests cover simultaneous requests in both directions and out-of-order replies; the same A/B handlers also run over InMemory/HTTP.
