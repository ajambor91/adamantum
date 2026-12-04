# Transport adapters

## Aktualna implementacja

[`AbstractTransport`](AbstractTransport.ts) deklaruje capabilities request/send/durable i operuje na narrow `DispatchEndpoint.dispatch`. Dostępny [`InMemoryTransport`](../../adapters/in-memory/src/InMemoryTransport.ts) posiada zamkniętą mapę bindingów i kopiuje JSON na granicy wywołania. Request jest wymagany dla inline; send jest oczekiwanym best-effort, bez trwałości. Działają także osobne adaptery Node [HTTP RPC](../../adapters/node-rpc/README.md) oraz [WebSocket](../../adapters/node-websocket/README.md), ograniczone do loopback. Queue i pozostałe profile z tabeli są planem. Własny adapter może zastąpić implementację bez zmiany handlera; test conformance sprawdza również alternatywny transport.

AbstractTransport definiuje wspólny kontrakt i capabilities; konkretne adaptery implementują tylko wspierane operacje. Kompozycja z MessageDispatcher/CommunicationManager zamiast zależności Core od konkretnego runtime.

| Adapter | Capabilities | Ograniczenia |
|---|---|---|
| InMemoryTransport | request, awaited send | bez trwałości, testy |
| RpcTransport | request/response, awaited send | nie jest durable queue |
| WebSocketTransport | bidirectional frames, multiplex po correlationId | reconnect i backpressure we własnym protokole |
| QueueTransport | durable enqueue, consume, retry | at-least-once; nie request/response inline |
| HttpTransport | request/response | ograniczony czas życia requestu |

Poniższy szerszy kontrakt jest projektem; obecne send oczekuje request/reply i nie jest osobnym durable acknowledgement.

Pseudokontrakt: normalize → validate capability → encode → send → decode result / accepted receipt. Adapter zwraca typowany wynik, odróżnia odmowę, timeout, błąd transportu i błąd biznesowy. Deadline przenoszony w wiadomości, cancellation tylko gdy wspierane. Nie udawaj wsparcia synchronicznego request dla kolejki. Connection adapter rejestruje callbacki odbioru z kontekstem zaufanego endpointu.

Docelowy kliencki WebSocket (osobny od obecnego wewnętrznego peera): WSS, walidacja Origin wg konfiguracji, limit handshake i wiadomości, heartbeat, reconnect z backoff, ograniczenie liczby pending requests i rozmiaru buforów; zamknij niepoprawne/przeciążone połączenia. Nie przechowuj JWT w URL ani tokenów w logach. Sesje anonymous tylko dla jawnie publicznych operacji. Autentykacja w dedykowanej pierwszej wiadomości lub bezpiecznym handshake, timeout na uwierzytelnienie jeśli wymagane. Przy reconnect generuj nową connectionEpoch.
