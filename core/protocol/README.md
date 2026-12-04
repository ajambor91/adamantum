# Message Protocol v1

## Aktualna implementacja publicznego v1

[Walidatory](validators/EnvelopeValidator.ts) implementują podzbiór JSON: `REQUEST`, `RESPONSE`, `ERROR`, `routing.operationVersion`, czasy Unix w milisekundach, schemaVersion 1 i contentType application/json. `validateRequest` przyjmuje obiekt lub zakodowany JSON; sprawdza strukturę, deadline, hop count, limit bajtów i głębokości. `validateResponse` sprawdza strukturę; dispatcher dodatkowo sprawdza korelację i adresy. Walidacja tworzy głęboko zamrożoną kopię i odrzuca m.in. nieznane pola, gettery i niebezpieczne klucze. Nie ma jeszcze sekcji security, digestu, podpisów ani pozostałych typów wiadomości opisanych niżej. Szczegóły: [ADR-003](../../docs/04-decisions.md).


Modele `Request`/`Response`/`ErrorMessage` dziedziczą po AbstractMessage i przechowują immutable DTO. MessageFactory tworzy request, response i bezpieczny error; JsonMessageCodec koduje DTO i odtwarza allowlisted modele. parseJson nie przyjmuje instancji klas. Dotychczasowe typy RequestMessage/ResponseMessage pozostają DTO. [Normatywny profil publiczny](../../specification/protocol/v1/README.md) i [wektory zgodności](../../specification/conformance/v1/README.md) określają faktyczny wire. Poniższe rozszerzenia security/causation/ACK/cancel są projektem przyszłego, jawnie wybieranego profilu.

Wiadomość to neutralna reprezentacja danych; nie jest `Request` Cloudflare, obiektem WS ani rekordem Queue. Core operuje na modelu, adapter koduje/dekoduje i przesyła. JSON na początek; opcjonalny MessagePack później. Odrzuć nieznaną wersję/operację, niebezpieczne klucze i dane przekraczające limity przed kosztowną obsługą.

| Sekcja | Pola / semantyka |
|---|---|
| header | version, messageId, type, correlationId, causationId, createdAt, expiresAt |
| routing | source, destination, operation, replyTo (sessionId, connectionId/epoch lub wewnętrzny odbiorca) |
| security | userToken tylko do ingress/auth; authorizationToken; serviceCredential; opcjonalny encryption metadata |
| payload | schemaVersion, contentType, data |
| transit | traceId, attempt, hopCount, targetInstance, delivery metadata |

`REQUEST`, `RESPONSE`, `ERROR`, `EVENT`, `ACK`, `CONTROL`, `CANCEL`. ACK może oznaczać przyjęcie, wykonanie lub odbiór — jawna faza. CANCEL to prośba best-effort, nie rollback wykonanego zapisu. Response ma własny messageId i correlationId wskazujący żądanie. Idempotency key trwa pomiędzy retry; event ma causationId.

## Adresowanie

`service://posts`, `gateway://d1`, `system://auth`, `client://session/<id>`, `topic://posts/updated`. Nie interpretować jako URL do fetch. Ingress nadpisuje source i replyTo na podstawie rzeczywistego kanału, odrzuca zarezerwowane adresy i typy systemowe od klienta. Klient podaje logiczną operację i payload. Routing fizyczny tylko według rejestru.

## Integralność

Poświadczenie wiąże digest kanonicznej, niemutowalnej części wiadomości (messageId, source przypisany przez runtime, logical destination, operation, replyTo, expiresAt, payload i jego schema). Wersja protokołu określa kanonikalizację, np. RFC 8785 dla ograniczonego JSON, UTF-8 i SHA-256. Weryfikuj ten sam zakres przed wykonaniem. Nie podpisuj ponownie zmienionego payloadu bez nowej decyzji. Pola transit nie zmieniają autoryzacji; hop limit i deadline egzekwowane przez runtime. Nie umieszczaj samego tokenu w jego własnym hashu.

Szyfrowanie payloadu opcjonalne, TLS obowiązkowy dla zewnętrznych połączeń produkcyjnych. Szyfrowanie aplikacyjne wymaga osobnego uzgodnionego profilu kryptograficznego; nie obiecujemy E2E przed ustaleniem modelu zaufania. Auth nie może sprawdzić semantyki zaszyfrowanego payloadu bez dostępu do potrzebnych danych; odbiorca musi egzekwować reguły zasobów.

## Konfiguracja wiadomości

Wiadomość identyfikuje wersję i operację. Dispatcher dobiera `OperationPolicy` ze swojego zaufanego rejestru. Żadne niezaufane pole nie wyłącza modułu. Jeśli klient żąda np. delivery mode, jest to jedynie dozwolona preferencja. Wewnętrzny podpisany execution plan może przekazywać wybraną trasę, ale odbiorca nadal stosuje lokalną politykę.

Proponowane limity aplikacyjne: 64 KiB dla zwykłej koperty (w tym tokeny), limit głębokości JSON, maks. 16 logicznych hopów na start. To wartości projektowe, nie limity Cloudflare. Adapter uwzględnia rzeczywisty limit transportu i odsyła duże pliki do storage za pomocą kontrolowanych referencji.
