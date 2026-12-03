# Struktura kodu po refaktorze 1a

Publiczne importy `@adamantum/core` i `@adamantum/in-memory` pozostają bez zmian. `index.ts` zawiera wyłącznie statyczne re-eksporty. Wewnętrzne moduły importują nazwane pliki bezpośrednio, z rozszerzeniem `.js` wymaganym przez ESM. Nie edytujemy build output ani nie publikujemy dodatkowych subpath exports.

| Moduł | Implementacja |
|---|---|
| `core/protocol` | JsonValue, Schema, FrameworkError, RuntimePrimitives, MessageLimits; powiązane DTO koperty w Message.ts; walidacja w validation.ts; createResponse osobno |
| `core/config` | ConfigProvider, ComponentConfig, OperationPolicy, ModuleConfig, FrameworkConfig; prywatne dla pakietu helpery validation.ts |
| `core/messaging` | OperationRegistry, MessageDispatcher, RouterDispatcher i ServiceDispatcher osobno; współdzielone kontrole w validation.ts |
| `core/service` | AbstractService, RequestContext, OperationDefinition i wewnętrzny RegisteredHandler |
| `core/runtime`, `routing`, `persistence`, `transport` | Nazwane klasy AbstractComponent/Router/DatabaseAdapter/Transport oraz małe kontrakty capabilities i endpointu |
| `adapters/in-memory/src` | InMemoryTransport, FakeDatabaseAdapter, databaseOperation, createInMemoryRuntime; prywatne helpery configuration.ts |
| `examples/minimal/src` | RecordService, IngressRouter, minimalManifest, schemas i createMinimalApp |

Małe, ściśle związane typy pozostają razem (np. pola koperty); nie powstała klasa dla każdego helpera. WeakMap handlerów jest prywatny w AbstractService.ts. Wewnętrzny accessor jest importowany przez ServiceDispatcher bezpośrednio i nie jest eksportowany z publicznego entry pointu. Manifesty `package.json` nadal dopuszczają tylko dotychczasowe entry pointy.

`npm run check:barrels` analizuje AST plików źródłowych w core/adapters/examples/sdk, pomija dist/node_modules i nie ma wyjątków. Odrzuca deklaracje, inicjalizację, importy z efektem ubocznym i lokalne eksporty w index.ts. Testy obejmują poprawne i niepoprawne przykłady, pełne repo oraz zgodność eksportów runtime z fixture'ami sprzed refaktoru.

Refactor bazuje na main, bez duplikowania niezatwierdzonego governance z PR #1. Po integracji governance trzeba dodać `barrels.test.mjs` do grupy unit w `scripts/run-tests.mjs` oraz zachować `check:barrels` podczas rozwiązania zmian package.json. Nie osłabiać kompletności grup testów. Checker niezależności core z PR #1 został osobno uruchomiony na tym drzewie: 38 modułów, 125 krawędzi, bez cykli i zależności platformowych. Nie skopiowano jego implementacji do tego PR.

## Zależności i nowe mechanizmy

core/dependencies zawiera osobne klasy Token/Registry/Resolver/Scope oraz Local/Factory providers i małe kontrakty. Resolver jest wewnętrzny, dispatcher nie zna DB. databaseToken jest strategią zakresu należącą do persistence. Ważne DTO, walidatory i stałe nowych modułów mają osobne pliki; istniejące leaf helpers nie wymagają sztucznych klas. Integracja zachowała checker core i przypisała testy barrel do unit.

## Modele, DTO i komunikacja

protocol/messages zawiera po jednej klasie; dto — nazwane wire DTO; constants — ErrorCode, MessageType i wersje profilu; exceptions — hierarchię FrameworkError; validators — JsonValidator i EnvelopeValidator; codecs i factories — codec oraz MessageFactory. Compatibility wrappers zachowują publiczne funkcje walidacji. Config ma walidatory odpowiedzialności zamiast rosnącego validation.ts. communication zawiera OperationContract, OperationClient i CommunicationManager. AST sprawdza nazwę pliku klasy, jedną klasę na moduł i użycie ErrorCode; brak sztucznych klas dla prostych helperów.
