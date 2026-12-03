# 01. Architektura

## Cele

Framework message-driven, edge-native, niezależny od logiki aplikacji. Programista rozszerza klasy i deklaruje operacje. Transport i przechowywanie są adapterami, nie obowiązkowymi zewnętrznymi usługami. Rozdzielamy logiczną klasę, moduł biblioteczny i jednostkę deploymentu: nie są tym samym.

## Pełny profil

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

Redis security i Redis app state oznaczają odseparowane zakresy uprawnień; preferowane osobne instancje, ewentualnie ACL dostawcy. Nie zakładamy, że każdy provider potrafi egzekwować izolację namespace. Session Registry może używać adaptera stanu lub Redis Gateway. Gateway infrastrukturalny odpowiada bezpośrednio wywołującemu. Repozytorium jest opcjonalną abstrakcją lokalną lub odrębnym komponentem.

## Minimalny profil

```mermaid
flowchart LR
  C[Client HTTP / WSS] --> R[Router]
  R --> S[Service]
  S <--> DA[Database Adapter]
  DA <--> D[(Database)]
  S --> R
  R --> C
```

Publiczne operacje nie wymagają Auth ani SecurityService; brak osobnego Egress oznacza lokalny adapter odpowiedzi, a brak Gatewaya oznacza lokalny adapter DB, nie brak kontroli dostępu. Przy WSS potrzebny jest właściciel połączenia (na Cloudflare preferowany DO); przy HTTP nie jest wymagany.

## Hierarchia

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

`GenericGateway` jest opcjonalnym wspólnym mechanizmem rejestru operacji, a nie wymaganą bazą wszystkich integracji. Konkretne klasy Redis/D1/R2 należą do pakietu integracji (specyfikacje znajdują się w Core). AbstractRepository, AbstractTransport, AbstractMessageStore i AbstractDatabaseAdapter są niezależnymi abstrakcjami, nie muszą rozszerzać AbstractComponent, jeśli nie są samodzielnymi komponentami wykonawczymi.

## Płaszczyzny

| Płaszczyzna | Elementy |
|---|---|
| Control | Router, balancer, rejestr usług, konfiguracja |
| Trust | Auth, Security, lokalne CredentialVerifier i PolicyEngine |
| Data | Service, transport, dispatcher, gateway, egress |
| State | Adaptery sesji, baz, wiadomości, cache |

## Granice deploymentu

Jeden moduł może być lokalny, osobnym Workerem lub DO, bez zmiany kontraktu. Początkowo Router i Balancer mogą współdzielić deployment. Auth i Security rozdzielone w pełnym profilu. Zwykłe Workery skaluje platforma; wybór konkretnych instancji dotyczy DO lub zewnętrznych runtime. Gateway DB nie powinien być stanowym bottleneckiem bez potrzeby. Runtime nie traktuje RAM jako trwałego magazynu.
