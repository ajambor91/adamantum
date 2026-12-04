# Messaging Core

## Aktualna implementacja

[`index.ts`](index.ts) zawiera `OperationRegistry`, `RouterDispatcher`, `ServiceDispatcher` i transportowy `MessageDispatcher`. Dostępne są bezpośrednie, oczekiwane wywołania i skorelowane odpowiedzi inline. Rejestr wskazuje wyłącznie statyczne bindingi; wynik musi mieć zgodne correlationId, adresy i operację. Błędy handlera są sanitizowane. Deadline jest sprawdzany na granicach wykonania i nie wycofuje zapisu. Zaimplementowano lokalny CommunicationManager i scoped OperationClient w [communication](../communication/README.md). Publish/subscribe, cancel, queue, Egress i MessageStore opisane niżej nie są jeszcze dostępne.

`AbstractMessagingClient` udostępnia koncepcyjne operacje: request, send, respond, publish, subscribe (jeżeli adapter obsługuje), cancel. `MessageDispatcher` wybiera transport, nie implementuje reguł biznesowych. `MessageSerializer` i `MessageValidator` są wspólnymi komponentami. `MessageStore` jest niezależnym adapterem persistence.

## Dwa typy odpowiedzi

- Główne zadanie: Service emituje RESPONSE/ERROR do Egress; routing po zaufanym replyTo i correlationId. Nie musi wracać logicznie przez wszystkie komponenty.
- Wywołanie pomocnicze: Service ↔ Gateway (lub inny jawnie dostępny Service). RPC zwraca wynik do wywołującego, nie emituje odpowiedzi klienta.

```mermaid
sequenceDiagram
 participant C as Client
 participant R as Ingress
 participant A as Auth
 participant K as Security
 participant S as Service
 participant G as D1 Gateway
 participant E as Egress
 participant W as Connection DO
 C->>R: REQUEST + user JWT (przez Connection DO)
 R->>A: authorize
 A->>K: issue restricted credential
 K-->>A: signed JWT
 A-->>R: decision + token
 R->>S: dispatch signed message
 S->>G: infrastructure request + delegated credential
 G-->>S: result
 S->>E: RESPONSE + trusted replyTo
 E->>W: deliver
 W-->>C: WebSocket response
```

Publiczne operacje pomijają Auth/Security zgodnie z polityką. Brak Egress = odpowiedź inline przez lokalny adapter. Jeśli zadanie ma być odłączone od kontekstu RPC, użyj trwałej kolejki; samo wywołanie bez await nie jest gwarancją wykonania. HTTP: odpowiedź inline albo 202 z jobId i endpoint statusu; nie można odesłać odpowiedzi na już zamknięte HTTP.

## Delivery

Best-effort: brak gwarancji resume. Reliable: kolejka, idempotencja, wynik zapisany przed ACK kolejki; Acknowledged: dodatkowy ACK klienta i ograniczona retencja wyników. Odpowiedzi duplikowane są deduplikowane po messageId/correlationId. Timeout klienta nie oznacza anulowania operacji. Retry z backoff, jitter i limitem; po przekroczeniu do DLQ albo jawny stan FAILED. Nie ponawiaj bez idempotency key operacji nieodwracalnych.

Proponowane stany: RECEIVED → VALIDATED → AUTHORIZED (lub PUBLIC) → DISPATCHED/QUEUED → PROCESSING → COMPLETED → DELIVERED → ACKNOWLEDGED. FAILED/EXPIRED/CANCELLED zależnie od rzeczywistego stanu. Oddziel status wykonania od statusu doręczenia. Trwałe przejścia wykorzystują MessageStore tylko gdy wymagane przez politykę.
