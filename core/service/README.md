# Service Core

## Implementacja etapów 0–1

[`AbstractService`](AbstractService.ts) dziedziczy po `AbstractComponent`; chronione `defineOperation` rejestruje wersjonowane handlery i schematy wejścia/wyjścia. [`ServiceDispatcher`](../messaging/index.ts) przechwytuje rejestr przy starcie i niezależnie od routera egzekwuje manifest, tożsamość callera, deadline i schematy. Operacja otrzymuje osobny immutable `RequestContext` oraz adapter bazy tylko przy `dataAccess: direct`. Podklasa nie może zastąpić dispatchera własną publiczną metodą. Dekoratory, repozytorium abstrakcyjne, auth i trwała idempotencja pozostają planem.

`AbstractService` dostarcza lifecycle, kontekst per request, walidację, policy enforcement, dispatch operacji, wstrzykiwane klienty infrastruktury, odpowiedź i błędy. `AbstractRepository` opcjonalnie dostarcza abstrakcję domenowego persistence, ale nie jest obowiązkową warstwą. Programista rozszerza klasę i definiuje własne handlery, nie transport. Dekoratory `@Operation`, `@Public`, `@Authorize`, `@Queued`, `@InjectGateway`, `@Idempotent` są roboczym API; można najpierw użyć jawnego manifestu, żeby uniknąć uzależnienia od konkretnego modelu dekoratorów TS.

```text
Runtime entrypoint
  validate message + version + caller
  resolve allowlisted operation / trusted policy
  enforce user authorization if required
  establish immutable request context
  check idempotency if required
  invoke registered handler of child class
      optional repository
      adapter / gateway call(s)
  persist result if required
  emit response to egress OR return inline according to policy
  sanitize errors / trace / cleanup
```

Handlery nie mają dostępu do klucza Security ani globalnego mutable context. Nie mogą dowolnie zmieniać trusted replyTo. Framework ogranicza eksport RPC do kontrolowanego entrypointu. Repozytorium może korzystać z lokalnego DatabaseAdapter lub proxy do D1Gateway; w pełnym profilu nie otrzymuje raw DB bindingu. W profilu direct otrzymuje adapter lokalny z ograniczonymi uprawnieniami. Serwis może komunikować się z innym serwisem bezpośrednio tylko przez zadeklarowaną zależność, ewentualnie przez Router.

Aktualizacja API 0.2: infrastruktura jest przekazywana jako trzeci argument handlera przez nazwane zależności operacji; context.database i dataAccess/database usunięto. [Migracja i scope](../dependencies/README.md). Envelope v1 zachowany.
