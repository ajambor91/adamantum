# Adamantum — refaktoryzacja zależności operacji

**Data:** 2026-12-03 | **Repo:** https://github.com/ajambor91/adamantum  
**Zadanie:** `refactor/operation-dependencies` | **Priorytet:** po refaktoryzacji struktury plików, przed rozbudową Cloudflare/D1/Gateway.

## 1. Polecenie i cel

Kontynuuj istniejący Core TypeScript. Nie twórz frameworka od nowa. Usuń specjalne traktowanie pojedynczej bazy danych w `RequestContext` i w mechanizmie rozwiązywania zależności. Operacja ma móc korzystać z zera, jednej lub wielu jawnie nazwanych zależności o różnych kontraktach: adapterów DB, cache, klientów innych usług, Gatewayów, connectorów, zegara, agentów AI czy lokalnych bibliotek. Core nie może zakładać, że wszystkie zależności są bazami danych lub zdalnymi komponentami.

Zachowaj architekturę message-driven, `AbstractComponent`, `AbstractService`, kontrolowany dispatcher, rejestr handlerów, izolację Core od platformy, opcjonalność modułów i zasady security. Nie implementuj przy okazji HTTP, WSS, Cloudflare, rzeczywistych brokerów, nowych runtime ani pełnego kontenera DI.

Ten dokument uzupełnia handoff `00–07` i aktualizuje kolejność prac: osobny etap **1c — generic operation dependencies** po uporządkowaniu źródeł i przed etapem 2. Jeśli istnieje już baseline B0–B2, zachowaj go i powtórz po zmianie; brak baseline nie uzasadnia wymyślania wyników.

## 2. Audyt przed zmianą

- Przeczytaj `AGENTS.md`, `IMPLEMENTATION_STATUS.md`, roadmapę, ADR, handoff i aktualne pliki źródłowe. Sprawdź `git status`, aktualne branche i PR. Uwzględnij ewentualne zmiany dokonane od czasu sporządzenia dokumentu.
- Zlokalizuj wszystkie użycia `RequestContext.database`, `AbstractDatabaseAdapter`, `dataAccess`, `dependencies`, `OperationDefinition`, `RegisteredHandler`, `ServiceDispatcher`, `OperationRegistry`, manifestów oraz fabryk composition root. Nazwy i ścieżki mogą być inne po wcześniejszym refaktorze.
- Odtwórz stan testów z lockfile, `npm run check` i `npm run example` (lub aktualnych odpowiedników). Zapisz wyniki i commit. Nie zakładaj, że historyczne 47 testów jest aktualnym wynikiem.
- Nie mieszaj tego zadania z mechanicznym rozbijaniem `index.ts`. Jeśli wcześniejszy PR nie jest ukończony, dokończ go osobno; respektuj zasady review i nie merge'uj samodzielnie. Nowa gałąź powinna bazować na zatwierdzonym aktualnym `main`.

## 3. Docelowy podział odpowiedzialności

| Element | Odpowiedzialność |
|---|---|
| `RequestContext` | Metadane jednego wykonania; żadnych adapterów infrastrukturalnych |
| `OperationDefinition` | Schemat wejścia/wyjścia, handler i typowany kontrakt wymaganych zależności |
| Manifest operacji | Jawne dozwolone powiązania aliasów z zasobami oraz scope/capabilities |
| `DependencyRegistry` | Zaufany rejestr dostawców/kontraktów i statycznych bindingów |
| `DependencyResolver` | Walidacja deklaracji, rozwiązanie zależności i utworzenie ograniczonego zakresu dla operacji |
| Provider | Dostarczenie implementacji zgodnej z kontraktem; lokalnej albo proxy |
| `ServiceDispatcher` | Kontrola callera/polityki, walidacja, utworzenie scope, invoke, walidacja odpowiedzi |
| Business handler | Wykonanie logiki z użyciem jawnych zależności, bez znajomości topology/deployment |

