# 04. Rejestr decyzji

## ADR-007 — refactor źródeł przed nowymi mechanizmami (2026-12-03)

Zachowano handoff autora z `doc2` w `docs/handoff/2026-12-03`. Refactor bazuje na aktualnym main `3e0eff6`, bez włączania roboczego Cloudflare. PR governance #1 pozostaje otwarty i nie jest duplikowany ani automatycznie scalany. Porządkowanie plików nie zmienia protokołu, semantyki walidacji ani publicznych eksportów pakietów. Klasy i ważne kontrakty mają nazwane moduły; małe, wspólne kontrakty koperty pozostają grupą w Message.ts, helpery walidacji w modułach validation.ts. Indexy są wyłącznie re-eksportami. WeakMap handlerów pozostaje prywatny w module AbstractService; wewnętrzny accessor nie jest publicznym eksportem pakietu.

Nowa kolejność: najpierw akceptacja struktury, potem osobny refactor zależności (08), następnie komunikacja komponentów i prawdziwe HTTP/WS (09). Projektowy graf konstrukcji pozostaje acykliczny; przyszły graf dozwolonych połączeń może zawierać cykle z ograniczonym budżetem hop/deadline. Connection Manager pozostaje odpowiedzialnością obsługi klientów, Egress opcjonalny; bez obowiązkowego Network Gateway. Szczegóły przyszłych kontraktów i kryptografii pozostają propozycjami handoffu, bez implementacji w tym PR.

## Ustalone przez autora projektu

- TypeScript; klasy abstrakcyjne i dziedziczenie API frameworka.
- Pierwszy Router/Load Balancer, możliwość aktywacji dodatkowych DO; osobny Egress.
- Auth odpowiada za decyzje, Security za JWT i klucze; Gateway może weryfikować JWT lokalnie.
- RedisGateway / D1Gateway jako opcjonalni pośrednicy, bezpośredni Redis dla Auth; infrastrukturalne RPC zwraca wynik do callera.
- Wspólny format wiadomości, transport i persistence jako adaptery, Env per komponent.
- Możliwość wyłączenia modułów i ścieżka minimalna bez Auth/Gatewaya; wybór według konfiguracji operacji.

## Propozycje tej specyfikacji (do zatwierdzenia)

- Immutable ConfigProvider per runtime zamiast globalnego mutable singletona.
- JSON i canonical digest, typy tokenów, TTL, dedykowane RPC entrypointy, wąska delegacja; fail-closed i deny by default.
- Oddzielne klasy runtime / adaptery Cloudflare; Core bez importów platformowych.
- Optional GenericGateway, AbstractComponent, deklaratywny manifest, dekoratory po MVP.
- Persistence policies i profile minimal/full; nazwy klas/pól oraz monorepo layout robocze.

## Otwarte ADR

1. Dokładny schemat protokołu (JSON canonicalization, binary codec, versioning).
2. Mechanizm delegacji capability i identity serwisowej dla wspólnych entrypointów; issuer, key rotation, revocation SLA.
3. Dostawca Redis i faktyczne ACL; DB per domain vs współdzielona.
4. Gwarancje dostarczania, retencja MessageStore, transactional outbox, offline clients.
5. Jak daleko konfiguracja dynamiczna vs generated manifest; bezpieczny rollout wersji polityki.
6. Algorytm shardowania i pomiary; opłacalność wielu Workerów wobec lokalnych komponentów.
7. Dokładny zakres MVP, package manager, wybór biblioteki schema/JOSE/decorators, nazwa projektu.

## ADR-001 — zakres i pakiety etapów 0–1 (przyjęte, 2026-12-03)

Wybrano npm workspaces: `core`, `adapters/in-memory`, `adapters/cloudflare`, `sdk/browser`, `examples/minimal`. Core kompiluje się z biblioteką ES2022, bez typów Node/DOM i bez zależności runtime. Integracja in-memory dostarcza zegar i `randomUUID` przez Node, poza core. Strict TypeScript, ESLint i wbudowany `node:test` wystarczają na ten etap; lockfile przypina narzędzia. Testy działają bez izolowania plików w procesach (`--experimental-test-isolation=none`), dzięki czemu raport pokazuje wykonane przypadki również w obecnym środowisku Node 26.

Cloudflare i browser mają jawnie puste pakiety, bez atrap API. CMS, Auth/Security, Gateway, queue, balancer, Egress i MessageStore pozostają poza zakresem. Nie wykonano deploymentu. Odpowiednie flagi `true` i polityki wymagające tych modułów są błędem konfiguracji, również jeśli klient deklaruje słabszą politykę.

