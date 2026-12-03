# 04. Wielojęzykowość i Adamantum Agent Kit

## Jedna specyfikacja, wiele implementacji

TypeScript jest pierwszą referencją, nie definicją protokołu. Utrzymaj istniejące workspaces; nie przenoś teraz całego repo do nowego layoutu. `specification/` jest miejscem normatywnych kontraktów niezależnych od języka; istniejące dokumenty linkuj zamiast duplikować. Zmiany spec wymagają ADR, wersjonowania i testów zgodności.

| Runtime docelowy | Profil |
|---|---|
| TypeScript / Node / Cloudflare Workers | Referencja, HTTP/WSS, edge i lokalny runtime |
| Java / Quarkus / GraalVM | JVM i native po pomiarach, enterprise |
| C# / .NET / Native AOT | Enterprise, .NET bridge, test ograniczeń AOT |
| Python / asyncio | AI i data processing, zależności platformowe w adapterach |
| PHP / CLI / PHP-FPM / FrankenPHP | Najpierw client SDK, integracje Symfony/Laravel/CMS, potem worker runtime |

Nie zakładaj, że PHP-FPM obsłuży trwałego workera lub socket w taki sam sposób jak PHP CLI/FrankenPHP. Izoluj stan requestów w długowiecznych procesach. Każdy język może korzystać z idiomatycznego DI, dekoratorów/atrybutów/annotations, ale nie zmienia semantyki kontraktów. Wspólny format JSON v1; binary codec/MessagePack opcjonalnie po conformance.

Normatywna spec: typy wiadomości i wersje, identyfikatory i adresowanie, Unicode i liczby JSON, limity, routing/correlation/error, timeout/deadline/hop, konfiguracja i capabilities, security claims/canonical bytes/digest/signatures, kompatybilność. Obecny v1 ma REQUEST/RESPONSE/ERROR i public inline; EVENT/ACK/CONTROL/CANCEL i trwałość to osobne przyrosty. Ustal bezpieczne reprezentacje liczb między JS/PHP/Java i reject niejednoznacznego wejścia. RFC 8785 lub inny wybrany standard canonicalizacji musi mieć test vectors; zwykły JSON stringify nie jest podpisywaniem kanonicznym.

Conformance suite: golden envelopes, valid/invalid fixtures, expected errors, limits, same canonical digest/signature test keys, mapping wersji i cross-language request/response. Tylko implementacja przechodząca odpowiednie testy może deklarować profil capabilities. Nie deklaruj pełnej zgodności, gdy SDK jest wyłącznie klientem.

Transporty docelowe: in-memory, HTTP/gRPC, private Cloudflare RPC, WSS, Kafka, RabbitMQ, NATS, Redis Streams, Cloudflare Queues, Unix socket. Platformowy RPC nie jest uniwersalnym wire protocol; cross-provider bridge używa wspólnego formatu na uzgodnionym transporcie. Każdy transport deklaruje gwarancje i limity; konfiguracja je waliduje. Najpierw TS E2E, potem drugi język w małym przykładzie, kolejne po stabilizacji.

## Agent-first: minimalny kontekst i egzekwowane kontrakty

Programista lub agent tworzy komponent, nie cały system. Komponent przyjmuje zweryfikowaną wiadomość, wykonuje własne zadanie, zwraca wynik lub kontrolowany błąd albo wysyła do jawnie zadeklarowanego odbiorcy. Nie zarządza transportem, security i routingiem globalnym. Zależności i skutki uboczne są jawne; agent potrzebuje kontraktu, konfiguracji i testów. Wymaga to dyscypliny architektonicznej, nie samego promptu.

Docelowy `agent-kit/` (pierwsza wersja dokumentacyjna dopiero po refactorze):

```text
agent-kit/
  AGENTS.md
  architecture.md
  coding-standards.md
  security-rules.md
  protocol.md
  recipes/create-service.md
  recipes/create-gateway.md
  recipes/create-adapter.md
  recipes/create-connector.md
  recipes/create-router.md
  templates/typescript/...
  validation/acceptance-tests.md
  validation/security-checklist.md
```

Wzorce użycia i pliki manifestu powinny wynikać z realnego API danej wersji. Każdy komponent może mieć własne AGENTS.md/README, schema, manifest i testy. Nie duplikuj normatywnych zasad w każdym folderze; odsyłaj do wersjonowanych dokumentów. Lokalne instrukcje nie mogą osłabiać globalnych reguł bezpieczeństwa. Markdown jest informacją, nie granicą zaufania.

Przykładowy CLI (plan, nie działające polecenia):

```text
adamantum init [--existing-project]
adamantum agent install
adamantum generate service|gateway|adapter|connector|router
adamantum validate
adamantum test
adamantum benchmark
adamantum deploy   # później, wyłącznie po świadomym zatwierdzeniu
```

Installer kopiuje wersjonowane pliki instrukcji, templates i manifesty; oferuje dry-run/diff, nie nadpisuje istniejącego AGENTS.md bez zgody, nie instaluje sekretów i nie wykonuje zdalnych skryptów bez weryfikacji. Wsparcie Claude Code/Codex: wspólny rdzeń instrukcji, cienkie pliki specyficzne dla narzędzia gdy potrzebne. Nie zakładaj, że każdy agent automatycznie czyta wszystkie pliki.

## Równoległa praca i walidacja

Contract-first: agent architekt przygotowuje kontrakty, programiści niezależne branche/worktrees, reviewer odrębne uprawnienia, CI testuje compatibility. Jeden właściciel zmian danego kontraktu; PR przy zmianie publicznego API; nie pozwalaj agentom równolegle modyfikować tego samego worktree. Ewentualne shared tasks mają lease/TTL i idempotentne statusy.

Automatyczne bramki: schema validation, manifest validator, linter granic modułów, contract/negative security tests, test niezależności core, CI. Utrzymuj minimalny przykład łatwy do uruchomienia. Dla każdej nowej funkcji przykład i test negatywny. Nie obiecuj, że agent nie może ominąć testu; zaufane CI, uprawnienia i review mają egzekwować polityki niezależnie od wygenerowanego kodu.

Benchmark ergonomii agentów: porównaj identyczne zadania w Adamantum, NestJS/Quarkus lub prostym baseline, ten sam model i wersja, limit tokenów, podobne instrukcje, kilka powtórzeń, ślepe kryteria akceptacji. Mierz czas, koszt, tokeny, liczbę naruszonych kontraktów, odsetek zadań zaliczonych, poprawki i zakres diff. Nie twierdź, że Agent Kit oszczędza tokeny przed pomiarem.
