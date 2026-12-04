# Persistence adapters

## Implementacja etapów 0–1

[`AbstractDatabaseAdapter`](AbstractDatabaseAdapter.ts) udostępnia `execute(operationId, parameters)` i jawne capabilities durable/atomicBatch. [`FakeDatabaseAdapter`](../../adapters/in-memory/src/FakeDatabaseAdapter.ts) wykonuje wyłącznie zarejestrowane operacje; `databaseOperation` wiąże ich schematy i handler. Nie przyjmuje raw SQL i nie deklaruje trwałości ani transakcji. Ten sam serwis może otrzymać inną implementację abstrakcji. State/Object/MessageStore oraz mechanizmy spójności opisane poniżej nie są jeszcze dostępne.

Każdy typ przechowywania za kontraktem. Nie utożsamiamy adaptera transportu (przesył) z adapterem zapisu (trwałość). Adapter może być lokalny lub zdalny proxy przez Gateway. Framework nie wymaga jednej bazy.

| Kontrakt | Proponowane operacje | Adaptery |
|---|---|---|
| AbstractMessageStore | append/put, find, transition, saveResult, acknowledge, listPending, expire | InMemory (test), D1/DO storage, remote gateway |
| AbstractDatabaseAdapter | execute registered operation, query, batch, capabilities | InMemory fake, D1 direct, D1 RPC proxy, PostgreSQL później |
| AbstractStateAdapter | get/set/delete, TTL, compare/set, atomic increment | Redis direct (Auth / RedisGateway), Redis RPC proxy, DO storage |
| AbstractObjectStore | put/get/delete/reference | R2, proxy, lokalny test |

Wymagaj jawnych capabilities: durable, atomic batch, CAS, TTL, consistency. Jeśli polityka wymaga właściwości, których adapter nie wspiera, odrzuć konfigurację. KV eventual consistency nie zastępuje CAS ani blokad. InMemory nie może być deklarowany jako trwały provider.

## Zapis wiadomości

Polityka per operation: none, metadata, reliable (payload/result według minimalizacji i retencji). Domyślnie nie zapisuj surowych JWT i sekretów. Dla reliable przechowuj identyfikator, logical target, idempotency key, stan wykonania i doręczenia, deadline, potrzebne dane joba oraz wynik. Kontroluj dostęp do odczytu wyniku według sesji/użytkownika. Retencja i TTL zależą od danych, niezależne od czasu ważności JWT. Resume klienta odczytuje własne niedostarczone odpowiedzi po ponownym uwierzytelnieniu. Persistence jest opcjonalny, poza profilem wymagającym reliable/ACK.

## Spójność

Zapis efektu i idempotency key powinien być atomowy w bazie biznesowej. Przy zapisie + publikacji zdarzenia rozważ transactional outbox w tej samej bazie; publisher może wysłać duplikat, konsument deduplikuje. Nie deklaruj atomowości między DB i MessageStore, gdy to osobne systemy. Redis lock nie daje exactly-once. Przy awarii po zapisie, ale przed ACK, odtwórz wynik z trwałego rekordu. Obsługuj niezgodność cache po awarii przez invalidację/retry, nie traktuj cache jako jedynego źródła danych biznesowych.
