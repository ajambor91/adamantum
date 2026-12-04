# Acceptance test matrix

## Aktualna weryfikacja — 2026-12-04

`npm run check` wykonano na Node 22.13.0, 24.21.0 i 26.10.0: **90/90 testów**, bez skipped/todo; AST, lint, strict typy (w tym compile-time negative cases), build, niezależność Core i przykład read/write przechodzą. Core: 94 moduły i 375 krawędzi, bez platform i cykli. Testy sieciowe używają rzeczywistych socketów 127.0.0.1 i wymagają pozwolenia listen w sandboxie.

| Zakres | Dowód wykonywalny |
|---|---|
| Minimalny profil, walidacja polityk, config/Env, dispatch i sanitizacja | protocol-config, protocol-review, runtime, runtime-resources, flow-limits |
| Wymienność DB/transport, kopie na granicy, named operations | adapters i runtime |
| Zależności: zero/dwie DB/nie-DB, typy aliasów, contract/provider/binding/caps | dependencies, tests/types/dependencies.ts |
| Odmowa przed efektem, scope expiration, izolacja concurrency, cleanup częściowy i po błędzie | dependencies |
| Modele vs DTO, factory/codec, request/response/error, bezpieczne błędy | communication |
| Client → router → A → B → A → client, niezależne config/runtime | communication-fixture użyte w communication, http-rpc, websocket |
| Globalny trace/deadline/hop, cykliczne dozwolone połączenia i DAG konstrukcji | communication |
| HTTP: path/method/media, fatal UTF-8, bytes, pending, timeout, correlation, immutable limits | http-rpc — rzeczywiste listenery |
| WS: równoczesne oba kierunki, out-of-order, pending/late replies, disconnect/reconnect bez replay | websocket — rzeczywisty kanał |
| WS: wrong sender, malformed/binary/oversize/Origin, heartbeat/backpressure, limit pracy po disconnect | websocket |
| Schemat i niezależny codec, dokładne bajty UTF-8, odrzucenia strukturalne oraz runtime | conformance, specification/conformance/v1 |
| Barrel-only, własność klas, domenowe kody, eksporty API | barrels |
| Transitive/type-only platform imports, escape, cycles, ambient globals i zależności package/tsconfig | core-independence |
| Każdy test w dokładnie jednej grupie CI | test-groups |

`tests/fixtures/core-exports.json` opisuje zamierzone API po dodatkach; pierwotny refactor 1a zachował eksporty, a nowe publiczne mechanizmy dodano jawnie. Uprzywilejowane internals nadal nie są eksportowane.

## Historia i granice

Etapy 0–1: 47 testów; refactor struktury: 51; integracja governance: 60; zadanie 08: 67; modele/komunikacja: 71; HTTP: 75. Bieżące 90 zachowuje scenariusze historyczne, z jawną migracją API 0.2 (context.database → deps). [Historyczny raport](../docs/06-implementation.md) nie zastępuje bieżącego wyniku.

[Benchmark](../benchmarks/README.md) został wykonany lokalnie po refaktorze. Nie jest testem obciążeniowym sieci ani trwałej DB i nie stanowi bramki CI. Brak porównywalnego pomiaru sprzed refaktoru.

## Funkcje odłożone i przyszłe kryteria

| Przyszły obszar | Kryterium przed deklaracją obsługi |
|---|---|
| Security/Auth, TLS/peer identity, JWT/JCS/JWS | Wersjonowany profil i kryptograficzne wektory: issuer/audience/alg/typ, tampering, expiry, replay, delegacja |
| Cloudflare/D1/Gateway | Etap 2 po stabilizacji 08/09; lokalny runtime, ten sam handler direct/gateway, ACL i fail-closed |
| Kliencki WSS/Egress | Sesje/epoch, reconnect na innym node, izolacja użytkowników, odpowiedź do właściwej sesji |
| Kolejki i persistence | At-least-once, trwała idempotencja/outbox, retry/DLQ, crash tests i ponowna autoryzacja |
| Dodatkowe języki | Wspólne normative fixture’y plus testy zgodności danego runtime |

Chronione polityki i nieobsługiwane capabilities nadal są odrzucane. Publiczny JSON v1 zachowuje JSON.parse bez wykrywania duplicate keys; canonical profile wymaga osobnego wyboru wersji i testów. Timeout nie oznacza rollbacku. Brak exactly-once, trwałego WS, publicznego listenera, deploymentu, CMS-a lub produkcyjnej auth.