`RequestContext` pozostaje immutable per request. Usuń `database` z tego kontraktu docelowego; zachowaj istniejące metadane. Nie zastępuj pola przez `context.get(anyName)` ani przez `context.env` z pełną mapą bindingów.

`AbstractDatabaseAdapter` i istniejące adaptery DB zostają; zmienia się sposób ich dostarczania. Nie zmieniaj przy okazji protokołu wiadomości na przesyłanie obiektów zależności. Zależności i tokeny DI są lokalne dla runtime, nie są częścią serializowanego envelope.

## 4. Proponowane kontrakty TypeScript

Poniższy kod to szkic API, nie implementacja gotowa do wklejenia. Dostosuj go do aktualnych typów `Schema`, `JsonValue`, `Env` i dispatchera. Zachowaj silne typowanie publicznego API; nie używaj `any` jako mechanizmu rozwiązania problemu.

```ts
export interface DependencyToken<T> {
  readonly id: string;
  // Implementacja powinna powiązać T z tokenem na poziomie typów
  // oraz posiadać rzeczywistą walidację kontraktu/capabilities w runtime.
  readonly validate: (value: unknown) => value is T;
}

export type DependencySpec = Readonly<
  Record<string, DependencyToken<unknown>>
>;

export type ResolvedDependencies<D extends DependencySpec> = {
  readonly [K in keyof D]: D[K] extends DependencyToken<infer T>
    ? T
    : never;
};

export interface OperationDefinition<
  Input extends JsonValue,
  Output extends JsonValue,
  D extends DependencySpec = Record<string, never>
> {
  readonly operation: string;
  readonly version: number;
  readonly input: Schema<Input>;
  readonly output: Schema<Output>;
  readonly dependencies: D;
  readonly handler: (
    input: Input,
    context: RequestContext,
    dependencies: ResolvedDependencies<D>,
  ) => Output | Promise<Output>;
}
```

Możesz zastosować prostsze generyki, jeśli zapewnią taką samą korelację alias → kontrakt → typ handlera i kontrolę runtime. Dla operacji bez zależności dopuszczalne `dependencies: {}`; opcjonalny skrót w API tylko jeśli jest jednoznaczny i bezpieczny. Utrzymaj łatwe rejestrowanie operacji, w tym handlery ignorujące trzeci argument.

Token reprezentuje kontrakt, a nie konkretną instancję lub credential. ID tokenu musi być jednoznaczne, wersjonowane tam, gdzie jest to potrzebne. Manifest i composition root muszą sprawdzić zgodność tokenu z dostawcą; TypeScript generic ani samo `instanceof` nie wystarczają do udowodnienia semantyki lub uprawnień. Walidator runtime jest zaufanym kodem, nie funkcją pobieraną z wiadomości klienta.

`RegisteredHandler` pozostaje ujednoliconą wewnętrzną reprezentacją. Powinien przechwycić deklaracje zależności oraz zwalidowane funkcje parse/invoke. Jeśli typy heterogenicznych handlerów wymagają erasure, ogranicz rzutowania do jednego dobrze opisanego wewnętrznego adaptera po walidacji. Nie pozwól na wywołanie niezaufanego handlera z przypadkowym obiektem deps. Preferuj kontrolowany pipeline, bez publicznych niezwalidowanych metod dispatch/invoke.

## 5. Przykład docelowego użycia

```ts
// Tokeny tworzone/rejestrowane przez zaufany kod aplikacji.
// ordersDbToken i auditDbToken mogą używać tego samego kontraktu DB.
this.defineOperation({
  operation: 'orders.read',
  version: 1,
  input: orderRequestSchema,
  output: orderResponseSchema,
  dependencies: {
    ordersDb: databaseToken,
    auditDb: databaseToken,
    customerService: customerClientToken,
  },
  handler: async (input, context, deps) => {
    const order = await deps.ordersDb.execute('orders.read', input);
    // Waliduj/typizuj wynik adaptera zgodnie z kontraktem domenowym.
    await deps.auditDb.execute('audit.write', {
      messageId: context.messageId,
    });
    // Klient innego serwisu udostępnia tylko dozwolony kontrakt.
    // Konkretna sygnatura zależy od przyszłego ServiceClient.
    return orderResponseSchema.parse(order);
  },
});
```

