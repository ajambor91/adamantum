# Runtime Core

## Implementacja etapów 0–1

[`AbstractComponent`](AbstractComponent.ts) przyjmuje wymagany schemat typowanego Env oraz immutable konfigurację komponentu. Env jest walidowany i płytko zamrożony. Composition root jest jawny w [przykładzie](../../examples/minimal/src/index.ts). Endpoint jest zamknięciem dispatchera, bez eksportowania metod serwisu; fabrykę `endpoint(callerIdentity)` wywołuje wyłącznie zaufana konfiguracja runtime. Kontekst requestu powstaje osobno dla każdego wywołania. Request-scoped DependencyRegistry/providers/cleanup i lokalny CommunicationManager są zaimplementowane w osobnych modułach. Pełny kontener IoC, lifecycle hooki, klienckie sesje/DO i kolejka opisane niżej pozostają planem.

Projekt dalszego runtime: immutable config, identity, logger i jawne zależności. Composition root buduje komponent i adaptery; DependencyContainer odróżnia factory (nowa instancja), singleton per runtime (bez stanu użytkownika) i request scope. Nie cache'uj mutable Entity jako singletona. Runtime kontroluje lifecycle i wstrzykuje context per invocation, nawet przy współbieżności.

Adapter WorkerEntrypoint / DurableObject jest osobną klasą platformową, komponuje AbstractService/Router/Gateway itd. TypeScript ma pojedyncze dziedziczenie. Eksport RPC ograniczony do zaufanych adapterów, a nie wszystkich publicznych metod aplikacji. InMemory runtime do testów.

## Connection Manager

Na Cloudflare DO utrzymuje WebSocket przez Hibernation API. Przypisuje sessionId, connectionId, connectionEpoch, nodeId. Rejestr wskazuje aktualnego właściciela połączenia; stary disconnect nie może usunąć nowego wpisu (compare epoch). Attachments to metadane o ograniczonej wielkości, nie prywatne klucze ani trwały magazyn. Po hibernacji odtwórz stan z attachments/storage; reauth i expiry nadal obowiązują. Egress wywołuje deliver na konkretnym DO, sam nie posiada socketu.

## Queue / Dispatcher

Queue adapter uruchamia consumer z odpowiednim runtime context. Validate → check policy and credential freshness → deduplicate → execute → persist result/outbox → ACK. Retry tylko dla błędów przejściowych, DLQ dla trwale nieobsługiwalnych; status joba dostępny uprawnionemu klientowi. Nie używaj trwałych timerów/pętli w zwykłym Workerze; scheduler/alarms tylko tam, gdzie uzasadnione. Ogranicz rozmiar, concurrency i fan-out.

## Rejestry

Session Registry, Service Registry, Endpoint Registry mają osobne kontrakty. Mogą korzystać z DO storage lub Redis Gateway zgodnie z konfiguracją. Discovery nie tworzy bindingów ani nie nadaje uprawnień. Każdy rejestr ma zakres i wersję konfiguracji. Moduły runtime opcjonalne według profilu.
