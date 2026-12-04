# Service Core

## Implementacja API 0.2

[`AbstractService`](AbstractService.ts) dziedziczy po `AbstractComponent`; chronione `defineOperation` rejestruje wersjonowane handlery i schematy wejścia/wyjścia. [`ServiceDispatcher`](../messaging/index.ts) przechwytuje rejestr przy starcie i niezależnie od routera egzekwuje manifest, tożsamość callera, deadline i schematy. Operacja otrzymuje osobny immutable `RequestContext` z metadanymi oraz trzeci argument `deps`, zawierający wyłącznie zadeklarowane scoped zależności. Tokeny, manifest i zaufany registry są weryfikowane podczas startu; local/factory providers wykonują cleanup po każdym invocation. Dispatcher nie ma specjalnej ścieżki DB. Podklasa nie może zastąpić dispatchera własną publiczną metodą. Dekoratory, repozytorium abstrakcyjne, auth i trwała idempotencja pozostają planem.

`AbstractService` przechowuje rejestr handlerów; kontrolowany dispatcher komponuje walidację, kontekst per request, policy enforcement, scoped zależności, odpowiedź i błędy. `AbstractRepository` opcjonalnie dostarcza abstrakcję domenowego persistence, ale nie jest obowiązkową warstwą. Programista rozszerza klasę i definiuje własne handlery, nie transport. Dekoratory `@Operation`, `@Public`, `@Authorize`, `@Queued`, `@InjectGateway`, `@Idempotent` są roboczym API; można najpierw użyć jawnego manifestu, żeby uniknąć uzależnienia od konkretnego modelu dekoratorów TS.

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

Handlery nie mają dostępu do klucza Security ani globalnego mutable context. Nie mogą dowolnie zmieniać trusted replyTo. Framework ogranicza eksport RPC do kontrolowanego entrypointu. Repozytorium może korzystać z lokalnego DatabaseAdapter lub proxy do D1Gateway; w pełnym profilu nie otrzymuje raw DB bindingu. W profilu direct otrzymuje adapter lokalny z ograniczonymi uprawnieniami. Serwis może komunikować się z innym serwisem przez zadeklarowany [OperationClient](../communication/README.md), bezpośrednio lub przez zatwierdzoną trasę.

Aktualizacja API 0.2: infrastruktura jest przekazywana jako trzeci argument handlera przez nazwane zależności operacji; context.database i dataAccess/database usunięto. [Migracja i scope](../dependencies/README.md). Envelope v1 zachowany.
