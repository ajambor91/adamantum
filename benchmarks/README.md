# Lokalny baseline po refaktorze 08/09

Uruchomienie: `npm run benchmark` (build + `node benchmarks/baseline.mjs`). Skrypt zapisuje JSON/CSV w results; przed kolejnym porównaniem zachowaj poprzednie pliki pod nową nazwą. Bez usług zewnętrznych. To pierwszy baseline po zmianach; nie istnieje porównywalny pomiar sprzed refaktoru.

## Metoda i pochodzenie

Pomiar: 2026-12-03T23:51:38.398Z UTC (lokalnie 2026-12-04), Node v24.21.0, Linux, 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz; dostępne CPU: 16. Parent commit: `37e25ab6ef80c07249edfffeebeae01308dbd6a1`. Pomiar wykonano na niecommitowanym drzewie (`dirty:true`), identyfikowanym SHA-256 źródeł `dd4f5f36cef8dcc5cfd5d1fbd66f512217b278b5788fe6137ff135da4557d14c`. Fingerprint obejmuje Core, adaptery, lockfile i skrypt; commit rodzica nie jest identyfikatorem całego badanego drzewa.

Payload text: 128/1024/8192 bajtów ASCII; concurrency 1/8; 10 warmup wywołań przed każdym powtórzeniem, 3 powtórzenia po 100 mierzonych wywołań. JSON zawiera 150 serii z p50/p95/p99, throughput, CPU user/system i delta heap/RSS. referenceEnvelopeBytes to rozmiar pojedynczej referencyjnej koperty echo, nie suma ruchu całego przepływu. Konfiguracje i transporty budowane są przed pomiarem.

Łańcuchy 1/5/10 obejmują rzeczywistych logicznych odbiorców i scoped OperationClient; transport jest InMemory. Codec/walidacja są mierzone osobno od tego przepływu. Fake DB jest testem lokalnego named write, bez dysku i transakcji. Osobny V8 HeapProfiler sampling (4096 bajtów, 200 wywołań) daje szacunkowe alokacje, także obiektów zebranych przez GC. Wyniki sampling nie są dokładną sumą alokacji, a delta heap/RSS nie zastępuje takiego pomiaru.

## Przykładowy wycinek wyniku

Payload text 1024 bajty, concurrency 1; mediana percentyli z trzech powtórzeń (ms). Pełny wynik zachowano w [JSON](results/local-baseline.json) oraz [CSV](results/local-baseline.csv).

| Przypadek | p50 ms | p95 ms |
|---|---:|---:|
| raw-domain | 0.0001 | 0.0002 |
| validated-copy-domain | 0.0123 | 0.0151 |
| json-validate-copy | 0.0063 | 0.0067 |
| codec-encode | 0.0512 | 0.0662 |
| codec-decode | 0.0546 | 0.0661 |
| in-memory-1-hops | 0.1835 | 0.2114 |
| in-memory-5-hops | 0.8652 | 1.0079 |
| in-memory-10-hops | 1.7042 | 1.8678 |

Raw-domain nie ma walidacji, routingu ani równoważnych gwarancji; validated-copy-domain wykonuje dwie walidowane kopie danych, nie cały pipeline. Te wiersze pokazują koszt konkretnych operacji, nie procentowy narzut bezpiecznego frameworka nad równoważnym systemem.

## Ograniczenia

Współdzielony host, małe próbki, wpływ JIT/GC i kolejności serii; p99 z 100 wywołań jest niestabilny. Promise concurrency w jednym procesie nie oznacza równoległości CPU. Brak pomiarów latency sieci HTTP/WS, rzeczywistej DB, Security i produkcyjnego ruchu. Nie wyciągamy wniosków o regresji, docelowej przepustowości ani oszczędności kosztów. Benchmark nie ma progu CI i nie uzasadnia osłabienia walidacji.
