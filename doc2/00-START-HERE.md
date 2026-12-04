# Adamantum — przekazanie projektu agentowi

Data: 2026-12-03. Repozytorium: https://github.com/ajambor91/adamantum

## Zadanie nadrzędne

Kontynuuj istniejący framework, nie twórz go od nowa. Zachowaj jego architekturę message-driven, edge-native, klasy abstrakcyjne, wymienność strategii, separację Auth/Security, opcjonalne Gatewaye i minimalny profil. Nowe pomysły rozszerzają architekturę, nie zastępują jej.

**Najpierw uporządkuj repo i kod źródłowy, potem wykonaj baseline benchmarków. Nie implementuj całego backlogu jednocześnie.**

## Kolejność lektury

1. Ten plik i `01-RESUME-AND-REFACTOR.md` — obowiązkowa pierwsza sesja.
2. `02-ARCHITECTURE-CONNECTIONS.md` — decyzja dotycząca HTTP/WSS i niezmienniki architektury.
3. `03-INTEROPERABILITY-SECURITY.md` — przyszłe connectory, identity, strategie.
4. `04-POLYGLOT-AGENT-KIT.md` — specyfikacja wielojęzykowa i narzędzia dla agentów.
5. `05-AGENTS-SYSTEM-MESH.md` — wizja integracji z Agents System, późniejszy etap.
6. `06-ROADMAP-BENCHMARKS.md` — priorytety, testy, pomiary, kryteria akceptacji.
7. `07-DECISIONS-AND-GUARDRAILS.md` — rejestr decyzji i granice autonomii.

Czytaj również istniejące `AGENTS.md`, `README.md`, `docs/01-architecture.md`, `docs/03-roadmap.md`, `docs/04-decisions.md`, `docs/06-implementation.md`, specyfikacje modułów i dokumenty governance, jeśli są dostępne w Twojej gałęzi.

## Status i hierarchia instrukcji

- Implementacja etapów 0–1 jest już w repo. Pozostałe mechanizmy to roadmapa, nie gotowy kod.
- Materiał jest handoffem, a nie automatycznym nadpisaniem istniejących plików. Zachowaj go np. w `docs/handoff/2026-12-03/`; dopisz odnośnik w `AGENTS.md`, zaktualizuj właściwe ADR i roadmapę na osobnej gałęzi.
- Najnowsza decyzja autora: zachować Connection Manager, HTTP/WSS jako adaptery, opcjonalny Egress i brak obowiązkowego dodatkowego Gatewaya sieciowego.
- Szczegółowe nazwy nowych klas i układy folderów są robocze. Zachowaj aktualne API i nazewnictwo, jeśli to możliwe. Jeżeli istniejące kontrakty kolidują z nowym pomysłem, udokumentuj konflikt i zaproponuj najmniejszą zmianę.
- Nie rozszerzaj zakresu pierwszego PR o nowe funkcje. Wszystkie późniejsze etapy są propozycją kolejności, a nie zgodą na wdrożenie do produkcji.

## Pierwsze polecenie do agenta

> Przeczytaj ten handoff oraz istniejącą dokumentację. Sprawdź stan lokalnego Gita i remote, wznowienie PR governance oraz aktualny kod. Wykonaj refaktoryzację plików index.ts zgodnie z 01-RESUME-AND-REFACTOR.md, bez zmian zachowania, z testami i aktualizacją statusu. Pracuj na właściwej gałęzi, commituj i pushuj zgodnie z zasadami repo, przygotuj PR bez automatycznego merge. Nie rozpoczynaj implementacji HTTP, Cloudflare ani nowych mechanizmów przed ukończeniem tego zadania. Zapisz następny krok i stan pracy tak, aby inny agent mógł ją wznowić po wyczerpaniu limitu tokenów.
