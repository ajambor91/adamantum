# 05. Agents System i adaptacyjny mesh (wizja długoterminowa)

Adamantum to framework komunikacyjno-wykonawczy. Agents System to osobny projekt orkiestracji agentów tworzących, monitorujących i utrzymujących aplikacje. Integracja jest późniejszym demonstratorem, nie zależnością pierwszego MVP. Nie zmieniaj repo Agents System w ramach zgody na pracę w Adamantum.

## Role

- Agent jako klient: wywołuje operacje jak inny uwierzytelniony uczestnik, w swoim zakresie uprawnień.
- Agent jako komponent: zarejestrowana usługa z kontraktami i capabilities; może wykonywać analizę lub przetwarzanie danych z modelem AI.
- Agent jako operator: monitoruje, diagnozuje, inicjuje zadania; zmiany produkcyjne tylko przez oddzielną politykę i kontrolowany deployment.
- Development/review/testing agents: przygotowują kod, niezależną recenzję, testy i artefakty; nie dostają automatycznie dostępu do produkcji.
- Strategic agents / control plane: planowanie, priorytety, budżety, placement i governance; nie centralizuj całego data plane w jednym procesie.

```mermaid
flowchart LR
  U[Human operator] --> CP[Control plane / policy]
  CP --> DEV[Development node: Codex / Claude Code]
  CP --> OPS[Operations node: Debian / Proxmox]
  OPS <--> M[Adamantum mesh]
  DEV <--> M
  M <--> E[Edge / cloud / on-prem services]
  DEV --> G[Git + CI + artifact registry]
  G --> ST[Staging and verification]
  ST --> AP[Approval / controlled release]
  AP --> E
  E --> OBS[Deterministic telemetry]
  OBS --> OPS
```

## Pierwszy demonstrator

Dwa węzły na autoryzowanych maszynach: development node i operations node. Jeden prosty serwis, deterministyczny alert, zadanie naprawy, agent przygotowuje PR, reviewer i testy, człowiek zatwierdza zmianę, staging, pomiar wyniku. Nie automatyzuj wdrożenia produkcyjnego przed stabilną kontrolą uprawnień i rollbackiem. Najpierw testowy incydent w sandboxie, bez danych produkcyjnych.

Przykładowe adresy logiczne `agent://development/typescript`, `agent://review/security`, `agent://operations/kubernetes`, `agent://monitoring/production`. Są propozycją rozszerzenia adresowania, nie obecnym schematem. Typy zadań jako domenowe operacje/payloady w istniejącej kopercie, np. task.request, task.accepted, context.request, context.response, task.progress, review.request, incident.detected, approval.request, task.completed, task.failed, capability.announce. Nie rozszerzaj globalnego enum protokołu dla każdej domenowej czynności.

Agent discovery oparte na zweryfikowanej tożsamości, dostępnych kompetencjach, limitach kosztów, dostępności i jawnej polityce delegacji. Zamiast migrować model AI, przenoś zadanie, potrzebny kontekst i ograniczone poświadczenia do autoryzowanego środowiska. Węzły dołączają tylko jawnie przez enrollment; brak swobodnego przemieszczania się po cudzych sieciach. Porównaj standardy komunikacji agent-agent (np. A2A) i tool access (np. MCP) przed projektowaniem connectora; nie kopiuj ich bez potrzeby ani nie deklaruj kompatybilności bez testów.

## Skalowanie i federacja

Docelowo regiony i niezależne domeny zaufania, regionalne registry, ograniczony discovery fan-out, prywatne połączenia wychodzące node agentów, placement wg zasobów/latency/data locality/kosztu. Cloudflare na edge, on-prem Proxmox/Debian, lokalne GPU i ewentualny cloud bursting. Nie zakładaj globalnej dostępności ani silnej spójności podczas partition; zapisz polityki degradacji, leases, routing do dozwolonych regionów i ownership danych.

Miliony funkcji nie oznaczają milionów stale pracujących LLM. Metryki, alerty, healthcheck, autoscaling i reguły powinny być deterministyczne. Agenci aktywowani na żądanie przy problemach wymagających analizy. Limity zadań/tokenów/czasu, globalny budżet, backpressure, cooldown, deduplikacja, circuit breaker, ograniczone delegowanie i głębokość łańcucha. Zatrzymanie nowych zadań i awaryjne odcięcie poświadczeń muszą działać niezależnie od modeli AI.

## Granice autonomii

Agent message i logi są niezaufanymi danymi (prompt injection). Weryfikuj strukturę, tożsamość, uprawnienia i pochodzenie. Kontekst minimalny, sekrety tylko poprzez kontrolowane narzędzia, egress allowlist, sandbox, read-only production telemetry, odrębna service identity. Żadne samodzielne przydzielanie sobie uprawnień, tworzenie płatnych zasobów, wyłączanie testów/monitoringu lub obchodzenie zatwierdzeń. Agent nie może sam zatwierdzać własnego kodu. Podpisane artefakty/provenance, CI, branch protection, audyt, canary, rollback; rollback nie zawsze odwraca migracje danych, więc wymagaj osobnego planu. Zmiany polityk bezpieczeństwa i granic autonomii wyłącznie po zatwierdzeniu przez operatora.

## Kryterium dowodu

Raport E2E: wykryty incydent, zlecenie, faktyczna poprawka, testy i review, staging, pomiar skutku, koszt i ślad audytowy. Test awarii noda, duplikatu zadania, błędnej diagnozy, wyczerpania budżetu i próby przekroczenia uprawnień. Dopiero po tym rozbudowuj mesh. Globalna skala i komercyjna przewaga są hipotezami, nie istniejącymi właściwościami.