Przykład ilustruje wiele baz i klienta usługi; nie narzuca API przyszłego klienta ani transakcji między bazami. Test niebazodanowy na tym etapie może użyć zwykłego lokalnego obiektu z metodą, bez implementowania pełnego ServiceClient.

## 6. Manifest i providerzy

Przykładowy kształt konfiguracji (pseudokonfiguracja, nie istniejący format):

```yaml
operations:
  - destination: service://orders
    operation: orders.read
    version: 1
    dependencies:
      ordersDb:
        contract: database.v1
        provider: local
        binding: orders-db
        allowedOperations: [orders.read]
      auditDb:
        contract: database.v1
        provider: local
        binding: audit-db
        allowedOperations: [audit.write]
      customerService:
        contract: customers.client.v1
        provider: local
        binding: customer-client
        allowedOperations: [customers.read]
  - destination: service://orders
    operation: health.check
    version: 1
    dependencies: {}
```

Zachowaj istniejący klucz `(destination, operation, version)` i pozostałe polityki (access, signing, transport, delivery, persistence, response, allowedCallers itd.). Nie wprowadzaj drugiego niezależnego źródła prawdy. Deklaracja w kodzie określa oczekiwane aliasy/kontrakty, manifest przypisuje im zatwierdzone bindingi, a composition root dostarcza implementacje. Waliduj zgodność wszystkich trzech warstw.

Na tym etapie wystarczy provider lokalny/in-memory i prosty resolver. Opcjonalnie proxy testowe o tym samym kontrakcie, jeśli nie wymaga budowania nowego subsystemu. Docelowi providerzy `Gateway`, `Service`, `External`, `Agent` pozostają rozszerzeniami, nie pustymi atrapami reklamowanymi jako działające API. Provider nie musi być komponentem sieciowym ani rozszerzać `AbstractComponent`. Stosuj Strategy i Adapter; preferuj małe klasy/interfejsy i kompozycję zamiast mnożenia abstrakcji.

## 7. Lifecycle i bezpieczeństwo — wymagane

1. Composition root buduje zamknięty rejestr lokalnych zasobów i providerów; snapshot konfiguracji jest immutable. Nie pozwól klientowi wskazać bindingu, aliasu, providera, URL, uprawnień lub kontraktu przez envelope.
2. Podczas startu waliduj wymagane aliasy, brak nadmiarowych deklaracji, nieznane bindingi, zgodność kontraktów/capabilities, nieobsługiwane typy providerów i polityki. Odrzucaj niepoprawne lub niejednoznaczne dane fail-closed. Rozróżnij walidację konfiguracji od chwilowej niedostępności rzeczywistej usługi.
3. Dispatcher sprawdza poprawność koperty, deadline/hop, caller identity i politykę operacji przed uzyskaniem request-scoped dostępu lub wywołaniem zależności. Zachowaj walidację wejścia i wyjścia oraz sanitizację błędów. Chronione operacje nadal odrzucaj, jeśli brak implementacji auth.
4. Wstrzykuj tylko aliasy i dozwolone funkcje dla danej operacji. Samo ukrycie pozostałych aliasów nie egzekwuje uprawnień wewnątrz adaptera. Przykład: przy `allowedOperations: [orders.read]` facade DB musi odrzucić `orders.delete`, zanim wywoła surowy adapter. Klient usługi/Gateway musi egzekwować docelowy scope również po stronie odbiorcy, gdy powstanie integracja zdalna.
5. Do handlera nie przekazuj globalnego rejestru, pełnego Env, sekretów platformowych, surowych bindingów ani zdolności samodzielnej eskalacji scope. Nie zamrażaj głęboko żywych połączeń/adapterów; zamroź kontener zależności i stosuj ograniczone fasady. `Object.freeze` nie gwarantuje bezpieczeństwa metod adaptera.
6. Scope twórz osobno dla każdego wywołania. Bezstanowe adaptery/pule mogą być współdzielone w runtime, ale kontekst użytkownika, decyzje i delegowane credentials nie mogą wyciekać między requestami. Jeśli provider wymaga cleanup, wykonaj go także po błędzie; nie zwalniaj globalnej puli po każdym request. Nie dodawaj skomplikowanego lifecycle, jeśli nie jest wymagany przez pierwsze adaptery.
7. Bezpieczeństwo dotyczy kontrolowanej ścieżki runtime. Kod podklasy działający w tym samym procesie może mieć inne uprawnienia wynikające z hosta; DI nie stanowi sandboxa. Prawdziwa izolacja niezaufanego kodu wymaga oddzielnych granic wykonania i ograniczeń zasobów.
8. Błędy konfiguracji i błędy wykonania mapuj do istniejących `FrameworkError`/kodów; nie zwracaj sekretów, nazw prywatnych bindingów ani wewnętrznych wyjątków klientowi. Nie wprowadzaj automatycznego retry skutków ubocznych. Timeout nadal nie oznacza rollbacku.

