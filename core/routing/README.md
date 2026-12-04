# Routing & Balancing

## Stages 0–1 implementation

[`AbstractRouter`](AbstractRouter.ts) is an extensible component base. [`RouterDispatcher`](../messaging/index.ts) validates input, assigns trusted `source`/`replyTo`/transit, resolves the operation in `OperationRegistry`, checks dependencies and invokes the manifest-selected transport. It supports explicitly public service operations with inline responses only. Egress, balancer, shards and discovery below are outside this scope.

`AbstractRouter`: input validation, operation lookup, trusted context and replyTo preparation, Auth invocation when required, dispatch according to policy. `IngressRouter` accepts clients; `EgressRouter` delivers responses using trusted session addresses. `AbstractBalancer` selects targets within registry permissions. Strategies: RoundRobin, consistent hash, adaptive; without a balancer, use a deterministic binding.

```text
Ingress:
  parse / validate / rate limit
  lookup logical destination + operation + version
  bind authenticated connection context; sanitize replyTo/source
  public? skip user auth : authorize and issue credential
  select allowed execution policy
  resolve configured binding or DO shard
  dispatch inline or enqueue; return accepted or inline result

Egress:
  verify sender and response correlation / delivery scope
  resolve registered session / connection epoch
  deliver via owning Connection Manager
  if disconnected and reliable: retain in MessageStore
  return delivery status; never send to arbitrary URL from message
```

The balancer observes its own pending requests, EWMA latency, error rate and available logical shards; it cannot inspect actual platform processes. When thresholds are exceeded, it selects an additional deterministic DO ID with hysteresis, an upper bound and cost controls. The first call activates the DO. Cloudflare scales stateless Workers itself. Do not continuously heartbeat sleeping objects. Failure of one gateway DO must not lose the entire registry; shard ingress and limit fan-out. Do not move user-affine state between shards without migration and affinity rules.

Service Registry describes capabilities, logical versions and known bindings. Deployment builds the table from the manifest; runtime may select only allowed targets. Bindings are not created dynamically. Registry and routing caches do not grant authorization rights.
