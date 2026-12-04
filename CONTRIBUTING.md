# Rozwój Adamantum

Przed zmianami przeczytaj [AGENTS.md](AGENTS.md), [stan implementacji](IMPLEMENTATION_STATUS.md) i właściwe specyfikacje. Framework jest wczesnym prototypem referencyjnym; nie jest wydaniem produkcyjnym. Nie wdrażaj chmury i nie publikuj pakietów w ramach testów.

## Branche i Pull Requesty

`main` integruje przetestowany kod; `release` wskazuje zatwierdzone wydania. Obecny `release` jest tylko inicjalnym snapshotem etapów 0–1, bez tagu wydania. Każde zadanie rozpoczynaj z aktualnego `main` na branchu `feature/*`, `fix/*`, `refactor/*`, `docs/*`, `experiment/*` lub `chore/*`. Zależne PR-y mogą być integrowane w branchu roboczym z zachowaniem historii; opisuj zależność w PR. Nie merge'uj samodzielnie do chronionych branchy.

Commituj logiczne jednostki zgodnie z Conventional Commits, np. `feat(transport): add bounded peer channel`. Pushuj branche robocze również w trakcie pracy. PR do `main` ma wyjaśniać zachowanie, zakres, decyzje, wyniki testów i ograniczenia. Nie używaj force push i nie usuwaj zmian użytkownika.

Właściciel upoważnił agentów do commitów, pushowania i tworzenia PR-ów w `ajambor91/adamantum`. Jeżeli lokalny Git nie ma poświadczeń, można użyć autoryzowanego konektora GitHub do publikacji commitów i następnie pobrać je przez `git fetch`. Nie kopiuj tokenów z konektora. Zachowaj stare referencje i sprawdź identyczność opublikowanego drzewa przed synchronizacją lokalnego brancha.

## Weryfikacja

```sh
npm ci
npm run check
npm run example
```

CI oddzielnie uruchamia instalację z lockfile, lint, strict typecheck, build, niezależność core, testy jednostkowe, integracyjne i end-to-end oraz minimalny przykład. Wszystkie istniejące testy muszą pozostać przypisane do grupy. Szczegóły zakresu: [macierz akceptacyjna](tests/acceptance.md). Nigdy nie deklaruj testu jako wykonanego na podstawie samego istnienia skryptu lub workflow.

Core nie importuje adapterów, typów platformowych ani SDK infrastruktury. Publiczne API korzysta z dziedziczenia; runtime, transport i persistence są komponowane. Każdy odbiorca egzekwuje zaufaną politykę niezależnie od routera. Nowe zależności przypinaj lockfile; wymagane bindingi deklaruj jawnie. Testuj odrzucenia przed skutkami ubocznymi.

Przed pushem sprawdź diff i publikowaną historię pod kątem sekretów. `.env`, klucze, poświadczenia i lokalne dane narzędzi nie należą do repozytorium. Dopasowanie skanera wymaga oceny; nigdy nie umieszczaj znalezionej wartości w logu lub PR.

## Ochrona branchy — konfiguracja właściciela

Po pierwszym przebiegu CI ustaw oddzielne reguły dla `main` i `release` w Settings → Branches lub Rulesets:

- Wymagany Pull Request, co najmniej jedna akceptacja review i rozwiązane dyskusje.
- Wymagane oba statusy `verify (22.13.0)` oraz `verify (26.10.0)` z workflow `CI`; branch musi być aktualny względem celu.
- Zakazane force push i usuwanie branchy; reguły obejmują administratorów, bez automatycznych wyjątków dla agentów.
- Nie wymagaj linear history, dopóki przyjęty proces dopuszcza zwykłe merge commity zależnych branchy.

Konektor GitHub w tej sesji udostępniał publikację kodu, ale nie zmianę reguł administracyjnych. Przeglądarka administracyjna była niedostępna. **Reguł zdalnych jeszcze nie skonfigurowano**; powyższy opis nie jest dowodem ich włączenia. Agenci stosują zakaz bezpośrednich zmian `main`/`release` niezależnie od stanu zabezpieczeń serwera.

## Wersjonowanie i przekazanie pracy

Stosuj Semantic Versioning. Zmiany zapisuj pod `Unreleased` w [CHANGELOG.md](CHANGELOG.md), z informacją o ewentualnej niekompatybilności. Aktywne pakiety referencyjne mają wersję API `0.2.0`; zarezerwowane workspace zachowują wersję początkową. Nie jest to opublikowane wydanie. Aktualizacja `release` i utworzenie tagu `vX.Y.Z` wymagają odrębnego zatwierdzenia przez właściciela po testach kodu z `main`.

Na koniec sesji aktualizuj [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). ADR i specyfikacje pozostają źródłami decyzji i kontraktów; raport przechowuje tylko rzeczywisty stan oraz następny krok.

## Obowiązkowe standardy implementacji

Stosuj zasady obiektowe i domenowe stałe z AGENTS oraz docs/CODE_STRUCTURE. Kod błędu jest kontraktem wire; diagnostyki nie wolno kopiować do odpowiedzi. Modele wiadomości i DTO są oddzielne. Typowane zależności handlera wymagają runtime walidacji i scope; tokeny są zaufanym kodem. Zmiany API 0.2 (context.database → deps) są jawne w changelog i przewodniku migracji. Przed PR uruchom wszystkie kontrole struktury, grafu, typu, testów i przykładów.


## Komunikacja i powtarzalność pomiarów

HTTP/WS testujemy na rzeczywistych lokalnych listenerach, przy osobnych composition roots. Sandbox musi zezwalać na listen; nie zastępuj takich testów mockiem ani skipem. Nie wynoś profilu loopback do publicznego deploymentu. Schemat i fixture’y w `specification/` muszą pozostać zgodne z walidatorami runtime; byte samples nie są kanonikalizacją kryptograficzną.

`npm run benchmark` zapisuje JSON/CSV z wersją Node, fingerprintem źródeł, liczbą próbek, percentylami i kosztami CPU/pamięci. Zachowuj poprzednie wyniki przy porównaniach. Deltas heap/RSS i sampling alokacji raportuj zgodnie z ich ograniczeniami. Nie porównuj raw-domain z pełnym runtime jako równoważnych semantycznie ścieżek i nie usuwaj walidacji dla lepszego wyniku. Benchmark nie jest bramką CI.

Klasy/DTO/kontrakty mają nazwane pliki, indexy tylko re-exports, importy wewnętrzne prowadzą bezpośrednio do modułów. Współdzielone wartości semantyczne trzymaj w domenowych runtime constants; bez globalnego worka stałych. Rozdziel diagnostykę wyjątków od bezpiecznej odpowiedzi. Modele wiadomości nie są wire DTO. AST, ESLint i checker Core uzupełniają review odpowiedzialności i uprawnień; nie zastępują go.