## 8. Migracja istniejącego kodu

- Usuń specjalizację DB z `RequestContext`, `ServiceDispatcher` i `RegisteredHandler` tam, gdzie dotyczy wstrzykiwania zasobów. Zachowaj mechanizm `WeakMap`/snapshot rejestru oraz prywatny endpoint dispatch.
- Zastąp `dataAccess: none/direct/gateway` ujednoliconymi deklaracjami zależności operacji. Nie mieszaj ich z `delivery`, `transport` i `persistence`: tryb dostępu dotyczy każdej zależności, nie całej operacji. Persistence wiadomości pozostaje osobną polityką.
- Zweryfikuj istniejące pole `dependencies` komponentu: jeśli opisuje topologię/bindingi, nie przeciążaj go nową semantyką bez rozróżnienia scope. Zachowaj walidację grafu infrastrukturalnego; nie traktuj wszystkich zależności lokalnych jako krawędzi sieciowych. Nie znosimy ochrony przed zapętleniem wiadomości.
- Zmigruj in-memory adapter, przykładowy `RecordService`, factory/runtime i testy. Istniejące `records.read`/`records.write` powinny dawać ten sam wynik; klient nie powinien zmieniać sposobu wywołania. Bez zmian envelope, adresowania, korelacji i publicznych schematów odpowiedzi.
- To zamierzona zmiana API autora handlera i manifestu, nie czysto mechaniczny refactor. Ponieważ framework jest wczesny, preferuj jedną spójną migrację zamiast utrzymywania dwóch stałych ścieżek. Sprawdź deklarowaną wersję/SemVer i konsumentów; jeśli wymagany jest okres zgodności, zaproponuj jawny tymczasowy adapter migracyjny z testem i planem usunięcia. Nigdy cichy fallback do szerszych uprawnień.

## 9. Struktura plików (propozycja)

```text
core/
  service/
    AbstractService.ts
    RequestContext.ts
    OperationDefinition.ts
    RegisteredHandler.ts
    internal/ServiceHandlerRegistry.ts
    index.ts
  dependencies/
    DependencyToken.ts
    DependencyDefinition.ts
    DependencyProvider.ts
    DependencyRegistry.ts
    DependencyResolver.ts
    DependencyScope.ts
    index.ts
  persistence/                 # istniejące abstrakcje DB pozostają
adapters/
  in-memory/                   # lokalne implementacje i fixtures
```

Nie twórz osobnego pliku dla każdego trivial helpera, jeśli to pogarsza czytelność. Istotne klasy i kontrakty osobno; `index.ts` wyłącznie eksporty, wewnętrzne importy bez zbędnych barrel/cykli. Nie eksportuj publicznie rejestru handlerów, privileged resolvera ani fabryk endpointów przeznaczonych dla zaufanego runtime. Weryfikuj package exports. Nazwy klas są propozycją, dostosuj do aktualnego stylu projektu.

