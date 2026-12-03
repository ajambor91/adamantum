# 06. Roadmap, benchmarki i Definition of Done

Kolejność poniżej rozszerza istniejący roadmap 0–6, nie zastępuje go mechanicznie. Szczegóły etapów uzgodnij z aktualnym kodem i zapisuj w `ROADMAP.md`, `docs/03-roadmap.md` oraz `IMPLEMENTATION_STATUS.md`. Każdy etap osobny, niewielki PR; nie rozpoczynaj etapów zależnych bez stabilnej podstawy.

| Kolejność | Zakres | Bramka |
|---|---|---|
| 0–1 | Istniejący TS/in-memory core | Potwierdź aktualne testy, nie implementuj od nowa |
| 1a | Refactor źródeł i governance | Publiczne API i testy zachowane, review PR |
| 1b | Benchmark baseline i stabilizacja spec v1 | Powtarzalny raport, conformance fixtures |
| 2a | HTTP inline i lokalny Cloudflare Worker runtime | Ten sam handler, bez DO/Egress, lokalne testy |
| 2b | Private RPC, binding map, D1 direct i Gateway | Ten sam handler direct/proxy, negatywne testy |
| 3 | Auth, Security Core, test issuer, Redis fake/adapter | Token, ACL, replay/delegacja, fail closed |
| 3a | OIDC i pierwszy zewnętrzny policy adapter | Jawna domena zaufania i mapping |
| 4 | WSS owner/CM, registry, SDK, Egress | Izolacja, correlation, reconnect, hibernacja |
| 5 | Queue, MessageStore, durable job/status, idempotencja, retry/DLQ | Crash tests i uczciwe guarantees |
| 6 | Balancer, discovery, telemetry, generator manifestu | Limity, shardy, chaos/benchmark, rollback |
| 7 | REST/OpenAPI i jeden connector Dapr/Moleculer | Integracja istniejącej aplikacji w obie strony |
| 8 | Drugi runtime i conformance, później Java/C#/Python/PHP | Cross-language E2E i porównanie wydajności |
| 9 | Agents System E2E i federacja hybrydowa | Dwa węzły, controlled remediation i audyt |

Agent Kit v0 (Markdown, templates zgodne z API, schematy) może powstać po 1a niezależnie od późniejszych etapów, na oddzielnym branchu. CLI i rozbudowa kit iteracyjnie, dopiero gdy powtarzalne użycie daje wartość. Kolejność 3a, 7–9 pozostaje propozycją i może zależeć od pierwszego demonstratora. Nie buduj control plane/marketplace/enterprise przed dowodem wartości Core.

## Benchmark runtime: baseline przed nowymi warstwami

Benchmarki nie są testami jednostkowymi ani arbitralnym celem marketingowym. Mierzą marginalny narzut, koszty, ograniczenia i wartość modularności. Zacznij po refactorze; nie publikuj wyników, których nie uzyskano. Jeśli baseline sprzed refaktoru możliwy bez zmiany kodu, zapisz go dla porównania.

| ID | Wariant |
|---|---|
| B0 | Bezpośrednie wywołanie tej samej logiki domenowej z równoważną walidacją i kopiowaniem danych, jeśli porównujemy narzut frameworka |
| B1 | In-memory Router/Service/Dispatcher, public inline |
| B2 | B1 + direct database adapter; osobno fake i rzeczywista baza |
| B3 | B2 + gateway RPC; ta sama operacja, baza i dane |
| B4 | Chronione żądanie z Auth/Security, lokalna weryfikacja; baseline z równoważnym bezpieczeństwem |
| B5 | Async/queue, Egress, trwałość; mierz end-to-end do wyniku, nie tylko czas enqueue |
| B6 | Distributed: różne runtime, cloud/edge/on-prem i connector; osobne testy sieci |

B0–B2 można zmierzyć teraz tylko w zakresie istniejących mechanizmów. B3–B6 dopiero po implementacji. Dla B0 podaj osobno raw call i feature-equivalent baseline; nie porównuj braku security do pełnej autoryzacji jako czystego narzutu routingu.

### Metryki i metoda

- Throughput przy różnych poziomach współbieżności, p50/p95/p99 (p99.9 tylko gdy wystarczająca próbka), error/timeout rate, queue lag, CPU time, RSS/heap i alokacje, rozmiar danych/overhead serializacji, cold/warm startup.
- Różne payloady w dozwolonych limitach; identyczna operacja, środowisko, zbiór danych i wymagane gwarancje. Warmup JIT, osobne cold start, kilka powtórzeń, mediana i rozrzut. Zapisuj sprzęt, OS, runtime/SDK, commit, config, command, timestamp i obciążenie tła. Nie mieszaj wydajności lokalnego fake z prawdziwym DB.
- W sieci: opóźnienie i awarie, load shedding, backpressure, ograniczenia retry, timeout po side effect, recovery i piki kosztów. Przy trwałych mechanizmach fault injection przed/po commit, przed ACK, przed wysyłką.
- Raport CSV/JSON surowych pomiarów i Markdown z metodą, ograniczeniami i wnioskami. Skrypty w `benchmarks/` lub obecnym layoutcie. CI uruchamia smoke/functional, regresja wydajności na kontrolowanym runnerze; nie blokuj merge losowym progiem na współdzielonym runnerze.
- Porównania TS vs Java JVM/native, C# JIT/AOT, Python i PHP dopiero gdy profile rzeczywiście równoważne. Benchmark cold start nie jest dowodem lepszego throughput.

### Ekonomia

Hipoteza: niezależne skalowanie i aktywacja na żądanie mogą obniżyć koszty, szczególnie przy nierównym obciążeniu komponentów. Dodatkowe RPC, kolejki, storage, egress, crypto, rejestry i monitoring mogą koszt zwiększyć. Mierz koszt na milion zakończonych operacji, nie milion requestów wejściowych. Uwzględnij koszty stałe, opłaty platformy i brokera, DO czas aktywności, DB/Redis, transfer, retry oraz pracę operacyjną. Cenniki weryfikuj na datę pomiaru u dostawcy. Nie traktuj wcześniejszych szacunków Cloudflare jako bieżących cen ani benchmarku. Cost-aware placement dopiero na podstawie danych; respektuj SLA, affinity, data sovereignty i dozwolone regiony.

## Demonstratory wartości

1. Jeden kod handlera uruchomiony in-memory i w Cloudflare HTTP, potem WSS i D1 direct/proxy.
2. Aplikacja z istniejącym REST/Dapr/Moleculer i nowym komponentem Adamantum; migracja operacji bez zmiany konsumenta.
3. Ta sama usługa w dwóch obsługiwanych runtime z testami cross-language.
4. Agents System: deterministyczny alert → task → PR → review/test → staging → zatwierdzenie → pomiar skutku. Nie wymaga globalnej skali.

## Wspólna Definition of Done

- Build/lint/strict typecheck, unit/integration i testy negatywne właściwe dla etapu, działający przykład, brak platformowych importów w Core i niejawnych zależności.
- API/manifest/spec/ADR/acceptance aktualne; nowy mechanizm ma przykład i rzeczywistą implementację lub jawnie oznaczony placeholder. Nie osłabiaj walidacji ani testów.
- Security review, scan sekretów, żadnych publicznych wewnętrznych endpointów, brak deploymentu/publikacji bez zgody.
- Raport faktycznie wykonanych poleceń, wyników, blockerów, SHA, branch i dokładnego następnego kroku. PR do review, bez automatycznego merge.
