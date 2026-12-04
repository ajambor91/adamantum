# Specyfikacja niezależna od języka

Adamantum docelowo definiuje kontrakty umożliwiające współpracę komponentów różnych runtime, regionów i infrastruktur. TypeScript jest pierwszą implementacją referencyjną, a nie definicją standardu. Obecny podzbiór v1 jest prototypem; brak jeszcze pełnej, wersjonowanej specyfikacji interoperacyjności i certyfikowanej zgodności między językami.

## Źródła kontraktów i plan katalogu

Nie kopiujemy istniejących opisów. Do czasu wydzielenia stabilnych kontraktów następujące dokumenty są źródłami projektu:

| Obszar | Istniejące źródło | Docelowy artefakt zgodności |
|---|---|---|
| Message Protocol i adresy | [protocol](../core/protocol/README.md), [ADR-003](../docs/04-decisions.md) | Wersjonowany kontrakt i schematy wiadomości niezależne od typów TS |
| Bezpieczeństwo | [security](../core/security/README.md) | Profile tokenów, canonicalization, podpisy i kryptograficzne wektory testowe |
| Cykl życia | [messaging](../core/messaging/README.md) | Maszyna stanów i semantyka błędów/ACK/retry |
| Konfiguracja | [config](../core/config/README.md) | Walidowany manifest i reguły zależności |
| Capabilities | [transport](../core/transport/README.md), [persistence](../core/persistence/README.md) | Wspólne wymagania i testy zgodności adapterów |
| Zgodność implementacji | [test matrix](../tests/acceptance.md) | Wspólne fixture’y wejść, wyników i odrzuceń dla każdego runtime |

Powstał [schemat publicznego JSON v1](protocol/v1/README.md) i [wektory zgodności](conformance/v1/README.md), sprawdzane niezależnie przez Ajv i codec Core. Wektory kryptograficzne nie zostały jeszcze utworzone. W szczególności walidacja JSON w etapie 1 nie jest standardem kanonikalizacji ani podpisu. Przed kolejnymi implementacjami trzeba ustalić reprezentację liczb/czasu, kodowanie, wersjonowanie, scope podpisów i semantykę błędów, a następnie utrwalić je w fixture’ach niezależnych od TS.

## Kierunek architektury

Planowane runtime: TypeScript, Java/Quarkus/GraalVM, Python i C#/.NET/Native AOT. Potencjalne adaptery obejmują Kafka, RabbitMQ, NATS, Redis Streams i Cloudflare Queues; HTTP, gRPC, WebSocket, Cloudflare RPC i InProcess; PostgreSQL, MariaDB, MongoDB, Redis, D1 i SQLite. Platformy obejmują Cloudflare, Kubernetes, Docker, Proxmox i infrastrukturę on-premise.

To kierunek rozwoju, nie deklaracja obsługi tych technologii. Nie implementujemy dodatkowych języków ani kompletnej listy adapterów w obecnym zadaniu. Minimalna aplikacja nadal nie wymaga brokera, Auth, Redis, Gateway ani klastra. Moduły, adaptery, autoryzację i ścieżki danych wybiera zaufana konfiguracja; wiadomość klienta nie może osłabić tej polityki. Publiczne API zachowuje idiomatyczne dziedziczenie w danym języku, a kontrakty transportu i infrastruktury pozostają komponowane.

Aktualizacja API 0.2: infrastruktura jest przekazywana jako trzeci argument handlera przez nazwane zależności operacji; context.database i dataAccess/database usunięto. [Migracja i scope](../core/dependencies/README.md). Envelope v1 zachowany.
