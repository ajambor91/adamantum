# Persistence adapters

## Stages 0–1 implementation

[`AbstractDatabaseAdapter`](AbstractDatabaseAdapter.ts) exposes `execute(operationId, parameters)` and explicit durable/atomicBatch capabilities. [`FakeDatabaseAdapter`](../../adapters/in-memory/src/FakeDatabaseAdapter.ts) executes registered operations only; `databaseOperation` binds their schemas and handler. It does not accept raw SQL or claim durability or transactions. The same service may receive a different implementation of the abstraction. State/Object/MessageStore and the consistency mechanisms below are not yet available.

Each storage type sits behind a contract. Transport adapters (transmission) are separate from storage adapters (durability). An adapter may be local or a remote proxy through a Gateway. The framework does not require a single database.

| Contract | Proposed operations | Adapters |
|---|---|---|
| AbstractMessageStore | append/put, find, transition, saveResult, acknowledge, listPending, expire | InMemory (test), D1/DO storage, remote gateway |
| AbstractDatabaseAdapter | execute registered operation, query, batch, capabilities | InMemory fake, D1 direct, D1 RPC proxy, PostgreSQL later |
| AbstractStateAdapter | get/set/delete, TTL, compare/set, atomic increment | Redis direct (Auth / RedisGateway), Redis RPC proxy, DO storage |
| AbstractObjectStore | put/get/delete/reference | R2, proxy, local test |

Require explicit capabilities: durable, atomic batch, CAS, TTL, consistency. Reject configuration when policy requires properties the adapter does not support. KV eventual consistency does not replace CAS or locks. InMemory cannot be declared a durable provider.

## Message storage

Per-operation policy: none, metadata, reliable (payload/result according to minimization and retention). Do not store raw JWTs or secrets by default. For reliable delivery, retain the identifier, logical target, idempotency key, execution and delivery status, deadline, necessary job data and result. Control result read access by session/user. Retention and TTL depend on the data, independently of JWT expiry. Client resume reads its own undelivered responses after reauthentication. Persistence is optional except for a profile requiring reliable/ACK.

## Consistency

Persisting the effect and idempotency key should be atomic in the business database. For write + event publication, consider a transactional outbox in the same database; a publisher may send duplicates and the consumer deduplicates. Do not claim atomicity between DB and MessageStore when they are separate systems. A Redis lock does not provide exactly-once. After a failure between write and ACK, reconstruct the result from a durable record. Handle inconsistent cache after a failure through invalidation/retry; do not treat cache as the only source of business data.
