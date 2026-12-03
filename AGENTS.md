# Instrukcje dla agenta implementującego Adamantum

## Handoff i aktualny priorytet

Przeczytaj [handoff 2026-12-03](docs/handoff/2026-12-03/00-START-HERE.md), w szczególności pliki 01, 08 i 09. Najpierw refactor źródeł bez zmian zachowania; po jego akceptacji osobny refactor zależności operacji, potem komunikacja komponentów i realne transporty. Dalsza rozbudowa Cloudflare jest odłożona; istniejący branch zachowaj. Nie mieszaj tych zadań w jednym PR. Bieżące wyniki i dokładny następny krok zapisuj w IMPLEMENTATION_STATUS.md. Do czasu integracji governance stosuj zasady Git przekazane przez właściciela: osobny branch z aktualnego main, Conventional Commits, push i PR bez automatycznego merge, bez bezpośrednich zmian main/release i bez force push.

## Cel i ograniczenia

Implementuj framework TypeScript, nie CMS. CMS jest przyszłą aplikacją referencyjną. Czytaj README, docs i specyfikacje modułów przed zmianami. Dokumenty są projektem; nie przedstawiaj pseudokodu jako działającej implementacji. Nie wdrażaj niczego do chmury, nie modyfikuj zewnętrznych repozytoriów i nie twórz zasobów płatnych bez osobnego polecenia.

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
