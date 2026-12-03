# 01. Wznowienie pracy i refaktoryzacja struktury

## Zweryfikowany stan zdalny

Odczyt GitHub z 2026-12-03:

| Gałąź | HEAD |
|---|---|
| `main` | `3e0eff6d97f37bb1b004251ab99f3516cf153dda` |
| `release` | `3e0eff6d97f37bb1b004251ab99f3516cf153dda` |
| `chore/repository-governance` | `96856cd1d462e1497466394fbdaf408171f51958` |
| `feature/cloudflare-runtime` | `96856cd1d462e1497466394fbdaf408171f51958` |

Otwarty PR #1: [chore: configure repository governance and verification CI](https://github.com/ajambor91/adamantum/pull/1), z `chore/repository-governance` do `main`. Drzewo commita 96856cd zawiera m.in. `.github/workflows/ci.yml`, `IMPLEMENTATION_STATUS.md`, `ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `specification/README.md`, `scripts/core-independence.mjs` i `scripts/run-tests.mjs`. W obu drzewach źródła nadal znajdują się w dużych plikach `index.ts`. Nie sprawdzono lokalnego worktree ani wyników aktualnego CI. Na chwilę odczytu gałęzie zwrócono z `protected: false`; nie oznacza to upoważnienia do bezpośrednich pushy.

### Etapy 0–1: stan z poprzedniego raportu

npm workspaces: `@adamantum/core`, `@adamantum/in-memory`, `@adamantum/cloudflare`, `@adamantum/browser`, `@adamantum/example-minimal`. Core ES2022, strict TS, bez zależności runtime i typów platformowych. Działający pion: client endpoint → RouterDispatcher → MessageDispatcher → InMemoryTransport → ServiceDispatcher → AbstractService → FakeDatabaseAdapter → RESPONSE/ERROR inline. ConfigProvider i OperationRegistry, kontrolowane entrypointy, izolacja kontekstu, walidacja JSON i polityk. Raport na main podaje 47/47 testów i działający przykład, nie jest to świeżo wykonany pomiar. Cloudflare/browser to nadal placeholdery na main. Brak HTTP/WSS, JWT, D1, realnych gatewayów, trwałości i retry.

## 0. Preflight

- `git status --short --branch`, `git remote -v`, `git worktree list`, `git fetch origin`, `git log --oneline --decorate --all -20`. Sprawdź lokalne zmiany i stan PR #1. Nie usuwaj ani nie nadpisuj pracy użytkownika.
- Jeżeli PR #1 nie jest zintegrowany, nie duplikuj governance. Przygotuj refactor na aktualnym main zgodnie z AGENTS.md albo, po świadomej decyzji właściciela, jako stacked PR bazujący na governance. Nie merge'uj PR #1 samodzielnie. Nie maskuj zależności pomiędzy gałęziami. Nie resetuj istniejącej gałęzi Cloudflare; po integracji odśwież ją w sposób niedestrukcyjny.
- Ustal skrypty na podstawie rzeczywistego package.json. Uruchom `npm ci` zgodnie z lokalną polityką i `npm run check`, `npm run example`; zapisz wersje Node/npm i wynik baseline. Jeżeli środowisko blokuje wykonanie, zapisz błąd i nie przedstawiaj testów jako zaliczonych.
- Sprawdź sekret scanning przed push (pliki i publikowana historia). Nie wypisuj sekretów. Nie publikuj plików .env, credentiali ani prywatnych danych.

## 1. Refactor: jeden istotny typ / klasa w osobnym pliku

Gałąź: `refactor/core-file-structure` (użyj istniejącej, jeśli jest właściwa; nie kasuj jej).

Priorytetowe źródła na main:

| Plik | Zakres do wydzielenia (potwierdź w kodzie) |
|---|---|
| `core/messaging/index.ts` | OperationRegistry, MessageDispatcher, RouterDispatcher, ServiceDispatcher, walidatory/polityki |
| `core/protocol/index.ts` | Message, JsonValue, Schema, FrameworkError, RuntimePrimitives, MessageLimits, walidacja i fabryki |
| `core/config/index.ts` | ConfigProvider, typy manifestu/polityk, walidatory |
| `core/service/index.ts` | AbstractService, context, mechanizm rejestracji operacji |
| `core/routing/index.ts`, `core/runtime/index.ts`, `core/persistence/index.ts`, `core/transport/index.ts` | realne klasy/kontrakty po inspekcji |
| `adapters/in-memory/src/index.ts` | InMemoryTransport, FakeDatabaseAdapter, createInMemoryRuntime |
| `examples/minimal/src/index.ts` | RecordService, IngressRouter, manifest, schematy, createMinimalApp |

