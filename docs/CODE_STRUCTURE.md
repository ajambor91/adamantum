# Struktura kodu

`index.ts` zawiera wyłącznie statyczne re-eksporty publicznego API. Importy wewnętrzne prowadzą do nazwanych modułów z rozszerzeniem `.js` (ESM). Pakiety eksportują wyłącznie entry pointy zadeklarowane w package.json; resolver, scope i dostęp do rejestru handlerów pozostają wewnętrzne. Build output nie jest źródłem do edycji.

| Moduł | Odpowiedzialność |
|---|---|
| `core/protocol/messages` | Immutable modele AbstractMessage, RequestMessage, ResponseMessage, ErrorMessage |
| `core/protocol/dto` | Oddzielne serializowalne DTO header/routing/payload/transit/envelope |
| `core/protocol/factories`, `codecs` | MessageFactory oraz AbstractMessageCodec/JsonMessageCodec; jawne przejście model ↔ DTO |
| `core/protocol/validators` | JsonValidator, EnvelopeValidator i małe leaf helpers; compatibility wrappers w validation.ts |
| `core/protocol/constants`, `exceptions` | Typy/wersje/pola/adresowanie/kody/bezpieczne komunikaty/limity oraz wyspecjalizowane FrameworkError |
| `core/config/validators` | Osobne walidatory komponentów, grafu, polityk, modułów i limitów; immutable ConfigProvider |
| `core/dependencies` | Token, deklaracja, Registry, Resolver, Scope, local/factory providers i lifecycle lease |
| `core/communication` | OperationContract, ograniczony OperationClient i lokalny CommunicationManager |
| `core/messaging`, `service` | Kontrolowane dispatchery/rejestr operacji, AbstractService i metadane RequestContext |
| `core/persistence`, `transport`, `runtime`, `routing` | Abstrakcyjne API i kontrakty; databaseToken egzekwuje scope DB |
| `adapters/in-memory/src` | Wymienne implementacje transportu/bazy i composition root |
| `adapters/node-rpc/src` | HTTP receiver/transport, immutable config i walidacja loopback endpointu |
| `adapters/node-websocket/src` | Peer/server, pending registry, admission limiter, immutable config i loopback address |
| `examples/minimal/src` | Osobne serwis/router, schematy, manifest i composition root aplikacji |
| `specification/protocol`, `conformance` | Językowo neutralny profil v1, JSON Schema i wektory zgodności |
| `benchmarks` | Powtarzalny skrypt pomiarów i surowe lokalne wyniki |

Każda istotna klasa, DTO, interfejs, typ lub enum ma nazwany plik. Małe nierozerwalne kontrakty mogą pozostać razem. Katalogi odpowiedzialności powstają wraz z implementacją. Nie tworzymy pustych katalogów ani klas wyłącznie dla opakowania funkcji. Dziedziczenie dotyczy API frameworka; transport, konfiguracja i persistence są komponowane. Strategy tokena zakresuje dostarczoną implementację; Factory tworzy wiadomości i zależności request-scoped. Builder/Transformer dodajemy dopiero przy wykazanej potrzebie.

Współdzielone wartości semantyczne należą do domeny: ProtocolFields/MessageType/ProtocolVersion/ErrorCode/AddressScheme/MessageLimitBounds/SafeErrorMessages w protokole, OperationPolicyValues w config, defaults w adapterach. Preferujemy runtime obiekty `as const` i typy wyprowadzone z wartości. Lokalne niepowtarzane literały nie wymagają mechanicznego wydzielania.

FrameworkError i jego podklasy przechowują diagnostykę wewnętrzną. Stały bezpieczny komunikat wire wybiera kod błędu; nie kopiujemy tekstu wyjątku adaptera lub handlera. parseJson nadal odrzuca instancje klas. Handler otrzymuje wyłącznie zamknięty kontener scoped deps, nigdy globalny rejestr/Env/bindingi. Snapshot konfiguracji nie oznacza zamrażania żywych połączeń; fasady egzekwują zakres i wygaśnięcie.

## Automatyczne egzekwowanie

`npm run check:barrels` analizuje AST źródeł Core/adapters/examples/sdk: indexy tylko re-exports, najwyżej jedna klasa na moduł, nazwa pliku odpowiada klasie, kody FrameworkError pochodzą ze stałych. Testy obejmują odrzucenia i leaf helpers. Fixture eksportów sprawdza zamierzone publiczne API i brak uprzywilejowanych eksportów; aktualizujemy ją świadomie przy dodatkach API.

ESLint odrzuca importy platform w Core; checker `npm run check:core` niezależnie sprawdza graf importów (także type-only), cykle, escape do adapterów, dynamiczne ładowanie, ambient globals i zależności package/tsconfig. Obecny wynik: 94 moduły, 375 krawędzi. `run-tests.mjs` wymaga pełnego, rozłącznego przypisania testów do grup. Governance z PR #1 oraz AST z PR #3 zachowano wspólnie w PR #4.

Kontrole nie dowodzą semantycznej poprawności kontraktu ani nie stanowią sandboxa dla wrogiego kodu działającego w tym samym procesie. Review sprawdza uzasadnienie abstrakcji, odpowiedzialności, hermetyzację i zakres uprawnień.
