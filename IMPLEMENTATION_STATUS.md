# Stan implementacji

2026-12-04; branch `feature/internal-websocket-transport`, [PR #8](https://github.com/ajambor91/adamantum/pull/8). Ostatni istotny commit implementacji: `9c47fda6470efe1f9e261cefd512dfe562df2a0b`. Niniejszy raport jest osobnym podsumowaniem po publikacji; nie zawiera własnego SHA. Implementacja zleconych przyrostów jest zakończona i oczekuje review. Main/release niezmienione.

## Wynik i kolejność integracji

| PR | Branch / commit implementacji | Wynik |
|---|---|---|
| [#4](https://github.com/ajambor91/adamantum/pull/4) | chore/integrate-governance-refactor / 6c8ac21 | Integracja PR #1 i #3; zachowane oba parenty i cztery konflikty rozwiązane (package.json, CHANGELOG, ROADMAP, IMPLEMENTATION_STATUS); CI, test grouping, AST i dokumentacja zachowane |
| [#5](https://github.com/ajambor91/adamantum/pull/5) | refactor/operation-dependencies / b66861f | 08: tokeny i typy aliasów, local/factory providers, scope/capabilities/cleanup, API0.2 i migracja |
| [#6](https://github.com/ajambor91/adamantum/pull/6) | feature/component-communication / f87ab0e | 09 Core: modele/DTO/factory/codec, scoped klienci, trace/deadline/hop, walidatory/wyjątki i domenowe stałe |
| [#7](https://github.com/ajambor91/adamantum/pull/7) | feature/internal-rpc-transport / 37e25ab | 09 HTTP: rzeczywiste lokalne listenery i te same handlery/kontrakty A/B |
| [#8](https://github.com/ajambor91/adamantum/pull/8) | feature/internal-websocket-transport / 9c47fda | 09 WS: full duplex, pending/korelacja/cleanup, heartbeat/backpressure, globalny limit pracy po disconnect i jawny reconnect bez replay; normative v1, conformance i benchmark |

PR-y są zależne, każdy kierowany do main. Do czasu integracji poprzedników diff kolejnych PR-ów do main obejmuje wcześniejsze przyrosty. Nie wykonano automatycznego merge, force push, deploymentu, tagu ani publikacji pakietów. GitHub potwierdził brak konfliktów PR #4 oraz #8 z main przy obecnym HEAD main. Gdy cel się zmieni, przed integracją powtórzyć weryfikację.

## Faktyczna weryfikacja

- Instalacja z lockfile: lokalnie `npm ci --offline --ignore-scripts --no-audit --no-fund`; CI wykonało zwykłe `npm ci`.
- `npm run check` na Node 24.21.0 oraz `npm exec --package=node@VERSION -- npm run check` na 22.13.0 i 26.10.0: **90/90 testów**, zero skipped/todo; AST, lint, strict typecheck (także testy typów), build i przykład read/write poprawne.
- Core: 94 moduły/375 krawędzi, bez platform i cykli. Zero zależności runtime Core. HTTP/WS rzeczywiste 127.0.0.1, niezależne config/runtime; pełne testy wykonano z pozwoleniem na lokalne listen po EPERM w sandboxie.
- Zdalne CI implementacji 9c47fda: [run 47232031477](https://github.com/ajambor91/adamantum/actions/runs/47232031477), oba verify (22.13.0 i 26.10.0) **success**. Push i pull_request CI wcześniejszych PR #4–#7 również success. Kolejny commit raportowy wywoła osobny przebieg CI.
- `npm run benchmark`: 150 serii + osobny sampling alokacji, JSON/CSV i [metoda/ograniczenia](benchmarks/README.md). Pierwszy baseline po refaktorze; brak porównywalnego pomiaru sprzed zmian. Fingerprint wskazuje rzeczywiste niecommitowane drzewo pomiaru i jego parent, bez mylenia tych identyfikatorów.
- Skan publikowanych plików i istniejącej historii: bez dopasowań zastosowanych wzorców sekretów. Drzewo GitHub porównano z lokalnym indeksem przed synchronizacją brancha; zgodne.

## Ograniczenia i dokładny następny krok

Review i decyzja właściciela o integracji **#4 → #5 → #6 → #7 → #8**. Przed każdym merge odświeżyć status CI i konflikty; nie rozpoczynać ponownie implementacji na starym main. Po stabilizacji 08/09 zaplanować wznowienie etapu 2, zachowując istniejącą pracę Cloudflare. Etap3 dopiero po etapie2.

Profile sieciowe są lokalne, bez produkcyjnego uwierzytelnienia/TLS. Brak Security/JCS/JWS, durable retry/queue i kryptograficznych wektorów; protected policies fail-closed. API0.2 jawnie usuwa context.database/dataAccess na rzecz deps; wire v1 zachowany. JSON.parse nie wykrywa duplicate keys; canonical profile wymaga osobnej wersji/decyzji. Timeout nie cofa skutków ubocznych. Nie zaimplementowano CMS-a.

Cloudflare/PR #2 (`d843971`) zachowany i wstrzymany; main/release nadal `3e0eff6`. `doc2/` oraz `docs/struktura` to oryginalne nieśledzone materiały użytkownika, pozostają nietknięte. Reguły administracyjne ochrony branchy nie zostały włączone przez narzędzie (szczegóły CONTRIBUTING). Brak lokalnych poświadczeń push rozwiązano autoryzowanym konektorem GitHub, bez kopiowania tokenów.
