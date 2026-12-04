# 03. Plan implementacji dla agenta

Stan 2026-12-04: **etapy 0 i 1 zrealizowane lokalnie**, a przyrosty 08/09 przygotowane do review (zależności, komunikacja, rzeczywiste Node HTTP/WS). Zakres, wykonane sprawdzenia i ograniczenia: [raport implementacji](06-implementation.md). Etapy 2–6 pozostają planem.

Aktualizacja kolejności z handoffu: najpierw 1a — refactor plików, następnie po akceptacji 1c — generic operation dependencies (08), potem komunikacja komponentów i realne HTTP/WS (09). Pierwszy lokalny [benchmark po refaktorze](../benchmarks/README.md) mierzy walidację/codec oraz 1/5/10 hopów; nie ma porównywalnego wyniku sprzed zmian. Cloudflare/D1 jest odłożone, a roboczy kod na `feature/cloudflare-runtime` zachowany. Szczegóły kierunku są w [handoffie](handoff/2026-12-03/00-START-HERE.md); aktualny zakres i kolejność review opisuje [ROADMAP](../ROADMAP.md).

## Etap 0 — repo i kontrakty

TypeScript strict, monorepo/workspaces opcjonalnie (propozycja npm), lockfile, lint/typecheck/test, ADR. Zdefiniuj pakiety core, adapters/cloudflare, adapters/in-memory, sdk/browser, examples. Dokumentacja aktualizowana wraz z kodem. Nie migruj starego CMS na tym etapie.

## Etap 1 — minimalny pionowy przepływ

Message envelope i schema validation, ConfigProvider, OperationRegistry, AbstractComponent/Router/Service, AbstractTransport + InMemoryTransport, DatabaseAdapter fake, direct inline response. Publiczna operacja read/write na testowych danych. Test konfiguracji z wyłączonymi modułami. To ma działać bez Redis/Auth/DO/gatewayów. Kryterium: test end-to-end in-memory oraz negatywne testy polityki.

## Etap 2 — Cloudflare runtime i DB

Worker adapter, prywatne RPC, manifest → binding map, typowany Env, lokalny D1 adapter i D1Gateway proxy. Ten sam serwis działa w direct i gateway bez zmiany handlera. Testy z lokalnym runtime Wrangler/Miniflare, bez zdalnego deploymentu. Walidacja operation registry i uprawnień.

## Etap 3 — Security i Auth

CredentialVerifier z testowym issuer, oddzielne Auth i Security, Redis adapter lub fake, JWT z audience/typ/message hash, entrypoint identities, delegacja do Gatewaya, rotacja. Testy podpisów, expired/forged/wrong-audience, próba obejścia routera, deny przy awarii. Brak prawdziwych sekretów w repo.

## Etap 4 — WSS / Egress

Connection DO, registry, client SDK, multiplexing, correlation, heartbeat i reconnect. Egress niezależny logicznie. Test wielu klientów, hibernacja, epoch, izolacja użytkowników, odpowiedź do właściwej sesji. Best-effort najpierw.

## Etap 5 — kolejka i persistence

MessageStore adapter, QueueTransport, trwała idempotencja, retry/DLQ, resume/ACK, deadline i ponowna autoryzacja jobów. Crash tests (przed/po commit, przed ACK, przed wysyłką), duplikaty. RedisGateway i cache opcjonalnie. Test różnic w capabilities adapterów.

## Etap 6 — balancer i pełny mesh

Deterministyczne shardy, limity, adaptive strategy, telemetry, generator manifestu/konfiguracji, dekoratory po stabilizacji kontraktów. Benchmark narzutu RPC, auth i gatewayów, koszty, awarie i throttling. CMS demo dopiero po stabilizacji SDK. Zapisz wyniki, nie prognozy jako pomiary.

## Definition of done każdego etapu

Build, typecheck, unit/integration tests, przykład użycia, opis decyzji i ograniczeń, brak sekretów, brak niejawnych zależności, brak publicznych wewnętrznych endpointów. Jeżeli narzędzi/testów brak, raportuj to zamiast zgadywać.
