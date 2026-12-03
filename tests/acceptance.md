# Acceptance test matrix

## Refactor 1a verification

Dotychczasowe 47 testów zachowano bez zmian. Dodano `barrels.test.mjs`: poprawne statyczne re-eksporty, odrzucanie deklaracji i kodu w index.ts, kontrola całego drzewa źródeł oraz zgodność publicznych eksportów pakietów z baseline. `npm run check` i `npm run example` wykonano: 51/51 testów, lint, strict typecheck, build i przykład przechodzą. Osobno porównano publiczne sygnatury TypeScript i uruchomiono istniejący checker niezależności core (38 modułów, 125 krawędzi, bez cykli/platform). Szczegóły: [CODE_STRUCTURE](../docs/CODE_STRUCTURE.md), [status](../IMPLEMENTATION_STATUS.md).

## Stage 0–1 verification (2026-12-03)

Executable suites are `protocol-config.test.mjs`, `protocol-review.test.mjs`, `runtime.test.mjs`, `runtime-resources.test.mjs`, `adapters.test.mjs` and `flow-limits.test.mjs`. Run `npm run check` for lint, strict typecheck, build and tests; `npm run example` executes the standalone read/write flow. See [implementation report](../docs/06-implementation.md).

| Scope | Current status |
|---|---|
| Minimal public read/write, optional modules disabled, inline correlation | Implemented and tested |
| Protected/signing/queue/gateway/egress/persistence requirements | Rejected at startup; implementations deferred |
| Client policy overrides, spoofed caller, unknown operations, schema errors | Rejected before business effects; tested |
| Required DB/transport resources and capabilities, undeclared bindings/handlers | Rejected at startup; tested |
| JSON limits, unsafe keys/non-JSON values, expired requests/hop limit | Rejected; tested |
| Immutable config, isolated concurrent request contexts, safe errors | Implemented and tested |
| Exchange database/transport adapters without changing handlers | Tested |
| JWT cryptography, D1Gateway, Redis ACL, Queue, WSS, durable recovery | Not implemented or executed; future stages |

## Target matrix for subsequent stages

| Case | Expected |
|---|---|
| Minimal public read, all optional modules off | Router → service → local adapter → inline result |
| Protected operation, Auth disabled | Config rejected / deny |
| Client sets auth=false, gateway=direct | Cannot weaken trusted operation policy |
| Public read through D1Gateway | Allowed caller, only registered read query |
| Unauthorized write through direct RPC | Denied before side effect |
| Forged JWT / wrong audience / type / issuer / algorithm / expired | Denied |
| Signed payload or replyTo changed | Denied |
| Service claims other identity in envelope | Denied or overwritten by trusted identity |
| Gateway scope not granted | Denied |
| Redis Gateway reads security namespace | Denied by provider ACL and gateway policy |
| Queue duplicate after DB commit | Single logical side effect; existing result reused |
| Auth token expired while queued | Reauthorize safely or reject |
| Crash after commit before result delivery | Recover from durable idempotency/outbox record |
| WSS reconnect on another node | New epoch; old disconnect does not erase new session |
| Result addressed to another user | Denied, no data leakage |
| Disabled egress with egress-only policy | Config rejected |
| InMemory persistence with reliable durable policy | Config rejected |
| Missing binding / unavailable mandatory module | Fail closed; independent public operations survive |
| Two concurrent users in same isolate | No leaked request context |
| Large payload / unknown message version / unsupported capability | Rejected before costly processing |
| Repeated timeout / DLQ | Bounded retries and accurate job status |
| Secret in logs | Test fails |

Adapter conformance for local transport/database is tested. No benchmarks have been run. The target matrix describes intended behavior; only the stage 0–1 subset above has an executable implementation.

Zadanie08: dependencies.test obejmuje zero/wiele baz, lokalny kontrakt nie-DB, odmowę komendy przed efektem, zamknięty scope, błędne aliasy/contract/provider/caps/binding, cleanup sukces/błąd/częściowy acquisition i concurrency. tests/types/dependencies.ts egzekwuje typy aliasów. 67 testów lokalnie zaliczone.
