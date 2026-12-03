# Adamantum Framework

**Status:** 0.1 · 2026-12-03 · zaimplementowane etapy 0 i 1 (lokalny runtime in-memory).

Modularny framework do budowania aplikacji od jednego procesu po rozproszony mesh. TypeScript jest pierwszą implementacją referencyjną; pierwsza integracja platformowa jest planowana dla Cloudflare Workers. Aplikacja rozszerza klasy bazowe, definiuje operacje i konfigurację. Runtime przejmuje transport, routing, bezpieczeństwo oraz dostęp do infrastruktury w zakresie zaimplementowanych modułów.

Obecna implementacja obsługuje jawnie publiczne operacje, transport w pamięci, fake bazy oraz odpowiedź inline. Pozostałe moduły opisane w specyfikacji są planem kolejnych etapów; wymagające ich konfiguracje są odrzucane. Nie ma implementacji CMS-a ani wdrożenia Cloudflare.

## Uruchomienie lokalne

Wymagany Node.js ≥22.13 i npm. W katalogu głównym:

```sh
npm ci
npm run check
npm run example
```

`check` uruchamia lint, strict typecheck, build i testy. Osobno dostępne są `npm run lint`, `npm run typecheck`, `npm run build`, `npm test`. Przykład zapisuje rekord `{ id: 'one', value: 'Adamantum' }`, odczytuje go i wypisuje oba wyniki. Nie wymaga sekretów ani zewnętrznych usług.

## Pakiety i działające API

| Pakiet | Zakres |
|---|---|
| `@adamantum/core` | Protokół v1, `ConfigProvider`, `OperationRegistry`, `AbstractComponent`, `AbstractRouter`, `AbstractService`, dispatchery oraz kontrakty transportu i bazy |
| `@adamantum/in-memory` | `InMemoryTransport`, `FakeDatabaseAdapter`, rejestracja operacji bazy i lokalne zegar/identyfikatory |
| `@adamantum/example-minimal` | [Przykład read/write](examples/minimal/src/index.ts), osobny od frameworka |
| `@adamantum/cloudflare`, `@adamantum/browser` | Zarezerwowane workspace; bez implementacji i eksportów runtime |

Serwis dziedziczy po `AbstractService` i rejestruje handler przez chronione `defineOperation`, podając wersję oraz schematy wejścia i wyjścia. Schemat implementuje `Schema<T>.parse(unknown): T` i odrzuca błędne dane. Manifest określa pełną politykę każdej operacji. Composition root przekazuje wspólną, immutable konfigurację do routera i serwisu, następnie łączy `ServiceDispatcher.endpoint('ingress')` ze statycznym bindingiem transportu. Klient otrzymuje wyłącznie `RouterDispatcher.clientEndpoint(...).dispatch(...)`.

Runtime wywołuje zarejestrowane handlery poprzez dispatcher poza klasą potomną. Sama instancja serwisu i jej metody biznesowe nie są endpointem. Zaufana tożsamość wywołującego pochodzi z adaptera; `source`, `replyTo` oraz metadane tranzytu klienta są nadpisywane przez ingress. Serwis niezależnie sprawdza lokalną politykę i allowlistę wywołujących.

Szczegóły decyzji: [ADR](docs/04-decisions.md). Zakres, wykonane sprawdzenia i ograniczenia: [raport etapów 0–1](docs/06-implementation.md).

Bieżący branch, ostatni istotny commit i dokładny następny krok: [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). Zasady pracy i ochrony branchy: [CONTRIBUTING.md](CONTRIBUTING.md), historia zmian: [CHANGELOG.md](CHANGELOG.md), plan: [ROADMAP.md](ROADMAP.md). Repozytorium: [ajambor91/adamantum](https://github.com/ajambor91/adamantum).

Docelowo komponenty mogą współpracować w różnych językach i infrastrukturach. Kierunek runtime Java, Python i .NET, adapterów brokerów, baz oraz wdrożeń hybrydowych opisuje [specification/](specification/README.md). Te technologie nie są jeszcze zaimplementowane. Początkowa wersja nie jest produkcyjnie gotowa; nie ma zatwierdzonego wydania ani automatycznego deploymentu.

## Najpierw przeczytaj

Aktualny kierunek i kolejność prac: [handoff](docs/handoff/2026-12-03/00-START-HERE.md). Układ implementacji: [CODE_STRUCTURE](docs/CODE_STRUCTURE.md). Stan wykonania: [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md). Źródłowe `index.ts` są wyłącznie barrelami; publiczne importy pakietów pozostają bez zmian.

1. [Architektura i diagramy](docs/01-architecture.md) — widok całego systemu, trzy rodzaje przepływu.
2. [Profile i konfiguracja](core/config/README.md) — od router → serwis → baza do pełnego mesha.
3. [Protokół wiadomości](core/protocol/README.md) — wspólny kontrakt i granice zaufania.
4. [Bezpieczeństwo](core/security/README.md) — Auth ≠ Security; JWT, poświadczenia serwisowe i delegowanie.
5. [Instrukcje dla agenta](AGENTS.md) i [plan implementacji](docs/03-roadmap.md).

## Mapa Core

| Katalog | Odpowiedzialność |
|---|---|
| `core/config` | Typowana konfiguracja per komponent i środowisko |
| `core/protocol` | Envelope, adresy, typy i semantyka wiadomości |
| `core/messaging` | Dispatch, korelacja i odpowiedzi |
| `core/transport` | Wymienne adaptery RPC, WSS, HTTP, Queue |
| `core/security` | AbstractAuth, AbstractSecurity, weryfikacja lokalna |
| `core/routing` | AbstractRouter, AbstractBalancer |
| `core/service` | AbstractService, AbstractRepository, metadane operacji |
| `core/gateway` | AbstractGateway, GenericGateway, RedisGateway, D1Gateway |
| `core/persistence` | Adaptery bazy, cache oraz zapisu wiadomości |
| `core/runtime` | IoC, lifecycle, rejestry, kolejka, WebSocket |
| `core/observability` | Logi, metryki, tracing |
| `core/adapters/cloudflare` | Integracja z konkretnym runtime |

## Jak korzystać

Zachowaj `AGENTS.md` w katalogu głównym projektu. Dokumenty w `core/` opisują docelowe moduły; sekcje „Implementacja etapów 0–1” wskazują dostępny kod. Uruchamialny manifest znajduje się w przykładzie TypeScript. Przykłady YAML nie są konfiguracją Wranglera i nie są wczytywane przez runtime.

**Przyjęte wymagania:** TypeScript, dziedziczenie klas, opcjonalne moduły, osobny Auth i Security, wspólny protokół, osobna ścieżka odpowiedzi, możliwość bezpośredniej bazy albo Gatewaya. Etap 1 realizuje wariant direct/inline; decyzje implementacyjne i nadal otwarte kwestie opisuje ADR. Brak zmian w zewnętrznych repozytoriach.

Aktualizacja API 0.2: infrastruktura jest przekazywana jako trzeci argument handlera przez nazwane zależności operacji; context.database i dataAccess/database usunięto. [Migracja i scope](core/dependencies/README.md). Envelope v1 zachowany.