`core/index.ts` jest obecnie barrelem eksportów; nie likwiduj go. Źródła są w TS; `index.js` w build output może być prawidłowy. Nie edytuj wygenerowanego JS, nie commituj niepotrzebnych artefaktów.

Przykładowy układ, dopasuj do rzeczywistych typów:

```text
core/messaging/
  index.ts                 # wyłącznie publiczne re-exports
  OperationRegistry.ts
  MessageDispatcher.ts
  RouterDispatcher.ts
  ServiceDispatcher.ts
  validation/...
core/config/
  index.ts
  ConfigProvider.ts
  Manifest.ts
  OperationPolicy.ts
  validation/...
```

Reguły:

- Klasy i ważne kontrakty w nazwanych plikach PascalCase, funkcje/fabryki w nazwanych modułach camelCase. Grupuj małe, ściśle związane typy i prywatne helpery; nie rozbijaj mechanicznie każdego aliasu.
- `index.ts` wyłącznie re-exports publicznego API; nie wrzucaj tam logiki, deklaracji klas ani inicjalizacji. Wewnętrzne importy bezpośrednio z modułów, nie przez własny barrel, aby uniknąć cykli. Utrzymaj używaną konwencję ESM/rozszerzeń i eksportów pakietów.
- Nie poszerzaj publicznego API. Prywatne mechanizmy rejestru handlerów, endpoint factory, mapy bindingów i zaufane konteksty nadal prywatne. Jeśli rozdzielenie wymaga wewnętrznego eksportu, nie re-eksportuj go na granicy pakietu i sprawdź realną granicę `exports`.
- Zachowaj dotychczasowe zachowanie, semantykę błędów, limity, kopie danych, niezmienność konfiguracji i polityki. Nie wprowadzaj nowych wzorców, mechanizmów, zależności ani migracji protokołu w tym PR.
- Aktualizuj ścieżki dokumentacji i importów. Dodaj `docs/CODE_STRUCTURE.md` oraz prostą kontrolę barrel-only dla plików źródłowych `index.ts` (preferuj analizę AST z istniejącym TypeScript; nie skanuj dist/node_modules; jawne, uzasadnione wyjątki). Nie usuwaj testów, nie osłabiaj CI.

## 2. Definition of done

- Dotychczasowy publiczny import/API i przykład działają; porównaj deklaracje/eksporty przed i po.
- Wszystkie wcześniejsze testy zachowane; `npm run check` i `npm run example` uruchomione. Sprawdź niezależność core, cykle importów i kontrolę barrel-only.
- Commit np. `refactor(core): split implementation into focused modules`, push, PR. Jeśli governance nie jest jeszcze zintegrowane, odnotuj zależność.
- Uzupełnij `IMPLEMENTATION_STATUS.md`: faktyczny branch, ostatni istotny commit, co działa, wykonane komendy, liczba testów, ograniczenia i następny krok. Nie wpisuj fikcyjnego SHA własnego commita. Aktualizuj CHANGELOG i dokumenty stosownie do polityki repo.
- Następne zadanie po akceptacji refaktoru: benchmark baseline (06), później HTTP/Cloudflare (02, 06).

## 3. Odporność na koniec sesji agenta

Pracuj w małych jednostkach, które da się zbudować i sprawdzić. Commituj logiczne etapy, pushuj sprawdzony kod zgodnie z AGENTS.md. Zapisuj checkpoint przed przejściem do większego zadania: branch, ostatni commit, stan dirty, ukończone pliki, nieukończone testy, dokładne następne polecenie. Przy małym budżecie tokenów nie rozpoczynaj kolejnego dużego etapu. Nie zostawiaj niedokończonej refaktoryzacji jako gotowej do merge.