## 10. Testy akceptacyjne i Definition of Done

- [ ] Operacja bez zależności działa w minimalnym profilu; nie wymaga DB, rejestracji providera ani dodatkowego zewnętrznego serwisu.
- [ ] Jedna operacja otrzymuje dwie niezależne instancje tego samego kontraktu DB pod różnymi aliasami; odczyt/zapis trafia do właściwej instancji.
- [ ] Operacja korzysta z lokalnej zależności niebazodanowej, np. klienta testowej usługi; Core nie wymaga importu jej konkretnej implementacji.
- [ ] Wymiana implementacji tego samego kontraktu w composition root nie zmienia handlera ani wiadomości klienta.
- [ ] Compile-time: nieznany alias lub błędny typ zależności handlera powoduje błąd TypeScript (np. kontrolowane testy `@ts-expect-error`).
- [ ] Runtime: brak wymaganego aliasu, dodatkowy alias, duplikaty w formacie, w którym są wykrywalne, błędny kontrakt, nieznany provider/binding i niezgodne capabilities są odrzucane. Nie deklaruj wykrywania duplikatów, które parser utracił przed walidacją.
- [ ] Operacje tej samej klasy otrzymują różne scope; `health.check` nie otrzymuje DB, a `orders.read` nie otrzymuje niedozwolonego klienta. Próba wykonania niedozwolonej komendy przez dozwoloną fasadę jest odrzucana bez efektu ubocznego.
- [ ] Klient nie może podmienić bindingu, providera, zależności, tożsamości ani polityki przez wiadomość; nieautoryzowany request nie uruchamia handlera ani request-scoped providera.
- [ ] Współbieżne żądania nie współdzielą kontekstu lub delegowanych uprawnień; test cleanup, jeśli provider ma zasoby request-scoped.
- [ ] Testy niepoprawnego input/output, duplikatów handlerów, deadline, korelacji, sanitizacji błędów i ochrony dispatchera zachowane. Nie osłabiaj dotychczasowych testów dla zielonego CI.
- [ ] `npm run check`, `npm run example`, testy independence Core i wszystkie nowe testy faktycznie wykonane; wyniki i ograniczenia udokumentowane. Jeśli nie można uruchomić testu, opisz powód.
- [ ] Zaktualizowane README, dokumentacja service/dependencies/config, manifesty, ADR, specyfikacja, acceptance matrix, `ROADMAP.md`, `CHANGELOG.md`, `IMPLEMENTATION_STATUS.md` i ewentualne benchmark fixtures; przykłady zgodne z nowym API.

## 11. Git i raport dla kolejnego agenta

Zastosuj istniejące reguły governance. Osobny branch `refactor/operation-dependencies` (lub zgodna nazwa), logiczne Conventional Commits, push i PR do `main` po kontroli sekretów. Nie pushuj bezpośrednio do main/release, nie force-pushuj, nie merge'uj i nie publikuj/deployuj automatycznie. Jeśli wcześniejszy PR blokuje rozpoczęcie, zachowaj stan i jasno opisz zależność zamiast wprowadzać konfliktujące zmiany.

Raport końcowy: lista zmian kontraktów, konkretne przykłady przed/po, decyzje dotyczące scope i migracji, wykonane polecenia z wynikiem, ewentualne regresje pomiarów, commit/branch/PR, otwarte problemy i dokładny kolejny krok. Aktualizuj `IMPLEMENTATION_STATUS.md` także w trakcie, aby następny agent mógł wznowić pracę po wyczerpaniu tokenów.

**Kryterium architektoniczne:** handler deklaruje, czego potrzebuje, i wykonuje swoją operację; runtime decyduje, jak i skąd dostarczyć te zasoby w ramach zaufanej polityki. Baza danych nie jest specjalnym przypadkiem Core. Nie zmieniaj filozofii Adamantum.
