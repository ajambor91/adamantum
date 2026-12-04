# Changelog

Projekt stosuje Semantic Versioning i tagi `vX.Y.Z`. Nie ma jeszcze zatwierdzonych ani opublikowanych wydań.

## Unreleased

### Dodano

- Refactor 1a: nazwane moduły, barrel-only AST i porównanie eksportów publicznych.
- Integracja PR #1 i #3 na osobnym branchu; rozwiązano cztery konflikty bez utraty kontroli CI.
- Typowane zależności operacji, kontrakty tokenów, local/factory providers, scope/capabilities i cleanup.
- Immutable modele wiadomości, oddzielne DTO, MessageFactory/JsonMessageCodec, scoped OperationClient i CommunicationManager.
- Domenowe stałe, wyspecjalizowane wyjątki i walidatory odpowiedzialności; kontrole AST klas i kodów błędów.
- Rzeczywiste adaptery Node HTTP i full duplex WebSocket ograniczone do loopback, z limitami i bez replay/retry.
- Normatywny schemat publicznego JSON v1, językowo neutralne fixture’y i testy zgodności.
- Lokalny benchmark walidacji/codec i 1/5/10 hopów, percentyle, CPU, pamięć i sampling alokacji; bez deklaracji regresji lub gotowości produkcyjnej.

- Referencyjną implementację TypeScript etapów 0–1: npm workspaces, strict build, walidowany JSON, immutable konfigurację, klasy abstrakcyjne, kontrolowane dispatchery i wymienne adaptery in-memory.
- Publiczny przykład read/write z odpowiedzią inline, testy pozytywne i negatywne oraz ADR-001–004.
- Początkowe branche `main` i `release` w `ajambor91/adamantum`, zasady PR i Conventional Commits, raport stanu i opis procesu zatwierdzania wydań.
- Workflow CI, kontrolę niezależności core i kierunek rozwoju specyfikacji niezależnej od języka.

### Zmiany niekompatybilne

- API 0.2.0: context.database i manifest dataAccess/database zastąpiono typowanymi dependencies i trzecim argumentem handlera. Testy zmigrowano bez usuwania scenariuszy; wire v1 bez zmian.

Publiczne API jest prototypowe; przyszłe zmiany kontraktów wymagają wpisu w tej sekcji. Zmiany pozostają w PR-ach do review, bez zatwierdzonego wydania.
