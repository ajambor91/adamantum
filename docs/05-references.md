# 05. Źródła techniczne

Dokumentacja sprawdzona 2026-12-03; szczegóły i limity należy ponownie zweryfikować podczas implementacji.

- [Cloudflare Service Bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/) i [RPC WorkerEntrypoint](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/) — prywatne wywołania, jawne bindingi.
- [RPC lifecycle](https://developers.cloudflare.com/workers/runtime-apis/rpc/lifecycle/) — kontekst wykonania, cancellation.
- [Durable Objects WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) i [hibernation example](https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server/) — hibernacja, utrzymanie połączeń, aktualizacje kodu.
- [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/) — ograniczenia i rozliczenia zależne od planu.
- [Queues delivery guarantees](https://developers.cloudflare.com/queues/reference/delivery-guarantees/) i [limits](https://developers.cloudflare.com/queues/platform/limits/) — co najmniej raz, rozmiary i retencja.
- [D1 Worker API](https://developers.cloudflare.com/d1/worker-api/) — binding i batch.
- [Worker environment variables](https://developers.cloudflare.com/workers/configuration/environment-variables/), [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) — env i poświadczenia deploymentu.
- [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html) — JWT security best practices.
- RFC 8785 — proponowany standard JSON Canonicalization Scheme; do zweryfikowania przy wyborze codec.

Nie są to dowody na wydajność projektowanego frameworka. Prototyp musi zweryfikować latency, koszty, limity i zachowanie w awarii.
