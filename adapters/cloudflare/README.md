# Adapter Cloudflare — etap 2

Robocza implementacja etapu 2 na `feature/cloudflare-runtime`. Dostępne są `CloudflareRpcTransport`, statyczne mapowanie bindingów, `D1DirectAdapter`, `D1GatewayAdapter`, rejestr parametryzowanych operacji SQL i pomocnik HTTP. Osobny eksport `@adamantum/cloudflare/worker` komponuje wąski `WorkerEntrypoint` z dispatcherem Core.

Przykład w `examples/cloudflare-local` definiuje tę samą klasę serwisu dla direct/gateway oraz konfiguracje lokalnych bindingów i wygenerowane typy Env. Build i typecheck przechodzą; testy z rzeczywistym Miniflare/D1 są jeszcze do wykonania. **Etap 2 nie jest zakończony.** Nie utworzono zasobów chmurowych ani nie wykonano deploymentu. Specyfikacja: [core/adapters/cloudflare](../../core/adapters/cloudflare/README.md).
