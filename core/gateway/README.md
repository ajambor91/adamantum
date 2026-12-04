# Gateway Core

`AbstractGateway`: lifecycle, caller identity, validation, credential verifier, resource policy, timeout, metrics, RPC result. `GenericGateway`: optional operation and handler registry. `RedisGateway`, `D1Gateway`, `R2Gateway`: integration classes intended for extension with specific namespaces, queries and policies. Inheriting from GenericGateway is not required to create a custom adapter.

```mermaid
classDiagram
 AbstractGateway <|-- GenericGateway
 GenericGateway <|-- RedisGateway
 GenericGateway <|-- D1Gateway
 GenericGateway <|-- R2Gateway
 RedisGateway <|-- CmsCacheGateway
 D1Gateway <|-- CmsDatabaseGateway
 AbstractGateway --> CredentialVerifier
 AbstractGateway --> PolicyEngine
 D1Gateway --> DatabaseAdapter
 RedisGateway --> StateAdapter
```

A Gateway is a synchronous infrastructure component. It does not send results to Egress or contain business logic. It accepts a registered operation, arguments, credential and trusted sender context. Authorization occurs at the controlled entrypoint, including when a subclass overrides a method.

## RedisGateway

Restricted get/set/delete/increment/TTL and atomic operations (when supported by the adapter). Namespaces are assigned by caller identity, not an arbitrary client prefix. Auth uses a separate security namespace/credential directly; RedisGateway must not read security:* or tokens unless deliberately allowed by a separate policy and deployment. Routing/session registries may use RedisGateway. Do not keep Pub/Sub alive in an ordinary Worker; use a Queue adapter for durable events. Do not expose raw commands, EVAL or arbitrary SCAN.

## D1Gateway

An allowed SQL operation registry: operation ID, argument schema, logical DB, parameterized SQL, allowed services, optional user policy and result limits. Prepared statements; no arbitrary client SQL. `batch` covers one DB and approved operations only; no distributed transaction with Redis/R2. Use separate gateways per domain when the blast radius must be bounded. Direct mode bypasses D1Gateway but retains local validation and parameterization.

## R2 / other

Equivalent storage abstraction, bucket/prefix restriction, size limit and file reference authorization; large objects do not pass through the message envelope. R2 Gateway is a proposed extension, not an MVP prerequisite.
