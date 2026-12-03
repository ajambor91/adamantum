# Stan implementacji Adamantum

Aktualizacja: 2026-12-03. Branch: `refactor/core-file-structure`. Baza i ostatni istotny zintegrowany commit: `3e0eff6d97f37bb1b004251ab99f3516cf153dda` (etapy 0–1). Raport jest częścią commita refaktoru i nie podaje własnego SHA.

Opublikowany refactor: `3971d10ca425035586c8c78de204618d1d230fce`, [PR #3](https://github.com/ajambor91/adamantum/pull/3), bez merge. Bieżące uzupełnienie raportu ma osobny commit dokumentacyjny.

## Aktualna praca

Przeczytano i zachowano dziesięć instrukcji z doc2 w `docs/handoff/2026-12-03`. Wykonano pierwszy wskazany przyrost: refactor plików bez zmiany zachowania. Wyodrębniono nazwane moduły core, adaptera in-memory i przykładu. Indexy są wyłącznie barrelami; rejestr handlerów pozostaje prywatny. Dodano kontrolę AST i testy zgodności publicznych eksportów. Szczegóły: `docs/CODE_STRUCTURE.md`, ADR-007.

## Weryfikacja

Node 26.10.0, npm 11.19.1. Baseline: `npm ci --offline --ignore-scripts --no-audit --no-fund`, `npm run check` (47/47), `npm run example`. Po refaktorze: `npm run check` (51/51, w tym 4 nowe testy), `npm run example`. Dotychczasowych 47 testów nie zmieniono. Porównano eksporty runtime oraz publiczne sygnatury TypeScript core/in-memory/przykładu z origin/main; w porównaniu sygnatur normalizowano ścieżki importów i wewnętrzne ID symboli kompilatora. Wynik zgodny.

Uruchomiono istniejący checker niezależności core z niezatwierdzonego PR #1 jako tymczasowy skrypt, bez kopiowania go do tego PR: 38 modułów, 125 krawędzi; brak cykli i importów platform. Tymczasowy plik usunięto. Nie wykonano benchmarków ani testów sieciowych; refactor nie implementuje nowych funkcji.

## Git, zależności i zachowana praca

PR governance #1 jest nadal otwarty. Ten branch powstał z aktualnego main, bez samodzielnego merge governance i bez duplikowania jego CI. Po integracji trzeba połączyć zmiany package.json/status/changelog/roadmap oraz przypisać `barrels.test.mjs` do grupy unit; szczegóły w CODE_STRUCTURE. Zdalne CI refaktoru nie jest jeszcze potwierdzone; workflow jest w PR #1.

`feature/cloudflare-runtime` zachowano na `d8439718320cc681f546b8ad108a860630783526`, z draft PR #2. Tam roboczy etap 2 miał 66 lokalnych testów, ale nie rzeczywiste testy Miniflare/D1. Nowy handoff odkłada dalszą rozbudowę Cloudflare. Nie cofnięto ani nie przeniesiono jego kodu do refaktoru. Nie zmieniono main/release, nie wykonano deploymentu i nie utworzono wydania. Oryginalne doc2 oraz docs/struktura pozostają zachowane lokalnie.

## Dokładny następny krok

Przejrzeć i zatwierdzić PR refaktoru oraz zintegrować governance zgodnie z polityką właściciela; agent nie merge'uje samodzielnie. Następnie osobny branch `refactor/operation-dependencies` z zatwierdzonego main według handoffu 08: metadane RequestContext bez infrastruktury, jawne typowane zależności i ograniczone scope. Nie łączyć tej migracji z ruchem plików. Potem CommunicationManager/scoped clients i prawdziwe Node HTTP RPC/WS według 09, w osobnych przyrostach. Benchmark baseline pozostaje osobnym zadaniem; brak pomiarów nie jest wynikiem zerowego narzutu.
