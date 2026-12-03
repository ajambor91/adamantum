# Adamantum Framework

**Status: API 0.2.0, 2026-12-04 — implementacja referencyjna przygotowana do review, bez zatwierdzonego wydania.**

Modularny framework do budowania aplikacji od jednego procesu po rozproszony mesh. Aplikacja rozszerza klasy bazowe i deklaruje operacje oraz zależności; zaufany runtime wybiera adaptery i egzekwuje politykę. TypeScript jest pierwszą implementacją, a kontrakty sieciowe rozwijamy niezależnie od języka.

Działa minimalny przepływ publiczny read/write, typowane zależności operacji, obiektowe wiadomości i scoped klienci komponentów. Te same handlery A/B pracują przez InMemory, rzeczywiste lokalne HTTP i dwukierunkowy WebSocket. Profile sieciowe są ograniczone do loopback. Auth/Security, trwałe kolejki, CMS i wdrożenia nie są zaimplementowane. Rozbudowa Cloudflare pozostaje wstrzymana.

## Uruchomienie lokalne

Node.js ≥22.13 i npm:

```sh
npm ci
npm run check
npm run example
```

`check` obejmuje AST struktury, lint, strict typecheck, niezależność Core, build, wszystkie testy i przykład read/write. Testy HTTP/WS wymagają lokalnych socketów; nie używają usług zewnętrznych. Osobno dostępne są `test:unit`, `test:integration`, `test:e2e`. [Macierz akceptacyjna](tests/acceptance.md) opisuje wykonane scenariusze.

```sh
npm run benchmark
```

[Pomiary](benchmarks/README.md) oddzielają codec/walidację od ścieżek InMemory 1/5/10 hopów. Wyniki są eksploracyjne, bez progu wydajności i deklaracji gotowości produkcyjnej.

## Pakiety i działające API

| Pakiet | Zakres |
|---|---|
| `@adamantum/core` | Konfiguracja, klasy abstrakcyjne komponentów, kontrolowane dispatchery, resolver zależności, modele/DTO/factory/codec v1, kontrakty transportu i bazy |
| `@adamantum/in-memory` | Wymienny transport, fake baza z nazwanymi operacjami, zegar/identyfikatory oraz composition root |
| `@adamantum/node-rpc` | Rzeczywiste HTTP request/reply, statyczne endpointy loopback i ograniczone UTF-8 |
| `@adamantum/node-websocket` | Rzeczywisty kanał full duplex, bounded pending, heartbeat, backpressure i jawny reconnect bez replay |
| `@adamantum/example-minimal` | [Przykład read/write](examples/minimal/src/index.ts), osobny od frameworka |
| `@adamantum/cloudflare`, `@adamantum/browser` | Zarezerwowane workspace; roboczy Cloudflare jest zachowany na osobnym branchu |

Serwis dziedziczy po `AbstractService` i rejestruje handler przez chronione `defineOperation`, podając wersję, schematy oraz tokeny zależności. Handler otrzymuje `(input, context, deps)`; `context` zawiera wyłącznie metadane. Manifest przypisuje aliasom zatwierdzone bindingi, kontrakty i scope, a composition root dostarcza providerów. Dispatcher waliduje wszystkie warstwy i wykonuje cleanup również po błędzie. [Migracja API 0.2](core/dependencies/README.md) usuwa `context.database` i `dataAccess/database` na rzecz `deps`.

Handler nie dostaje globalnego resolvera, pełnego Env, bindingów ani nieograniczonego messengera. `OperationClient` wiąże konkretną operację z rzeczywistymi schematami. `MessageFactory` tworzy metadane i kopertę; `JsonMessageCodec` przekształca modele w plain DTO i odtwarza tylko dozwolone klasy. Klasy są eksportowane jako `Request`, `Response`, `ErrorMessage`; dotychczasowe typy `RequestMessage`/`ResponseMessage` nadal oznaczają DTO.

Runtime wywołuje zarejestrowane handlery poprzez dispatcher poza klasą potomną. Sama instancja serwisu nie jest endpointem RPC. Zaufana tożsamość pochodzi z przypisanego receivera/bindingu, a odbiorca niezależnie sprawdza politykę. Klient nie wybiera bindingu, adaptera ani uprawnień przez envelope. Construction DAG i dozwolone połączenia są rozdzielone; zagnieżdżone wywołania zachowują trace, zawężają deadline i zużywają wspólny budżet hopów.

## Dokumentacja i granice implementacji

- [Aktualny stan, branche i następny krok](IMPLEMENTATION_STATUS.md), [roadmapa](ROADMAP.md), [historia zmian](CHANGELOG.md).
- [Struktura kodu](docs/CODE_STRUCTURE.md), [zasady współpracy](CONTRIBUTING.md), [AGENTS](AGENTS.md), [ADR](docs/04-decisions.md).
- [Zależności](core/dependencies/README.md), [protokół i modele](core/protocol/README.md), [konfiguracja](core/config/README.md).
- [HTTP](adapters/node-rpc/README.md), [WebSocket](adapters/node-websocket/README.md), [testy wspólnego przepływu](tests/communication-fixture.mjs).
- [Normatywny profil JSON v1](specification/protocol/v1/README.md) i [wektory zgodności](specification/conformance/v1/README.md): schemat, poprawne/błędne koperty oraz dokładne przykładowe bajty UTF-8.
- [Handoff](docs/handoff/2026-12-03/00-START-HERE.md), [architektura docelowa](docs/01-architecture.md), [kierunek wielojęzykowy](specification/README.md).

Dokumenty modułów opisują również przyszłe funkcje. YAML i przykładowe szkice nie są konfiguracją Wranglera ani implementacją. [Raport etapów 0–1](docs/06-implementation.md) jest historyczny; bieżący stan opisuje IMPLEMENTATION_STATUS.

Loopback nie zapewnia produkcyjnego uwierzytelnienia. Chronione polityki i nieobsługiwane capabilities są odrzucane na starcie. Obecny v1 nie ma kryptografii, kanonikalizacji, wykrywania powtórzonych kluczy JSON, trwałego doręczenia ani automatycznego retry. Timeout nie cofa wykonanego skutku ubocznego. Nie wykonujemy merge do `main`/`release`, deploymentu ani publikacji pakietów bez osobnego polecenia.
