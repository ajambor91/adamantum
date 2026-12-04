# 07. Podsumowanie decyzji, otwarte ADR i granice zmian

## Zachowaj istniejące decyzje

- Framework message-driven, TypeScript jako pierwsza implementacja, platform-independent Core. Klasy abstrakcyjne i dziedziczenie publicznego API, kompozycja strategii, zaufany dispatcher.
- Logiczną klasę, moduł biblioteczny i jednostkę deploymentu rozróżniaj. Moduły mogą działać w jednym procesie lub niezależnie; nie wymuszaj microservice deployment dla małego projektu.
- Ingress Router i Balancer to osobne odpowiedzialności; opcjonalny Egress. Minimalny profil bez Auth/Security, DB gateway, DO, queue i osobnego Egress, tylko jawnie publiczne operacje.
- Auth decyzje, Security podpis i klucze, lokalna weryfikacja w Core. Infrastrukturę izolują opcjonalne Gatewaye, RPC do nich wraca bezpośrednio. Wyjątek Auth → wydzielony Redis security.
- Immutable config snapshot, typed Env, statyczne mapowanie logicznych bindingów, per-request context. Nie ufaj polityce, tożsamości, source/replyTo od klienta. Brak wymaganej funkcji oznacza odmowę lub błąd konfiguracji.
- Common protocol i capabilities, adaptery transportu/persistence, opcjonalne profile. Nie obiecuj exactly-once. Timeout nie oznacza braku skutku ubocznego.

## Najnowsze rozszerzenia kierunku

- Connection Manager pozostaje warstwą obsługi klienta. HTTP/WS jako adaptery, HTTP inline bez DO i stanowego registry, WSS z ownerem, Egress opcjonalny. Nie dodawaj obowiązkowego Network Gateway. To najważniejsza decyzja tego handoffu.
- Framework interoperability: connectory i transformatory zamiast konieczności wymiany istniejących aplikacji. Najpierw standardy i małe piony.
- Interoperacyjność security: identity provider, authorization provider, key provider, trust mapping. Zewnętrzny system nie może osłabić lokalnej polityki.
- Polyglot: TS, Java/Quarkus/GraalVM, C#/.NET, Python, PHP (także SDK dla istniejących CMS). Jedna specyfikacja i wspólne testy.
- Agent-first: wersjonowane Markdown, szablony, instalator/CLI, kontrakty i automatyczna kontrola; przygotowanie na wiele agentów.
- Agents System: niezależny projekt; agent jako klient, komponent lub operator, kontrolowana współpraca development/operations, docelowa federacja. Nie jest obecnym wymaganiem runtime.
- Benchmarki runtime, kosztu i ergonomii agentów jako dowody wartości. Pozycjonowanie: interoperacyjny modularny framework do budowania i łączenia heterogenicznych systemów, nie obietnica przewagi nad istniejącymi produktami.

## Otwarte ADR (do rozstrzygnięcia przed implementacją danej funkcji)

1. Dokładne nazwy klas/protokół adapterów, współdzielony context i reply capability; mapowanie HTTP routes/status/error/cancellation.
2. WSS ownership/session registry, epoch, hibernacja, timeout, reconnect, backpressure, polityka offline/retention.
3. Wire protocol: schema version, canonicalization, cross-language numbers, extensibility i test vectors.
4. Zaufanie: service identities, message-bound proofs, revocation SLA, replay/dedupe, token exchange, ograniczenia delegowania i rotacja kluczy.
5. Semantyka trwałości, idempotencji, ACK, transactional outbox, DLQ i granic transakcji; partial failures.
6. Connector interfaces, capabilities, mapping i error model; kompatybilność wersji zewnętrznych systemów.
7. Kolejność dodatkowych runtime, spec conformance i wersjonowanie Agent Kit/CLI.
8. Federation/placement, partycje, data locality, admission/enrollment, koszt i polityki autonomii agentów.

Nazwy plików i przyszłych pakietów, kolejność implementacji późniejszych adapterów, wybór brokerów, benchmark methodology, CLI UX i enterprise model są rekomendacjami, nie zamrożonymi kontraktami. Podejmuj decyzje odwracalne, dokumentuj istotne zmiany i nie twórz przedwcześnie abstrakcji. Nie zakładaj, że nowe docs zostały już zintegrowane z repo.

## Zakazy i uprawnienia

- Praca w repo `ajambor91/adamantum` według aktualnego AGENTS.md; nie modyfikuj innych repo. Nie merge'uj PR bez zgody, nie pushuj main/release bezpośrednio, nie force-pushuj. Żadne automatyczne deploymenty, publikacje, wydania czy płatne zasoby.
- Zachowaj lokalną pracę i historię użytkownika. Nie używaj destrukcyjnych komend ani nie nadpisuj istniejących instrukcji w repo bez inspekcji.
- Żadnych prawdziwych sekretów, danych klientów czy danych produkcyjnych w fixtures/logach. Brak obejścia auth, lint, testów lub CI dla wygody. Pseudokod nie jest wdrożeniem.
- Nie rozszerzaj samodzielnie granic autonomii agentów. Zmiany produkcji i polityk bezpieczeństwa wymagają kontroli operatora. Autoryzowane środowiska tylko, sandbox dla eksperymentów.

## Źródła stanu repo

- Main tree: https://github.com/ajambor91/adamantum/tree/3e0eff6d97f37bb1b004251ab99f3516cf153dda
- Governance tree: https://github.com/ajambor91/adamantum/tree/96856cd1d462e1497466394fbdaf408171f51958
- Governance PR: https://github.com/ajambor91/adamantum/pull/1
- Istniejący raport: https://github.com/ajambor91/adamantum/blob/main/docs/06-implementation.md

Odczyt remote z 2026-12-03. Handoff nie zawiera nowej implementacji, nie wykonano build/testów ani zmian w GitHub. Stan lokalny oraz aktualność branchy wymagają weryfikacji przez agenta. W przypadku późniejszej zmiany repo nie cofaj pracy, tylko zaktualizuj checkpoint i zastosuj zasady do bieżącego kodu.
