# Instrukcje dla agenta implementującego Adamantum

## Handoff i aktualny priorytet

Przeczytaj [handoff 2026-12-03](docs/handoff/2026-12-03/00-START-HERE.md), w szczególności pliki 01, 08 i 09. Najpierw refactor źródeł bez zmian zachowania; po jego akceptacji osobny refactor zależności operacji, potem komunikacja komponentów i realne transporty. Dalsza rozbudowa Cloudflare jest odłożona; istniejący branch zachowaj. Nie mieszaj tych zadań w jednym PR. Bieżące wyniki i dokładny następny krok zapisuj w IMPLEMENTATION_STATUS.md. Do czasu integracji governance stosuj zasady Git przekazane przez właściciela: osobny branch z aktualnego main, Conventional Commits, push i PR bez automatycznego merge, bez bezpośrednich zmian main/release i bez force push.

## Cel i ograniczenia

Implementuj framework, nie CMS. TypeScript jest pierwszą implementacją referencyjną; docelowa specyfikacja jest niezależna od języka. CMS jest przyszłą aplikacją referencyjną. Czytaj README, IMPLEMENTATION_STATUS.md, docs i specyfikacje modułów przed zmianami. Dokumenty opisują również przyszłe funkcje; nie przedstawiaj pseudokodu jako działającej implementacji. Nie wdrażaj niczego do chmury i nie twórz zasobów płatnych bez osobnego polecenia. Zgoda na pracę z Git dotyczy wyłącznie repozytorium https://github.com/ajambor91/adamantum; nie zmieniaj innych repozytoriów.

## Reguły obowiązkowe

- Core niezależny od Cloudflare, Node, Redis SDK i konkretnej bazy; platformowe typy i biblioteki tylko w adapterach/integracjach. Klasy wygodne dla użytkownika mogą być eksportowane z pakietów integracyjnych.
- Dziedziczenie dla publicznego API frameworka; kompozycja dla transportu, konfiguracji, kryptografii, persistence i runtime. Bez wielodziedziczenia, bez zależności cyklicznych.
- Zaufany adapter runtime wywołuje kontrolowany dispatcher. Nie eksportuj niechronionych metod biznesowych klasy potomnej przez RPC; TypeScript nie daje gwarancji `final` w runtime.
- Każdy komponent ma typowany, walidowany Env i immutable Config; nie przechowuj kontekstu requestu ani uprawnień użytkownika w singletonie.
- Moduły opcjonalne. Minimalna aplikacja działa bez Auth, SecurityService, Redis, kolejki, DO, Gateway i osobnego Egress, jeśli skonfigurowano świadomie publiczne operacje oraz transport. Brak modułu wymaganego przez operację = błąd konfiguracji lub odmowa, nigdy cichy bypass.
- Decyzja o auth, adapterze i ścieżce DB należy do zaufanej konfiguracji operacji, nie do klienta. Wiadomość tylko identyfikuje operację; może zawierać preferencje, które nie osłabiają polityki.
- W pełnym profilu tylko Auth ma bezpośredni dostęp do Redis bezpieczeństwa, RedisGateway posiada własny ograniczony dostęp do przestrzeni aplikacyjnych; D1Gateway pośredniczy w dostępie do baz. W profilu direct D1 binding może mieć sam serwis. Auth nie wystawia JWT i nie posiada kluczy podpisujących wystawcy.
- Nie implementuj własnych prymitywów kryptograficznych. Użyj sprawdzonej biblioteki JOSE / Web Crypto w adapterze. Zawsze weryfikuj typ tokenu, algorytm, issuer, audience, exp, zakres i powiązanie z wiadomością.
- Bindingi nie są dynamicznie tworzone na podstawie wiadomości. Mapowanie logical ID → wcześniej zadeklarowany binding. Nie wykonuj dowolnego SQL ani komend Redis otrzymanych od klienta.
- Queue = at-least-once; idempotencja zmian trwałych, retry ograniczone, DLQ. Nie deklaruj exactly-once. Nie obiecuj doręczenia do zamkniętego WebSocketu.
- Nie loguj tokenów, sekretów ani pełnych payloadów domyślnie. Włącz strict TS, runtime validation, testy negatywne, lockfile.

## Kolejność

Realizuj etapy z docs/03-roadmap.md. Na start: kontrakty, in-memory transport, konfiguracja, test minimalnego przepływu. Następnie adaptery Cloudflare, bezpieczeństwo i pełny mesh. Wprowadzaj małe, testowalne zmiany. Nie generuj kilkudziesięciu Workerów zanim zadziała jeden przepływ.

Jeśli wymaganie jest niejednoznaczne, zapisz decyzję i uzasadnienie w docs/04-decisions.md. Dla kwestii blokujących bezpieczeństwo wybierz fail-closed. Zachowaj rozdział kodu frameworka i przykładów. Na końcu każdego etapu podaj testy wykonane, ograniczenia i następny krok. Nie twierdź, że uruchomiłeś testy, których nie uruchomiłeś.