## ADR-002 — manifest, Env i polityki (przyjęte, 2026-12-03)

Etap 1 przyjmuje obiekt konfiguracji (np. z manifestu TypeScript); nie wczytuje YAML ani `.env`. `ConfigProvider` waliduje, kopiuje i głęboko zamraża konfigurację, a także zamraża sam provider. Domyślne są jedynie limity i wyłączone flagi modułów. Każda operacja jawnie deklaruje `access`, `signing`, `delivery`, `dataAccess`, `persistence`, `response`, `transport`, `binding`, `allowedCallers`, adres i wersję. Brak deklaracji nie tworzy operacji publicznej. Duplikaty, cykle zależności komponentów, nieznane klucze i odwołania do niezadeklarowanych komponentów są odrzucane.

Klucz rejestru to `(destination, operation, version)`. Router i serwis mają ten sam snapshot konfiguracji; dispatcher sprawdza zgodność z konfiguracją komponentu. Manifest wybiera statyczny binding, a adapter posiada jego rzeczywistą implementację. `dataAccess: direct` wymaga zadeklarowanego identyfikatora zależności i wstrzykniętego adaptera. `none` nie wstrzykuje bazy. Config nie zawiera bindingów ani sekretów; Env każdego komponentu ma własny typ i wymagany schemat. Kontener Env jest zamrożony płytko, żeby nie zamrażać stanu żywych bindingów.

Nie implementujemy jeszcze scalania wielu warstw konfiguracji, generatora manifestu ani dynamicznego rollout. Composition root tworzy nowy provider przy zmianie wersji. Identyfikatory zależności, które nie nazywają komponentów, identyfikują adaptery; wymagane zasoby sprawdza runtime. W etapie 1 nie istnieje globalny kontener DI ani globalny kontekst użytkownika.

## ADR-003 — protokół i granica wykonania (przyjęte, 2026-12-03)

Implementowany podzbiór v1 obejmuje `REQUEST`, `RESPONSE`, `ERROR`, JSON `schemaVersion: 1`, czasy jako całkowite milisekundy Unix oraz `routing.operationVersion`. Nieznane typy/wersje/pola, klucze `__proto__`, `constructor`, `prototype`, obiekty niebędące JSON, gettery, cykle, zbyt duże lub głębokie dane są odrzucane. Domyślne limity: 64 KiB, głębokość 32, 16 hopów i czas życia 60 s. Konfiguracja może zmieniać je w walidowanych granicach; adaptery i schematy domenowe mogą stosować węższe limity.

W tym etapie nie przyjmujemy sekcji security ani tokenów. Nie wykonujemy digestów, podpisów ani kanonikalizacji kryptograficznej. Pełny schemat bezpieczeństwa pozostaje otwarty do etapu 3. Zwykła walidacja JSON nie jest implementacją RFC 8785.

`AbstractService` rejestruje handlery w prywatnym rejestrze modułu. `ServiceDispatcher` przechwytuje zatwierdzony zestaw podczas startu. Endpoint stanowi zamknięcie z jedną metodą `dispatch`, a nie publiczna metoda klasy potomnej; przesłane nazwy nie są używane do dynamicznego wywoływania metod. Adapter przypisuje tożsamość callera; odbiorca zawsze ponownie sprawdza politykę. Ingress nadpisuje `source`, `replyTo`, trace, attempt i liczbę hopów. Nie udostępnia adresów systemu i gatewayów przez publiczny rejestr.

Błędna koperta odrzuca wywołanie przez `FrameworkError`. Błąd poprawnej koperty po lookup zwraca skorelowane `ERROR` ze stałym komunikatem. Wyjątki handlera i błędy jego wyjścia dają `INTERNAL_ERROR`; treść wyjątku nie trafia do klienta ani logów. Kontekst jest osobny i immutable dla każdego wywołania. Nie ma domyślnego loggera zapisującego payload.

## ADR-004 — wymienność adapterów i gwarancje (przyjęte, 2026-12-03)

Publiczne API wykorzystuje dziedziczenie, infrastruktura kompozycję. `AbstractTransport` deklaruje request/send/durable; runtime odrzuca inline bez request. `InMemoryTransport` kopiuje dane na granicy i posiada zamkniętą mapę bindingów. `send` jest awaited best-effort. Baza udostępnia wyłącznie nazwane, zarejestrowane operacje przez `AbstractDatabaseAdapter.execute`, bez dowolnego SQL lub komend klienta. `FakeDatabaseAdapter` nie jest trwały ani transakcyjny.

