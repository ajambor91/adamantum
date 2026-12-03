# Stan implementacji

2026-12-04; feature/internal-rpc-transport. Baza f87ab0e (PR#6), zależne PR#5 (08) i #4 (integracja #1+#3). Main/release niezmienione.

HTTP Node gotowy do review: dwa prawdziwe listenery loopback, te same handlery A/B i kontrakty co InMemory, ograniczone UTF-8/bytes/pending/deadline, walidacja odpowiedzi, cleanup i brak retry. Npm run check:75/75 testów, typy/build/lint/AST/graf core88/340/example. Sandbox default odmawiał listen EPERM; pełna weryfikacja zaliczona po dopuszczeniu lokalnych socketów. Brak usług zewnętrznych. Profil loopback nie stanowi produkcyjnej auth.

Następny09: osobny branch WS z dwukierunkowymi równoczesnymi requestami, pending/correlation/cleanup/heartbeat/backpressure i ograniczonym reconnect bez replay. Cloudflare wstrzymany; brak kryptografii, rozszerzeń wire, deploymentu lub merge main.
