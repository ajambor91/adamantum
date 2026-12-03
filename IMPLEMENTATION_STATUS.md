# Stan implementacji

2026-12-04; branch refactor/operation-dependencies; baza przygotowanej integracji 6c8ac214 (PR #4, main niezmieniony). Integracja rozwiązuje cztery konflikty #1/#3 i przechodzi 60 testów.

Zadanie08: jawne typowane dependencies, registry/resolver, local/factory providers, metadata-only RequestContext, fasady dozwolonych operacji i cleanup. API 0.2.0 i lockfile spójne. npm run check: lint/typecheck (w tym @ts-expect-error), core 52 moduły/179 krawędzi, barrel-only, build, 67/67 testów i przykład przechodzą lokalnie na Node26.10.0. Migracja opisana w core/dependencies/README. Nie usunięto dawnych scenariuszy; przystosowano konfigurację do nowego API.

Następny krok: zadanie09 na osobnym branchu opartym na tym przetestowanym przyroście, modele/DTO/factory/codec, scoped komunikacja i prawdziwe Node HTTP/WS w osobnych commitach. Brak nowych sieci, kryptografii, benchmarków i deploymentu w08. Cloudflare branch d843971 zachowany i wstrzymany. Nie merge'ować main/release.
