# 03. Interoperacyjność, strategie i bezpieczeństwo

## Zasada

Adamantum ma umożliwiać stopniową adopcję bez wymiany istniejących systemów. Connector jest tłumaczem semantyki zewnętrznego frameworka, a Transport Adapter przenosi wiadomość. Nie utożsamiaj tych warstw. Integracja dwukierunkowa jest celem, nie wymogiem pierwszej wersji. Nie reimplementuj prywatnych protokołów konkurencji.

| Wzorzec | Zastosowanie |
|---|---|
| Strategy | Wybór routingu, balancera, transportu, delivery, auth, retry, transformacji |
| Adapter | Interfejsy runtime, baz, brokerów, protokołów i providerów |
| Message Translator / Transformer | Koperta, schema, payload, błędy, mapowanie tożsamości |
| Bridge | Oddzielenie abstrakcji od platformy |
| Template Method | Kontrolowany cykl życia klas abstrakcyjnych |
| Chain of Responsibility | Opcjonalne etapy pipeline wybrane przez zaufaną konfigurację |
| Decorator / Proxy | Obserwowalność, cache, gateway, klient zdalny |
| Registry / Factory | Jawne kontrakty, bindingi, composition root |

Dziedziczenie dla struktury, kompozycja dla zachowania, konfiguracja dla deploymentu. Interfejs zamiast klasy abstrakcyjnej, gdy nie ma wspólnego zachowania. Nie twórz klasy dla każdej kombinacji strategii. Nie dodawaj wzorców bez konkretnej potrzeby.

## Connectory

Proponowane kontrakty: `Connector`, `MessageTransformer`, `IdentityMapper`, `ErrorMapper`, `ConnectorCapabilities`, `ExternalServiceRegistry`. Mapowanie logical destination + operation + version na jawnie zarejestrowany endpoint, metodę i kontrakt. Core nie importuje bibliotek connectorów. Connector działa jako adapter runtime lub osobny izolowany komponent, gdy wymaga konkretnego języka/SDK.

| Priorytet | Integracja | Sposób (do potwierdzenia dla wersji SDK) |
|---|---|---|
| 1 | REST / OpenAPI | HTTP i jawny mapping operacji, schematów i błędów |
| 2 | Dapr | Publiczne HTTP/gRPC API, service invocation; pub/sub i state później |
| 3 | Moleculer | Bridge oparty na oficjalnym ServiceBroker, actions/events |
| 4 | gRPC | Protobuf i publiczne service definitions |
| 5 | Orleans | Osobny .NET bridge z oficjalnym klientem grains |
| 6 | Camel, Restate | Publiczne endpointy/integration routes/ingress; rozpoznaj semantykę trwałości |
| 7 | Spring, NestJS, Symfony, Laravel | Najpierw standardowe HTTP/gRPC/brokery; dedykowany connector tylko jeśli wnosi wartość |

Wybór kolejności jest rekomendacją. Nie implementuj wszystkich integracji naraz. Pierwszy demonstrator: jeden istniejący serwis REST i jeden Adamantum, wywołania w obie strony bez przepisywania istniejącego kodu domenowego. Następnie Dapr lub Moleculer.

Każdy connector musi deklarować realne capabilities (request/reply, send, event, ordering scope, ack, durable, retry semantics, max payload, deadline/cancellation). Fail fast gdy konfiguracja wymaga gwarancji niedostępnej w systemie zewnętrznym. Nie deklaruj exactly-once ani uniwersalnego rollback. Retry tylko dla bezpiecznych/idempotentnych operacji; błędy zewnętrzne mapuj na stabilne kody bez wycieku sekretów. Ogranicz timeout, hop limit, fan-out, dedupe, egress ACL i SSRF. Registry nie nadaje uprawnień.

Transformacje muszą być jawne, wersjonowane, walidowane przed/po; przy migracji schema v1→v2→v3 nie wybieraj niejednoznacznych ścieżek ani nie gub wymaganych danych. Jeśli zmienia się podpisana treść, zweryfikuj oryginał, wykonaj autoryzowany mapping i wystaw nowe ograniczone poświadczenie; zachowaj provenance. Transformer nie podpisuje tokenów.

