# 02. Connection Manager, protokoły i zachowanie architektury

## Decyzja kierunkowa (zaakceptowana przez autora)

Nie tworzymy obowiązkowego osobnego Network Gateway/API Gateway tylko z powodu HTTP. Zachowujemy istniejący Connection Manager (CM), Ingress Router, Balancer i opcjonalny Egress Router. CM jest logiczną warstwą obsługi klientów z wymiennymi adapterami protokołów; nie musi być pojedynczą jednostką deploymentu ani uczestnikiem każdego żądania. HTTP ma lekką ścieżkę bez stanowego właściciela WebSocket i bez rejestru trwałych połączeń. Jeżeli platforma wymaga osobnego entrypointu, to decyzja runtime/deployment, nie zmiana modelu Core.

## Pełny profil

```mermaid
flowchart TD
  C[Client SDK] <-->|WSS| W[CM: WebSocket adapter / DO owner]
  C <-->|HTTP| H[CM: HTTP adapter / stateless handler]
  W --> IR[Ingress Router]
  H <-->|inline RPC| IR
  IR <-->|decision| A[Auth Service]
  A <-->|credential issue| SEC[Security Service]
  A <--> RS[(Redis security)]
  SEC --> K[Keys / signer]
  IR --> LB[Optional Balancer]
  LB -->|direct| S[Business Service]
  LB -->|async| Q[Optional Queue / Dispatcher]
  Q --> S
  S <-->|sync| DG[D1 Gateway]
  S <-->|sync| RG[Redis Gateway]
  DG <--> D[(D1)]
  RG <--> R[(Redis app state)]
  S -->|async response| ER[Optional Egress Router]
  ER --> SR[Session Registry]
  ER --> W
  S -. inline result .-> IR
```

Logiczne strzałki nie oznaczają obowiązku osobnych procesów. Gateway infrastrukturalny odpowiada bezpośrednio wywołującemu. Minimalny profil nadal `client → router → service → local adapter → inline response`; bez Auth/Security dla jawnie publicznych operacji, bez kolejki, bez balancera, DO, osobnego Egress ani gatewaya. Publiczna operacja nadal wymaga walidacji i polityki dopuszczonych callerów.

## Granice odpowiedzialności

| Element | Odpowiedzialność | Nie robi |
|---|---|---|
| Protocol/Ingress Adapter | Parsowanie HTTP/WS/gRPC, mapowanie do koperty, limity protokołu, mapowanie błędów i odpowiedzi | Autoryzacji biznesowej, wyboru dowolnego bindingu |
| Connection Manager | Cykl życia połączeń stanowych, zaufany context, identyfikacja właściciela, dostarczenie do transportu klienta | Logiki biznesowej, wyboru routingu operacji, zarządzania wszystkimi stanami aplikacji |
| Ingress Router | Walidacja, registry, polityka, powiązanie kontekstu, Auth, dispatch | Trzymania uchwytów socketów w core |
| Balancer | Wybór dozwolonego celu | Omijania ACL, gwarancji skalowania platformy |
| Egress Router | Opcjonalne adresowanie wyniku, weryfikacja odpowiedzi i correlation, lookup właściciela połączenia | Samodzielnego otwierania dowolnego połączenia HTTP klienta |
| Response Delivery Strategy | Dostarczenie wyniku przez zaufany reply context | Zmian uprawnień, arbitralnego callback URL |
| Service | Walidowany kontrakt domenowy, efekt biznesowy, result/error | Znajomości HTTP/WS/Egress/brokera |

Nazwy robocze: `AbstractConnectionManager`, `GenericConnectionManager`, `ConnectionContext`, `ConnectionRegistry`, `ProtocolAdapter`, `ResponseDeliveryStrategy`. Core może zawierać tylko platform-neutral kontrakty; typy Request/Response/WebSocket/DO w runtime adapterach. Nie modeluj uchwytu połączenia jako serializowanego pola koperty; używaj nieprzewidywalnego, scoped identyfikatora lub zaufanego lokalnego context. Nie dodawaj abstrakcji, która nie ma jeszcze realnego przypadku użycia.

## Ścieżki protokołów

**HTTP inline (pierwszy przyrost):** klient → HTTP adapter (zwykły handler/Worker) → istniejący dispatcher/router → transport request → service → RESPONSE/ERROR → ten sam handler → HTTP response. Bez trwałego CM registry/DO, bez Egress. Nie zakładaj, że osobny Worker może przejąć obiekt Response lub pierwotne połączenie. Egress może logicznie przekazać wynik do request owner, ale wymaga mechanizmu rendezvous, deadline i cleanup; nie implementować w MVP. HTTP keep-alive/HTTP2 zarządza runtime, nie Core.