Deadline jest sprawdzany przed wykonaniem oraz po zakończeniu oczekiwanej operacji; ten etap nie przerywa już uruchomionego handlera i nie ma mechanizmu rollback. Timeout nie dowodzi braku zapisu. Brak retry, idempotencji trwałej, resume i exactly-once. Nie obiecujemy gwarancji kolejki ani WebSocketu. Kolejny etap implementuje adapter Cloudflare lokalnie i ścieżki D1 direct/gateway z tym samym handlerem.

Wykonane sprawdzenia i aktualne ograniczenia są zapisane w [raporcie implementacji](06-implementation.md).

## ADR-005 — Git, CI i zatwierdzanie wydań (przyjęte, 2026-12-03)

Właściciel wskazał `ajambor91/adamantum` i zezwolił na automatyczne branche, commity, push oraz PR-y. Repozytorium nie miało historii; `main` i `release` zainicjalizowano etapami 0–1. Kolejne zmiany wymagają brancha roboczego i PR do `main`; brak automatycznego merge, bezpośrednich zmian main/release i force push. Wydania, aktualizacje release i tagi wymagają osobnego zatwierdzenia. Kod pozostaje prototypem.

Brak lokalnych poświadczeń Git rozwiązano publikacją przez istniejący konektor GitHub i pobraniem opublikowanych obiektów. Oryginalny lokalny snapshot zachowano pod pomocniczym branchem; identyczność drzew sprawdzono przed przejściem na main. Nie kopiujemy tokenów konektora do shella. Docelowe zabezpieczenia PR/review/statusów opisuje CONTRIBUTING; brak narzędzia administracyjnego nie oznacza, że reguły zostały skonfigurowane.

CI obejmuje lint, strict typecheck, build, rozłączne grupy testów, przykład oraz strukturalną kontrolę niezależności core. Nie uruchamia deploymentu ani publikacji pakietów. IMPLEMENTATION_STATUS przechowuje stan sesji i następny krok, a istniejące docs/core nadal definiują architekturę.

## ADR-006 — kierunek wielojęzykowy (przyjęte, 2026-12-03)

TypeScript jest pierwszą implementacją referencyjną. Docelowo standard ma pozwalać na runtime Java/Quarkus/GraalVM, Python, C#/.NET/Native AOT i hybrydowy mesh. Kierunek adapterów i plan kontraktów zapisano w `specification/README.md`, odsyłając do istniejących specyfikacji. Nie uznajemy typów TS za standard interoperacyjności, nie deklarujemy jeszcze zgodności wielojęzykowej i nie implementujemy dodatkowych runtime w tym zadaniu. Brak stabilizacji schematów i kryptograficznych wektorów testowych pozostaje jawnym ograniczeniem.

## ADR-008 — jawne zależności operacji (2026-12-04)

Przygotowano integrację #1/#3 w PR #4 (bez merge main). Zadanie 08 bazuje na tej zależności zgodnie z poleceniem właściciela. API 0.2 usuwa specjalny dostęp DB z context/dispatchera i dataAccess/database z manifestu. Kod określa tokeny, manifest przypisuje scope/binding, registry dostarcza implementacje. Provider local lub factory; dokładna zgodność aliasów i tokenów, capabilities i dozwolone operacje są egzekwowane. Cleanup po każdym przebiegu, brak automatycznych retry. Token/scope strategy to zaufany kod, nie sandbox. Envelope nie zmieniono. Generic metadata i operacyjny graf połączeń nie są pełnym kontenerem DI.

## ADR-009 — modele i komunikacja v1 (2026-12-04)

Modele Request/Response/ErrorMessage dziedziczą po AbstractMessage i przechowują immutable DTO. Nazwy RequestMessage/ResponseMessage istniejącego publicznego API nadal oznaczają wire DTO; klasy eksportowane są jako Request/Response, aby nie złamać typowanych plain objects. MessageFactory tworzy metadane; JsonMessageCodec obsługuje JSON tekst, a transport odpowiada za ograniczone UTF-8 bytes. ParseJson nadal odrzuca instancje klas. Typ/korelacja/adresowanie/unknown-fields profilu v1 pozostają bez zmian. Kryptograficzny profil z handoff09 jest projektem, bez security fields i podpisów w obecnym v1.

CommunicationManager jest lokalnym koordynatorem runtime; handler dostaje wyłącznie OperationClient przez strategię zależności. Kontrakt wiąże schematy i logiczną operację. Nowy messageId, wspólny trace, zawężony deadline i zwiększany hopCount. Każdy odbiorca sprawdza własną politykę. Opcjonalne component.outbound oddziela dopuszczone połączenia od konstrukcyjnego DAG dependencies; bez outbound zachowano dotychczasowe deklaracje. Sieciowe połączenia mogą mieć cykle, wykonanie musi respektować globalny budżet.

