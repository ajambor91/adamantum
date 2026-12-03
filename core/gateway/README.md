# Gateway Core

`AbstractGateway`: lifecycle, caller identity, walidacja, credential verifier, polityka zasobów, timeout, metryki, wynik RPC. `GenericGateway`: opcjonalny rejestr operacji i handlerów. `RedisGateway`, `D1Gateway`, `R2Gateway`: gotowe klasy integracyjne, które można rozszerzyć o konkretne namespace, queries i polityki. Nie trzeba dziedziczyć po GenericGateway, aby tworzyć niestandardowy adapter.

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

Gateway jest synchronicznym komponentem infrastrukturalnym. Nie wysyła wyniku do Egress i nie zawiera logiki biznesowej. Przyjmuje zarejestrowaną operację, argumenty, poświadczenie i zaufany context nadawcy. Autoryzacja w kontrolowanym entrypoincie, także gdy klasa potomna nadpisze metodę.

## RedisGateway

Ograniczone get/set/delete/increment/TTL oraz atomowe operacje (jeżeli adapter wspiera). Namespaces przydzielane na podstawie identity callera, nie dowolnego prefixu od klienta. Auth używa osobnej przestrzeni/credential security bezpośrednio; RedisGateway nie może czytać security:* ani tokenów, chyba że świadomie odrębna polityka i deployment. Rejestry routingu/sesji mogą korzystać z RedisGateway. Nie utrzymuj Pub/Sub stale w zwykłym Workerze; dla trwałych zdarzeń Queue adapter. Nie udostępniaj raw commands, EVAL ani dowolnego SCAN.

## D1Gateway

Rejestr dozwolonych operacji SQL: operation ID, schema argumentów, logical DB, parametryzowane SQL, dozwolone serwisy, ewentualna polityka użytkownika, limity wyników. Prepared statements; brak dowolnego SQL od klienta. `batch` obejmuje tylko jedną DB i zatwierdzone operacje; brak rozproszonej transakcji z Redis/R2. Osobne gatewaye per domena, jeśli trzeba ograniczyć blast radius. Direct mode nie przechodzi przez D1Gateway, ale zachowuje lokalną walidację i parametryzację.

## R2 / inne

Analogiczna abstrakcja storage, ograniczenie bucket/prefix, limit rozmiaru, autoryzacja referencji pliku; duże obiekty nie przechodzą przez message envelope. R2 Gateway jest propozycją rozszerzenia, nie warunkiem MVP.