## Security: trzy odrębne zadania

- **AuthService** uwierzytelnia i podejmuje decyzję autoryzacyjną przez wymienne providery; zarządza sesjami, może bezpośrednio korzystać z wydzielonego Redis security. Nie posiada prywatnych kluczy wystawcy JWT.
- **SecurityService** wystawia poświadczenia na podstawie zweryfikowanych i ograniczonych decyzji, przechowuje lub deleguje operacje podpisu do KMS/Vault; nie jest ogólną wyrocznią podpisującą dowolne claims.
- **Security Core** w każdym zaufanym komponencie weryfikuje tożsamość/credential lokalnie tam, gdzie możliwe, i egzekwuje local policy. Nie polega wyłącznie na routerze.

Typy poświadczeń: user credential, service identity, krótkotrwałe message-bound authorization proof i ograniczona delegacja infrastrukturalna. Rozdziel typy i audience. Waliduj issuer, alg, kid względem zaufanej konfiguracji, exp/nbf, audience, tenant, scope, operation, destination, ID/digest i deadline w zależności od kontraktu. Nie ufaj claims od klienta. Klucze publiczne z przypiętych źródeł, rotacja, revocation SLA i replay protection do ADR; bez własnej kryptografii. Zewnętrzny token nie jest automatycznie tokenem wewnętrznym. User ID co najmniej `(issuer, subject)` w kontekście tenant; jawne mapowanie kont, zakaz eskalacji.

## Adaptery tożsamości i autoryzacji

- Identity verification / login: standardowe OIDC (Keycloak, Entra ID i inni zgodni dostawcy), OAuth access-token verification/introspection według kontraktu; SAML i LDAP/AD później. OIDC ID token nie zastępuje access tokenu do API. Nie przechowuj haseł ani nie przekazuj ich przez mesh.
- Authorization: lokalny RBAC/ABAC, OPA, OpenFGA, istniejący system przez dedykowany adapter. Auth wybiera politykę per operacja, może łączyć decyzje według jawnej reguły deny precedence; awaria wymaganej usługi = fail closed.
- Key provider: lokalny testowy signer, później Vault/KMS. Federation/token exchange według RFC 8693 tam, gdzie provider wspiera; nie zakładaj automatycznej wymiany między dowolnymi issuerami.
- `IdentityTransformer` mapuje zweryfikowane atrybuty, `PermissionMapper` zawęża uprawnienia. Nie są issuerami. Zaufane aud/issuer i polityka delegowania po obu stronach bridge.

Przykład koncepcyjny: `employee.read` używa Entra ID + OPA, `customer.update` Keycloak + OpenFGA, `posts.read` jawnie publiczna. Konfiguracja pochodzi od operatora, nigdy z preferencji klienta. Nie wprowadzaj tych adapterów przed działającym Security Core i testowym issuerem.

## Gatewaye infrastrukturalne

RedisGateway, D1Gateway, później R2, PostgreSQL, MongoDB itd. W pełnym profilu posiadają własne poświadczenia/bindingi, weryfikują caller i operację, wykonują dozwolone parametryzowane operacje i odpowiadają bezpośrednio. D1 direct pozostaje opcją w zaufanej konfiguracji. Nie wykonuj arbitralnego SQL lub komend Redis z payloadu. Nie gwarantuj transakcji pomiędzy bazami; batch/transaction tylko w zakresie faktycznie wspieranym przez adapter. Oddziel security Redis od app state (preferowane osobne instancje lub rzeczywiście egzekwowane ACL).

## Testy

Kontrakt connectora: mapping request/result/error, błędna wersja, deadline, spoofing source, nieobsługiwane capabilities, nieautoryzowany endpoint, retry side effects i awaria zależności. Security: wrong issuer/audience/type/alg, expired, revoked zgodnie z polityką, forged, cross-tenant, replay, zmiana payloadu po podpisie, bezpośredni RPC bypass, błędny mapping uprawnień, rotacja. Dokumentuj faktyczny poziom gwarancji i brakujące przypadki.
