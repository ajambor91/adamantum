# Changelog

Projekt stosuje Semantic Versioning i tagi `vX.Y.Z`. Nie ma jeszcze zatwierdzonych ani opublikowanych wydań.

## Unreleased

### Dodano

- Roboczy etap 2 na `feature/cloudflare-runtime`: neutralny gateway i kontrola trybu dostępu do bazy, adaptery Cloudflare RPC/D1, konfiguracje lokalnego przykładu i typy Env. Etap nie jest jeszcze zakończony; brakuje testów rzeczywistego Miniflare/D1.

- Referencyjną implementację TypeScript etapów 0–1: npm workspaces, strict build, walidowany JSON, immutable konfigurację, klasy abstrakcyjne, kontrolowane dispatchery i wymienne adaptery in-memory.
- Publiczny przykład read/write z odpowiedzią inline, testy pozytywne i negatywne oraz ADR-001–004.
- Początkowe branche `main` i `release` w `ajambor91/adamantum`, zasady PR i Conventional Commits, raport stanu i opis procesu zatwierdzania wydań.
- Workflow CI, kontrolę niezależności core i kierunek rozwoju specyfikacji niezależnej od języka.

### Zmiany niekompatybilne

Brak względem początkowej implementacji etapów 0–1. Publiczne API jest prototypowe; przyszłe zmiany kontraktów wymagają wpisu w tej sekcji.
