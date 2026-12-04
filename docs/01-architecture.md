# 01. Architecture

## Goals

A message-driven, edge-native framework independent of application logic. Developers extend classes and declare operations. Transport and storage are adapters, not mandatory external services. A logical class, library module and deployment unit are distinct concepts.

## Full profile

```mermaid
flowchart TD
  C[Client SDK] <-->|WSS| CM[Connection Manager DO]
  CM --> IR[Ingress Router]
  IR <-->|decision RPC| A[Auth Service]
  A <-->|issue token| SEC[Security Service]
  A <--> RS[(Redis security)]
  SEC --> K[Private keys / Secrets]
  IR --> LB[Balancer]
  LB -->|direct RPC| S[Business Service]
  LB -->|durable async| Q[Queue / Dispatcher]
  Q --> S
  S <-->|sync RPC| RG[Redis Gateway]
  S <-->|sync RPC| DG[D1 Gateway]
  RG <--> R[(Redis app state)]
  DG <--> D[(D1)]
  S --> ER[Egress Router]
  ER --> SR[Session Registry]
  ER --> CM
```

Redis security and Redis app state represent separate permission scopes; prefer separate instances, or provider ACLs where appropriate. We do not assume every provider can enforce namespace isolation. Session Registry may use a state adapter or Redis Gateway. An infrastructure Gateway responds directly to its caller. A repository is an optional local abstraction or separate component.

## Minimal profile

```mermaid
flowchart LR
  C[Client HTTP / WSS] --> R[Router]
  R --> S[Service]
  S <--> DA[Database Adapter]
  DA <--> D[(Database)]
  S --> R
  R --> C
```

Public operations require neither Auth nor SecurityService. Without separate Egress, a local response adapter is used; without a Gateway, a local DB adapter is used, with access control retained. WSS requires a connection owner (preferably a DO on Cloudflare); HTTP does not.

## Hierarchy

```mermaid
classDiagram
  AbstractComponent <|-- AbstractRouter
  AbstractComponent <|-- AbstractBalancer
  AbstractComponent <|-- AbstractService
  AbstractComponent <|-- AbstractAuth
  AbstractComponent <|-- AbstractSecurity
  AbstractComponent <|-- AbstractGateway
  AbstractGateway <|-- GenericGateway
  GenericGateway <|-- RedisGateway
  GenericGateway <|-- D1Gateway
  GenericGateway <|-- R2Gateway
  D1Gateway <|-- CmsDatabaseGateway
  AbstractService <|-- PostService
  AbstractRouter <|-- IngressRouter
  AbstractRouter <|-- EgressRouter
  AbstractBalancer <|-- AdaptiveBalancer
```

`GenericGateway` is an optional shared operation registry mechanism, not a required base for every integration. Concrete Redis/D1/R2 classes belong in the integration package (their specifications are in Core). AbstractRepository, AbstractTransport, AbstractMessageStore and AbstractDatabaseAdapter are independent abstractions; they need not extend AbstractComponent when they are not standalone execution components.

## Planes

| Plane | Elements |
|---|---|
| Control | Router, balancer, service registry, configuration |
| Trust | Auth, Security, local CredentialVerifier and PolicyEngine |
| Data | Service, transport, dispatcher, gateway, egress |
| State | Session, database, message and cache adapters |

## Deployment boundaries

A module may run locally, as a separate Worker or as a DO without changing its contract. Initially, Router and Balancer may share a deployment. Auth and Security are separate in the full profile. The platform scales ordinary Workers; selecting specific instances applies to DO or external runtimes. A DB Gateway should not become an unnecessary stateful bottleneck. Runtime does not treat RAM as durable storage.
