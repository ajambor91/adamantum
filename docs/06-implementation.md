# 06. Implementacja etapów 0 i 1

Stan: 2026-12-03. Dokument odróżnia uruchomiony kod od docelowej architektury opisanej w pozostałych specyfikacjach.

## Etap 0 — repo i kontrakty

Dodano npm workspaces: `@adamantum/core`, `@adamantum/in-memory`, `@adamantum/cloudflare`, `@adamantum/browser` i `@adamantum/example-minimal`. Dwa pakiety przyszłych integracji nie eksportują jeszcze API. Core kompiluje się oddzielnie z ES2022 i bez platformowych typów; ESLint dodatkowo zabrania importów platform i adapterów. Dodano strict TypeScript z `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, build z deklaracjami, lockfile oraz skrypty lint/typecheck/test/example. Kontrakty działającej implementacji są eksportowane przez `core/index.ts`, a decyzje zapisano w ADR-001–004.

Weryfikacja etapu: instalacja z lockfile (`npm ci --offline --ignore-scripts --no-audit --no-fund`), lint, strict typecheck i build. Brak zależności runtime w core. Ograniczenia: pakiety prywatne, bez publikacji; Cloudflare/browser są zarezerwowanymi miejscami. Następny krok etapu 0 był minimalnym przepływem z etapu 1 opisanym poniżej.

## Etap 1 — minimalny pionowy przepływ

Uruchomiony przepływ:

```text
client endpoint → RouterDispatcher → MessageDispatcher → InMemoryTransport
  → ServiceDispatcher → handler AbstractService → FakeDatabaseAdapter
  → skorelowana RESPONSE/ERROR inline
```

`ConfigProvider` waliduje i zamraża manifest. `OperationRegistry` współdzieli jeden snapshot polityk. Router i serwis są rozszerzeniami abstrakcyjnych komponentów z walidowanym Env; transport i baza są wstrzykiwane. Polityka wybiera trasę i dostęp do bazy. Publiczny klient nie może wybierać bindingu, osłabiać autoryzacji lub eksportować metod klasy potomnej. Endpointy mają wyłącznie `dispatch`; fabryki endpointów należą do zaufanego composition root i nie mogą być zdalnie udostępniane.

[`examples/minimal/src/index.ts`](../examples/minimal/src/index.ts) definiuje `RecordService`, `IngressRouter`, manifest oraz publiczne `records.read` i `records.write` na nietrwałych rekordach testowych. Żaden opcjonalny moduł nie jest wymagany. [`run.ts`](../examples/minimal/src/run.ts) wykonuje zapis i odczyt. Przykład nie jest CMS-em.

Testy obejmują:

- E2E publicznego odczytu/zapisu bez Auth, Redis, DO, Gateway, kolejki i Egress; osobny test wymiany transportu oraz bazy bez zmiany handlerów.
- Brak lub niedostępność wymaganej zależności, brak handlera, niezgodność konfiguracji komponentu i rejestru, unsupported capabilities i wymagania późniejszych etapów.
- Nieznane operacje i wersje, próby nadpisania polityki, bezpośrednie wywołanie serwisu przez niedozwolonego callera i podszywanie się przez `source`.
- Strukturę koperty, schematy wejścia/wyjścia, limity rozmiaru UTF-8 i głębokości, deadline/hop limit, cykle, gettery i prototype pollution.
- Niezmienność konfiguracji i niezależność kopii danych, korelację i adresowanie odpowiedzi, sanitizację błędów oraz brak domyślnych logów z sekretem.
- Współbieżne wywołania różnych klientów bez współdzielenia kontekstu requestu; deadline po zapisie bez fałszywej obietnicy rollback.

Weryfikacja etapu: `npm run check` — lint, typecheck, build i **47/47 testów zakończonych sukcesem** — oraz `npm run example`, który zwrócił zgodne wyniki zapisu i odczytu. Wykonano na Node.js 26.10.0 i npm 11.19.1. Polecenia nie uruchamiają żadnych usług zewnętrznych. Macierz zakresu znajduje się w [`tests/acceptance.md`](../tests/acceptance.md).

## Ograniczenia i następny krok

Wspierane są `REQUEST`/`RESPONSE`/`ERROR`, JSON, jawne publiczne operacje, direct delivery, dataAccess none/direct, persistence none i odpowiedź inline. Brak Auth/Security oznacza, że operacje chronione są odrzucane przy konfiguracji. Nie ma kryptografii, tokenów, HTTP/WSS/RPC platformowego, kolejek, Gateway, D1, DI container, trwałej idempotencji ani retry. Schematy domenowe są implementacjami `Schema<T>` podawanymi przez aplikację; framework dodatkowo waliduje zwracany przez nie JSON. Zegar i generator ID są wstrzykiwane przez runtime.

InMemoryTransport i fake bazy nie zapewniają trwałości, transakcji ani exactly-once. Przekroczenie deadline nie przerywa już uruchomionej operacji i nie wycofuje efektów. Nie wykonano testów Cloudflare, JWT, WebSocketów ani crash recovery; te mechanizmy nie są zaimplementowane. Nie wdrożono projektu i nie utworzono zasobów chmurowych.

Następny krok zgodny z roadmapą: **etap 2**, lokalny adapter Worker/runtime, jawna mapa bindingów oraz D1 direct i proxy D1Gateway, z testami lokalnymi bez zdalnego deploymentu. Bezpieczeństwo tokenów pozostaje etapem 3.
