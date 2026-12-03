# Configuration Core

## Implementacja etapów 0–1

[`ConfigProvider`](ConfigProvider.ts) przyjmuje manifest obiektowy, waliduje go przy tworzeniu i udostępnia zamrożony snapshot. Wersja, komponenty i pełne polityki operacji są wymagane. Moduły domyślnie wyłączone; ich włączenie oraz polityki późniejszych etapów są obecnie błędem konfiguracji. Walidowane są również duplikaty, cykle komponentów i deklaracje zależności bazy. Działający format pokazuje [`minimalManifest`](../../examples/minimal/src/index.ts). Poniższe warstwy merge i profil full są projektem dalszych etapów.

## Env i konfiguracja

Każdy Router, Balancer, Service, Auth, Security, Gateway i adapter runtime otrzymuje własny typ Env. Env zawiera rzeczywiste bindingi oraz odwołania do sekretów. Config zawiera wyłącznie walidowalne ustawienia, polityki i identyfikatory adapterów; nie serializuje bindingów ani sekretów.

| Warstwa | Przykład |
|---|---|
| Framework defaults | limity wiadomości, timeout, domyślne deny |
| Application manifest | rejestr usług i operacji, profile, uprawnienia |
| Component config | identity, dozwolone zależności, transport, namespace |
| Environment override | dev/staging/prod, endpointy, rozmiary shardów |
| Env bindings/secrets | D1, SERVICE, queue, signing key, Redis credentials |
| Request context | user, trace, correlation, deadline; per request |

Merge: defaults → manifest → component → zaufane environment overrides; sprawdzenie ograniczeń deploymentu na końcu. Nie dopuszczaj override z klienta. Config jest immutable, wersjonowany, walidowany przy starcie (lub pierwszym wywołaniu w serverless). Wygeneruj manifest routingu i kontrakty bindingów z jednego źródła, sprawdź zgodność w CI. Nie pozwól na rozbieżność polityk Routera i Service.

## Singleton?

Rekomendacja: `ConfigProvider` wstrzykiwany przez runtime. Można memoizować znormalizowany immutable config per runtime/isolate i wersja konfiguracji; nie jest to globalny singleton klastra. Nie cache'uj request context, sesji ani instancji obiektu trzymającego bindingi poprzedniego Env. Zmiana wersji i testy muszą pozwalać na ponowne utworzenie konfiguracji. Nie wymagaj .env w produkcji; platforma dostarcza Env.

## Moduły i polityki operacji

Moduł dostępny ≠ moduł wymagany dla operacji. Manifest określa, które moduły istnieją. Operacja określa trasę, authorization (`public`, `authenticated`, `authorized`, `system`), signing, delivery, data access (`none`, `direct`, `gateway`), persistence i odpowiedź (`inline`, `egress`). Domyślnie brak deklaracji dostępu = deny. `public` musi być jawne; nie wymaga JWT użytkownika, ale nie oznacza anonimowego dostępu do wewnętrznych gatewayów.

Routing opiera się o `destination + operation + version` z wiadomości; konfiguracja operacji decyduje o jej ścieżce. Klient nie może przesłać `auth=false`, `database=direct`, `gateway=disabled`, `signing=off` i wymusić ich użycia. Zaufany dispatcher może wybierać w ramach dozwolonej polityki, np. queue dla ciężkich zadań.

Walidacja zależności:

- Authenticated/authorized wymaga skonfigurowanego weryfikatora i odpowiedniego mechanizmu auth; jeśli wymagany podpis, dostępny issuer i verifier. Nie wyłączaj wymagań chronionej operacji w razie awarii.
- `gateway` wymaga bindingu i polityki dostępu; `direct` wymaga lokalnego adaptera i uprawnień deploymentu.
- `queued` wymaga kolejki i polityki retry/idempotencji; `egress` wymaga routingu odpowiedzi; reliable resume wymaga trwałego MessageStore.
- Balancer opcjonalny; bez niego użyj jednego bindingu lub deterministycznego DO. Bez MessageStore dozwolony best-effort, nie gwarancja ponownego dostarczenia.
- Wyłączenie modułu w produkcji musi przejść walidację zależności. Niedostępny moduł wymagany = błąd, nie fallback do trybu mniej bezpiecznego.

Przykłady: [minimal](../../examples/minimal.yaml), [full](../../examples/full-mesh.yaml). Nazwy pól są projektem schematu, do ujednolicenia w etapie 1.

Aktualizacja API 0.2: infrastruktura jest przekazywana jako trzeci argument handlera przez nazwane zależności operacji; context.database i dataAccess/database usunięto. [Migracja i scope](../dependencies/README.md). Envelope v1 zachowany.
