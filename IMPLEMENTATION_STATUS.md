# Stan implementacji

2026-12-04; branch `feature/internal-websocket-transport`. Poprzedni istotny commit `37e25ab` (HTTP, PR #7); ten raport to checkpoint końcowej implementacji WS/kontraktów przed publikacją. Main/release niezmienione.

## Wynik

- Integracja PR #1 i #3 przygotowana w PR #4 (`6c8ac21`): cztery konflikty rozwiązane, CI/test grouping/AST/dokumentacja zachowane, bez merge main.
- Zadanie 08: PR #5 (`b66861f`), typowane zależności, local/factory provider, scope, capabilities, lifecycle i migracja API 0.2.
- Zadanie 09 Core: PR #6 (`f87ab0e`), modele/DTO, factory/codec, scoped klienci, globalny hop/deadline, klasy walidatorów/wyjątków i domenowe stałe.
- Zadanie 09 HTTP: PR #7 (`37e25ab`), prawdziwe lokalne listenery i te same handlery/kontrakty A/B.
- Zadanie 09 WS: implementacja full duplex, korelacja/pending/cleanup, heartbeat/backpressure, globalny limit pracy po disconnect i jawny reconnect bez replay. Normatywny JSON v1 oraz valid/invalid/UTF-8 fixtures, niezależna weryfikacja Ajv. Konfiguracje transportów są immutable snapshots.

## Faktyczna weryfikacja

`npm ci --offline --ignore-scripts --no-audit --no-fund` zakończone. `npm run check` na Node 24.21.0 oraz przebiegi przez `npm exec --package=node@VERSION -- npm run check` na 22.13.0 i 26.10.0: **90/90**, zero skipped/todo, AST/lint/strict typecheck/build/przykład poprawne. Core: 94 moduły/375 krawędzi, bez platform i cykli. HTTP/WS rzeczywiste 127.0.0.1; pełne testy wykonano z pozwoleniem na lokalne listen po EPERM w sandboxie.

Pierwszy benchmark po refaktorze jest osobnym artefaktem końcowego raportu; metoda i wyniki: benchmarks/README.md. Nie ma porównywalnego pomiaru sprzed zmian. Profile sieciowe są lokalne, bez produkcyjnego uwierzytelnienia. Brak Security/JCS/JWS, durable retry/queue i deploymentu; protected policies fail-closed. API0.2 jawnie usuwa context.database/dataAccess; wire v1 zachowany.

## Dokładny następny krok

Opublikować checkpoint WS, następnie wyniki benchmarku i raport z numerem PR; zweryfikować zdalne CI. Kolejność review #4 → #5 → #6 → #7 → WS, decyzja o merge należy do właściciela. Po stabilizacji modelu wrócić do planowania etapu2; branch Cloudflare/PR #2 zachowany i wstrzymany. doc2 oraz docs/struktura to oryginalne nieśledzone materiały użytkownika, pozostają nietknięte. Reguły administracyjne ochrony branchy nie zostały włączone przez narzędzie (szczegóły CONTRIBUTING).