**WSS (później):** klient ↔ CM/owner → Ingress → service → opcjonalny Egress → CM/owner → klient. Na Cloudflare owner w Durable Object; zwykły Worker obsługuje wejście/upgrade i kieruje do właściwego DO. Registry wiąże tenant, principal/session, connectionId, epoch, owner i TTL. Hibernacja/reconnect nie gwarantują przeżycia lokalnego RAM; testy izolacji i odtwarzania metadanych. Egress dostarcza tylko do dozwolonego ownera; stary epoch nie może odebrać odpowiedzi nowszego połączenia. Bez osobnego Egress odpowiedź może wracać lokalnie do CM.

**HTTP async (etap persistence):** 202 Accepted + job ID/status URI dopiero po trwałym przyjęciu, następnie autoryzowany polling; później SSE, WebSocket lub webhook. 202 nie jest sukcesem biznesowym. Webhook tylko z zatwierdzonymi celami i zabezpieczeniami SSRF, podpisem, deadline, retry/dedupe; nie URL podany dowolnie w payloadzie.

**gRPC/SSE/queue:** opcjonalne integracje w późniejszych etapach. Nie implementuj teraz. SSE jest jednokierunkowym strumieniem odpowiedzi, zwykle oddzielny request; nie udaje WSS. Fire-and-forget oznacza brak wyniku dla klienta, nie gwarantowane wykonanie.

## Strategie i polityka

Rozdziel ingress protocol, wewnętrzny transport, execution policy i response delivery. Konfiguracja operacji dopuszcza określone sposoby wykonania/odpowiedzi, a zaufany ingress wybiera rzeczywisty reply context zgodny z możliwościami. Nie duplikuj polityk już istniejących (`delivery`, `response`, `transport` itd.); najpierw sprawdź typy. Poniższe to pseudokonfiguracja, nie istniejący parser:

```yaml
operations:
  records.read:
    allowedIngress: [http, websocket]
    allowedResponse: [inline, websocket]
    execution: direct
  reports.generate:
    allowedIngress: [http, websocket]
    allowedResponse: [polling, websocket]
    execution: durable-async
```

Brak wymaganych capabilities = błąd konfiguracji lub odmowa. Client nie może podmienić source/replyTo/binding/identity/policy. Kontekst odpowiedzi ograniczony do klienta/tenant, operacji, correlation i deadline. Nie podpisuj zmiennej warstwy transit jako niezmiennej; szczegóły canonicalizacji w etapie security.

## Cloudflare

Zwykły Worker: HTTP ingress, stateless router/service, prywatne service bindings. DO: ownership trwałych WebSocketów i stan/affinity wtedy, gdy wymagane. Nie używaj DO do każdego HTTP. Balancer wybiera logiczny shard/DO lub dozwolony zewnętrzny runtime; instancje zwykłych Workerów skaluje platforma. Nie wymuszaj osobnego deploymentu na każdą klasę. Testy lokalne Wrangler/Miniflare, bez tworzenia zasobów zdalnych. Szczegóły API zweryfikuj w oficjalnej dokumentacji dla przypiętej wersji narzędzi.

## Kryteria akceptacyjne

- Ten sam handler biznesowy działa w in-memory i HTTP bez zmiany kodu; później również WSS.
- HTTP inline nie wymaga registry, DO, Egress ani queue. Błąd/deadline mapowany deterministycznie; timeout nie oznacza rollback.
- Testy współbieżności, nieznany route/method, niepoprawne Content-Type/JSON, limit rozmiaru przed kosztownym parse, błędy schema, wygasły request, próby spoofingu i nieautoryzowany caller; CORS/CSRF i rate limits zależnie od ekspozycji i sposobu uwierzytelnienia.
- WSS: dwaj klienci/tenant, równoległe requesty, korelacja, stary epoch, zamknięte połączenie, hibernacja, brak wycieku odpowiedzi, backpressure i limity; nie obiecuj doręczenia do offline bez MessageStore.
- Bezpieczeństwo: publiczny profil tylko jawnie publiczne operacje; brak mechanizmu wymaganego przez policy nie może osłabiać zabezpieczeń. Nie implementuj atrap tokenów w HTTP etapu 2.
