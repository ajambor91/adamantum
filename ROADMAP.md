# Roadmapa

Stan 2026-12-04: etapy 0–1 działają lokalnie. Przygotowano integrację governance/source refactor, zadanie 08 i trzy przyrosty 09; oczekują review, bez merge do main/release.

| Przyrost | Wynik do review |
|---|---|
| Integracja #1 i #3 — PR #4 | Zachowana historia, rozwiązane cztery konflikty; CI, grupy testów, AST i dokumentacja |
| 08 — PR #5 | Generic operation dependencies, scoped providers, API 0.2 i migracja |
| 09 Core — PR #6 | Modele/DTO/factory/codec, ograniczone klienty i globalny budżet wywołań |
| 09 HTTP — PR #7 | Rzeczywiste lokalne request/reply, te same handlery i kontrakty |
| 09 WS — branch feature/internal-websocket-transport | Full duplex, pending/cleanup/heartbeat/backpressure/reconnect bez replay; schema/fixtures i baseline pomiarów |

Kolejność review: #4 → #5 → #6 → #7 → WS. Aktualny branch, commit, testy i PR transportu WS: [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). Zależne PR-y jawnie zawierają poprzednie przyrosty do czasu ich integracji; nie są scalane automatycznie.

Dalsza rozbudowa Cloudflare/D1 jest wstrzymana do stabilizacji zależności i komunikacji; roboczy branch pozostaje zachowany. Następnie etap 2, po nim Security/Auth (etap 3), kliencki WSS/Egress, kolejki/persistence i pełny mesh. Wewnętrzny WS nie oznacza implementacji sesji klienta, Egress ani DO. Brak CMS-a, dodatkowych języków i wdrożeń w tym zadaniu.

Plan szczegółowy: [docs/03-roadmap.md](docs/03-roadmap.md), [handoff](docs/handoff/2026-12-03/00-START-HERE.md), [specification](specification/README.md). [Benchmark](benchmarks/README.md) jest pierwszym lokalnym baseline po refaktorze; brak porównywalnego pomiaru sprzed zmian.
