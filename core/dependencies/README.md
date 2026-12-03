# Zależności operacji (API 0.2)

Handler otrzymuje `(input, context, deps)`. Context zawiera wyłącznie immutable metadane. Kod deklaruje aliasy i `DependencyToken<T>`; manifest przypisuje aliasom contract/provider/binding/allowedOperations/capabilities. Composition root buduje zamknięty DependencyRegistry. Brak lub nadmiar aliasu, niewłaściwy kontrakt/provider/binding/capability odrzuca start.

LocalDependencyProvider współdzieli zasób bez stanu użytkownika; FactoryDependencyProvider nabywa request-scoped lease dopiero po polityce i walidacji wejścia. Cleanup działa po sukcesie, błędzie i częściowym acquisition; globalna pula nie jest zamykana per request. Scope jest zamykany po invocation, fasady odrzucają późniejsze użycie i deadline.

Przykład: `dependencies: { ordersDb: databaseToken, auditDb: databaseToken }`, handler używa `deps.ordersDb.execute(...)`. W manifeście każdy alias ma własny binding i allowedOperations. databaseToken odrzuca niedozwolone ID przed wywołaniem adaptera. Własny token kontraktu niebazodanowego dostarcza walidator runtime i strategię tworzącą ograniczoną fasadę; musi wywoływać access.assertAllowed/assertActive. To zaufany kod, nie sandbox ani funkcja pobierana z wiadomości. Same generic/instanceof nie dowodzą semantycznych uprawnień.

Migracja niekompatybilna z 0.1: usunięto context.database i pola operacji dataAccess/database. Zastępuje je jawne dependencies (także `{}`). AbstractDatabaseAdapter i envelope pozostają bez zmian. Resolver i obiekty scope są wewnętrzne, nie są eksportowane do handlerów. Proxy/service/agent nie są reklamowane jako gotowi providerzy; obecnie dostępne są local i factory.
