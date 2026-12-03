# Changelog

Projekt stosuje Semantic Versioning i tagi `vX.Y.Z`. Nie ma jeszcze zatwierdzonych ani opublikowanych wydań.

## Unreleased

### Dodano

- Refactor 1a: nazwane moduły, barrel-only AST i porównanie eksportów publicznych.
- Integracja PR #1 i #3 na osobnym branchu; rozwiązano cztery konflikty bez utraty kontroli CI.

- Referencyjną implementację TypeScript etapów 0–1: npm workspaces, strict build, walidowany JSON, immutable konfigurację, klasy abstrakcyjne, kontrolowane dispatchery i wymienne adaptery in-memory.
- Publiczny przykład read/write z odpowiedzią inline, testy pozytywne i negatywne oraz ADR-001–004.
- Początkowe branche `main` i `release` w `ajambor91/adamantum`, zasady PR i Conventional Commits, raport stanu i opis procesu zatwierdzania wydań.
- Workflow CI, kontrolę niezależności core i kierunek rozwoju specyfikacji niezależnej od języka.

### Zmiany niekompatybilne

- API 0.2.0: context.database i manifest dataAccess/database zastąpiono typowanymi dependencies i trzecim argumentem handlera. Testy zmigrowano bez usuwania scenariuszy; wire v1 bez zmian.

Brak względem początkowej implementacji etapów 0–1. Publiczne API jest prototypowe; przyszłe zmiany kontraktów wymagają wpisu w tej sekcji.