## Git, przegląd i wydania

- Każde nowe zadanie rozpoczynaj na branchu z aktualnego `main`: `feature/*`, `fix/*`, `refactor/*`, `docs/*`, `experiment/*` lub `chore/*`.
- Właściciel zezwolił na automatyczne tworzenie branchy, commity, push i Pull Requesty do `main`. Commituj logiczne jednostki pracy jako Conventional Commits; pushuj również w trakcie większych zadań.
- `main` zawiera zintegrowany kod przechodzący testy; `release` tylko zatwierdzone stabilne wydania. Po inicjalizacji nie pushuj bezpośrednio do tych branchy, nie merge'uj automatycznie PR-ów i nie stosuj force push ani destrukcyjnych zmian historii.
- Zachowuj zmiany użytkownika oraz istniejącą historię. Przy konflikcie lub braku uprawnień zachowaj lokalną pracę i opisz konkretną przeszkodę.
- Przed publikacją sprawdź pliki i publikowaną historię pod kątem sekretów oraz uruchom wymagane sprawdzenia. Nie wypisuj znalezionych wartości sekretów.
- PR opisuje wynik, decyzje architektoniczne, testy, ograniczenia i następny krok. Nie osłabiaj CI lub walidacji, aby uzyskać zielony wynik.
- Stosuj SemVer i aktualizuj CHANGELOG.md. `release` i tagi `vX.Y.Z` zmieniaj wyłącznie po osobnym zatwierdzeniu wydania przez właściciela. Początkowa implementacja nie jest produkcyjnie gotowa.
- Po każdej sesji aktualizuj IMPLEMENTATION_STATUS.md: branch, ostatni istotny commit, działające funkcje, faktycznie wykonane testy, problemy i dokładny następny krok. Nie próbuj umieszczać w commicie jego własnego SHA; wskaż poprzedni istotny commit oraz rolę raportu.
- Nie uruchamiaj automatycznie deploymentu ani publikacji pakietów. Etap 3 rozpoczynaj dopiero po zakończeniu etapu 2.

## Kierunek wielojęzykowy

Kontrakty protokołu, bezpieczeństwa, konfiguracji i capabilities rozwijaj w `specification/`, odsyłając do istniejących specyfikacji zamiast je kopiować. Zachowaj możliwość przyszłych runtime Java/Quarkus/GraalVM, Python, C#/.NET/Native AOT, adapterów brokerów i baz oraz wdrożeń hybrydowych. Obecnie nie implementuj dodatkowych języków ani wszystkich adapterów. Minimalna aplikacja nadal działa w jednym procesie bez infrastruktury rozproszonej.

## Standardy obowiązkowe od 2026-12-04

- Istotne mechanizmy jako hermetyczne klasy; abstrakcje i Strategy/Adapter/Factory/Builder/Transformer tylko z uzasadnieniem. Proste leaf helpers mogą pozostać funkcjami. Nie powiększaj zbiorczych validation.ts; wydzielaj odpowiedzialne walidatory.
- Każda istotna klasa/kontrakt/DTO/enum w nazwanym pliku; małe nierozerwalne kontrakty mogą być grupą. Katalogi odpowiedzialności tworzymy wraz z kodem, bez pustych struktur. Indexy tylko re-exports, importy wewnętrzne bezpośrednie.
- Współdzielone kody/typy/polityki/wersje/limity jako domenowe runtime constants as const z wyprowadzanym typem. Nie wydzielaj mechanicznie każdego literału ani globalnego worka stałych.
- Wyjątki wyspecjalizowane dziedziczą po FrameworkError. Diagnostyka wewnętrzna i bezpieczne komunikaty na wire są rozdzielone; nie loguj wyjątków z sekretami.
- Obiektowe modele wiadomości są oddzielone od plain DTO; factory/codec odpowiada za kopertę. Nie osłabiaj parseJson dla instancji klas.
- Handler dostaje tylko ograniczone deps, nigdy globalny registry/resolver, Env lub bindingi. Zależności i scoped klienci nie są serializowane w envelope.
- PR #1 i #3 integrować tylko na branchu review; main/release bez automatycznego merge. 08 i09 w zależnych, osobnych przyrostach; Cloudflare wstrzymany.


## Punkt wznowienia po implementacji 08/09

Implementacja zależności, modeli/klientów i transportów Node HTTP/WS jest przygotowana w zależnych PR-ach; aktualne numery i dowody znajdują się w IMPLEMENTATION_STATUS.md. Nie implementuj ponownie tych modułów na starym main. Następny krok to review i decyzja właściciela o integracji, z zachowaniem CI i historii. Po stabilizacji modelu planuj wznowienie etapu 2 na zachowanym branchu Cloudflare; Security i późniejsze etapy nadal respektują bramki roadmapy.
