# Komunikacja komponentów

CommunicationManager jest lokalnym obiektem zaufanego runtime, bez obowiązkowego centralnego serwera. Komponuje rejestr polityk, MessageFactory i MessageDispatcher. Handler otrzymuje OperationClient przez zależność operacji; nie dostaje managera ani możliwości wybrania dowolnego transportu/bindingu.

OperationContract wiąże destination/operation/version z rzeczywistymi Schema wejścia i wyjścia. Typ wyniku pochodzi z kontraktu, nie z dowolnego generyka podanego przez klienta. `deps.customer.request(input)` tworzy nowy messageId, zachowuje traceId, zawęża deadline i zwiększa globalny hopCount. Manager egzekwuje outbound i allowedCallers, a niezależny odbiorca ponownie egzekwuje inbound, schemat i dependencies scope.

Composition root tworzy klienta przez `manager.client(contract, context)` wewnątrz FactoryDependencyProvider. Strategia tokena wystawia ograniczoną fasadę, sprawdza `access.assertAllowed(contract.operation)` i odmawia po zamknięciu scope. Handler deklaruje tylko potrzebne aliasy. Kompletna wykonywalna kompozycja A/B jest w [communication-fixture](../../tests/communication-fixture.mjs); te same klasy są testowane przez InMemory, rzeczywiste HTTP oraz WebSocket. Minimalny przykład nadal działa bez klienta innego komponentu.

`component.dependencies` opisuje konstrukcyjne zasoby/DAG; `component.outbound` opisuje dozwolone bindingi komunikacji. Brak outbound zachowuje wcześniejszą listę dependencies. Sieć może mieć cykle, ale synchroniczne wzajemne oczekiwanie może wyczerpać deadline/pending; globalny budżet hopów nie jest zastępstwem asynchronicznego projektu przepływu. Nie tworzymy automatycznie N² socketów.

Publiczny v1 obsługuje request/reply. ERROR oznacza błąd zdalnej operacji, nie wynik domenowy; diagnostyka nie trafia do klienta. Brak automatycznego retry, durable delivery, auth i podpisów. Receiver identity pochodzi z przypisanego endpointu; loopback demonstratora nie jest produkcyjnym uwierzytelnieniem. Szczegóły protokołu i transportów: [v1](../../specification/protocol/v1/README.md), [HTTP](../../adapters/node-rpc/README.md), [WS](../../adapters/node-websocket/README.md).
