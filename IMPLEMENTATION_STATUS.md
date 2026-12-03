# Stan implementacji

2026-12-04; branch feature/component-communication. Baza b66861f (zadanie08, PR#5), zależne od przygotowanej integracji #4 (#1+#3); main/release bez zmian.

09 przyrost1: obiektowe modele oddzielone od DTO, factory/codec JSON, klasy validatorów i wyjątków, runtime constants, scoped OperationClient i CommunicationManager. E2E klient→router→A→B→A→klient działa in-memory; trace/deadline/hop globalne. Doprecyzowano outbound vs konstrukcyjne dependencies. Npm run check przechodzi: 71 testów, typy, graf88/340, AST, build i przykład. Bez nowych platformowych importów Core. Przykład nie buduje ręcznie koperty.

Następny krok09: osobne przyrosty feature/internal-rpc-transport i feature/internal-websocket-transport z prawdziwymi loopback serwerami Node; brak produkcyjnej identity/TLS do czasu Security. Kryptografia i rozszerzony profil wire nie są zaimplementowane. Nie kontynuować Cloudflare (zachowany d843971), nie merge/deploy automatycznie.
