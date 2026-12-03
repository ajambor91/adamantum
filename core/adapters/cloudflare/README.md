# Cloudflare runtime adapter

Każdy deployment: osobny wrangler config, typed Env, bindings do jawnie zadeklarowanych usług, namespace DO, queue, D1/R2 zgodnie z manifestem. Wygeneruj typy przez wrangler types. Sekrety przez Workers Secrets, lokalne .dev.vars ignorowane przez Git. Środowiska mają odrębne bindingi i klucze. Nie zakładaj automatycznego dziedziczenia bindingów pomiędzy env.

- Service Bindings RPC z WorkerEntrypoint i named entrypoints; prywatne usługi bez publicznych routes/workers.dev/preview URLs tam, gdzie możliwe. Gateway i Security udostępniają tylko niezbędne interfejsy.
- DO dla połączeń WSS, stateful coordination, shardów. Zwykłe Workery skalowane przez platformę. Hibernation API dla incoming WS; outgoing WS nie korzystają z hibernacji.
- RPC w kontekście wywołania nie jest trwałe. Await lub ograniczone waitUntil tylko dla best-effort; Queues dla niezawodnych zadań.
- D1 binding w Gatewayu lub direct service według profilu. Batch atomowy w jednej DB. R2 opcjonalnie.
- Redis: wybór zewnętrznego dostawcy (np. HTTP adapter) lub innej zweryfikowanej integracji. Nie zakładaj, że istnieje natywny Redis binding Cloudflare. Dane logowania tylko w odpowiednich komponentach. Sprawdź ACL i opóźnienia dostawcy.
- Ustaw kompatybilność i wersje narzędzi przy implementacji, nie na podstawie zgadywania. Sprawdź aktualne limity RPC, queue, DO i CPU; benchmark minimal i full. Nigdy nie wdrażaj produkcji jako część zwykłych testów.

Źródła i ograniczenia: [docs/05-references.md](../../../docs/05-references.md).