Wydzielono znaczące walidatory JSON/envelope/config w klasy, kody i typy wire w domenowe constants oraz pochodne FrameworkError. Diagnostyka wewnętrzna nie trafia do klienta. AST pilnuje nazw/własności klas, barrel-only i semantycznych kodów błędów; leaf helpers pozostają funkcjami. ESLint builtin paths są dokładnymi nazwami, aby lokalny folder constants nie był mylony z Node constants; zakaz platform i niezależna kontrola grafu pozostają aktywne.

## ADR-010 — pierwszy prawdziwy transport HTTP (2026-12-04)

@adamantum/node-rpc jest osobnym adapterem Node. Profil dopuszcza wyłącznie statyczne 127.0.0.1, bez publicznych listenerów i deklaracji produkcyjnej tożsamości. Stały receiver jest przypisany przez composition root; header/source nie wybiera callera. Dwa lokalne listenery i niezależne config/runtime komponentów A/B przechodzą rzeczywiste E2E. Bound UTF-8 bytes, pending, timeout, response correlation i cleanup; bez retry. Wymaga uprawnienia listen — sandbox odmówił EPERM, po autoryzowanym uruchomieniu lokalnych testów komplet 75 testów przeszedł. HTTPstatus oddzielono od ERROR koperty; szczegóły w README adaptera.


## ADR-011 — wewnętrzny WebSocket i ograniczone zasoby (2026-12-04)

Osobny pakiet Node używa przypiętej biblioteki ws, bez zależności Core od Node/DOM/ws. Peer jest transportem request/reply w obu kierunkach; incoming dispatcher nie korzysta z outgoing pending map. Receiver/caller są przypisane przez zaufany composition root, a publiczny source nie nadaje uprawnień. Profil nasłuchuje wyłącznie na 127.0.0.1 i odrzuca browser Origin. Loopback jest ograniczeniem demonstratora, nie produkcyjną tożsamością; multi-host wymaga oddzielnego uwierzytelnionego profilu.

Pending ma cap, deadline, unikalne ID i cleanup. Reply sprawdza adresy/operację/wersję/korelację; niezamówiony lub późny nie kończy innego requestu. Frame bytes, UTF-8, incoming concurrency, bufor wysyłki i liczba peerów są ograniczone. Globalny limiter pracy utrzymuje permit po disconnect do zakończenia handlera, aby churn połączeń nie omijał limitu. Heartbeat wykrywa niemy peer. Reconnect jest jawny, z ograniczonym backoff, i zwraca nową capability do ponownego wstrzyknięcia przez root. Nigdy nie odtwarza pending wywołań; timeout/disconnect nie cofa efektów. Testy używają rzeczywistych listenerów i tych samych handlerów co InMemory/HTTP.

## ADR-012 — publiczny profil v1 i pomiary (2026-12-04)

Wyodrębniono normatywny schemat faktycznie obsługiwanego publicznego JSON v1 oraz językowo neutralne valid/invalid/UTF-8 fixtures w specification. Ajv jest zależnością testową, nie Core. Schema waliduje strukturę; relacje czasu, bytes/depth/hop, ACL i korelację egzekwuje runtime. Dodanie security/causation/nowych typów wymaga jawnego profilu lub wersji. Nie zmieniono legacy JSON.parse ani semantyki duplicate keys; nie przedstawiamy JSON.stringify jako JCS.

Projekt secured JSON pozostaje otwartą decyzją etapu Security: chroniona projekcja header+routing+payload, RFC8785 JCS, detached JWS z przypiętym alg/kid/typ, oddzielny authorization JWT związany z digest/issuer/audience/scope i weryfikowanym callerem. Szczegóły i nierozstrzygnięty model podpisującego opisuje handoff09 §6. Brak implementacji, kluczy, podpisów i kryptograficznych wektorów w obecnym v1; chronione polityki pozostają fail-closed. Nie wybieramy samodzielnie modelu issuera ani własnych prymitywów.

Pierwszy benchmark po refaktorze oddziela raw-domain, walidację/kopie, codec i pełne ścieżki InMemory 1/5/10 hopów. Mierzy 3 wielkości payload, 2 poziomy concurrency, percentyle/throughput/CPU/RSS/heap i osobny sampling alokacji V8. Raw-domain nie ma równoważnych gwarancji; heap delta nie jest sumą alokacji. Wyniki przechowują fingerprint źródeł i metodę, bez produkcyjnych prognoz, CI threshold ani twierdzenia o regresji wobec nieistniejącego baseline sprzed zmian.
