# Local baseline after refactoring 08/09

Run: `npm run benchmark` (build + `node benchmarks/baseline.mjs`). The script writes a new timestamp/source-named JSON/CSV pair to results using exclusive creation. It never overwrites the historical local-baseline files. No external services. This is the first baseline after the changes; no comparable pre-refactor measurement exists.

## Method and provenance

Measurement: 2026-12-03T23:51:38.398Z UTC (2026-12-04 local time), Node v24.21.0, Linux, 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz; available CPUs: 16. Parent commit: `37e25ab6ef80c07249edfffeebeae01308dbd6a1`. Measured on an uncommitted tree (`dirty:true`), identified by source SHA-256 `dd4f5f36cef8dcc5cfd5d1fbd66f512217b278b5788fe6137ff135da4557d14c`. The fingerprint covers Core, adapters, lockfile and script; the parent commit does not identify the entire measured tree.

Payload text: 128/1024/8192 ASCII bytes; concurrency 1/8; 10 warmup calls before each repeat, 3 repeats of 100 measured calls. JSON contains 150 series with p50/p95/p99, throughput, user/system CPU and heap/RSS deltas. referenceEnvelopeBytes is the size of one reference echo envelope, not total traffic for the entire flow. Configuration and transports are constructed before measurement.

The 1/5/10 chains contain actual logical receivers and scoped OperationClient; transport is InMemory. Codec/validation are measured separately from that flow. Fake DB tests a local named write, without disk or transactions. Separate V8 HeapProfiler sampling (4096 bytes, 200 calls) estimates allocations, including GC-collected objects. Sampling results are not an exact allocation sum, and heap/RSS deltas do not replace such a measurement.

## Sample result slice

Payload text 1024 bytes, concurrency 1; median of percentiles from three repeats (ms). Full results are preserved in [JSON](results/local-baseline.json) and [CSV](results/local-baseline.csv).

| Case | p50 ms | p95 ms |
|---|---:|---:|
| raw-domain | 0.0001 | 0.0002 |
| validated-copy-domain | 0.0123 | 0.0151 |
| json-validate-copy | 0.0063 | 0.0067 |
| codec-encode | 0.0512 | 0.0662 |
| codec-decode | 0.0546 | 0.0661 |
| in-memory-1-hops | 0.1835 | 0.2114 |
| in-memory-5-hops | 0.8652 | 1.0079 |
| in-memory-10-hops | 1.7042 | 1.8678 |

Raw-domain has no validation, routing or equivalent guarantees; validated-copy-domain performs two validated data copies, not the whole pipeline. These rows show the cost of specific operations, not percentage overhead of a secure framework over an equivalent system.

## Limitations

Shared host, small samples, JIT/GC and series order effects; p99 from 100 calls is unstable. Promise concurrency in one process does not imply CPU parallelism. No HTTP/WS network latency, real database, Security or production traffic measurements. We draw no conclusions about regressions, target throughput or cost savings. The benchmark has no CI threshold and does not justify weakening validation.


## Static network metadata increment

A separate [JSON](results/run-20261204T102719108Z-c41c7e9e7c75.json) / [CSV](results/run-20261204T102719108Z-c41c7e9e7c75.csv) run preserves 150 measured series after the static network addition. Node24.21.0, hardware, OS, cases, payload/concurrency, warmup/repeat/sample and allocation sampling settings match the historical baseline. Source fingerprint/dirty parent/timestamp/background load are recorded in the artifact. Historical files and the integration review run are unchanged. Metadata validation/projection itself is not a measured case; no new network/security performance claim follows.

Median p50 across three repeats, 1024-byte text, concurrency 1 (ms):

| Case | Historical | Static metadata increment |
|---|---:|---:|
| json-validate-copy | 0.0063 | 0.0058 |
| codec-encode | 0.0512 | 0.0462 |
| in-memory-1-hops | 0.1835 | 0.1674 |
| in-memory-5-hops | 0.8652 | 0.7794 |
| in-memory-10-hops | 1.7042 | 1.5641 |

Shared-host JIT/GC/load differences prevent a significant improvement/regression conclusion. Existing validation remained enabled; RSS/heap deltas and sampled allocations retain the limitations above.
