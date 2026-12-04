# Dwukierunkowy Node WebSocket — profil lokalny

Przypięto ws 8.23.1 i @types/ws 8.18.2. API/referencja biblioteki: https://github.com/websockets/ws/blob/master/doc/ws.md . Core nie importuje ws ani typów Node.

WebSocketRpcServer nasłuchuje tylko na 127.0.0.1, losowym porcie i /adamantum/peer. Odrzuca browser Origin. WebSocketPeer jest pełnodupleksowym transportem: niezależny dispatcher incoming i skorelowane outgoing requests na tym samym kanale. Binding i tożsamość receivera ustala composition root, nie source, nagłówek lub dane klienta. Serwer przyjmuje stały receiver per listener, a root może odebrać zaakceptowanego peera przez onPeer i wysyłać w drugą stronę.

Limity konfiguracji są walidowane i snapshotowane: frame bytes/depth, pending, incoming concurrency, bufor wysyłki, czas i heartbeat. Serwerowy limit pracy obejmuje również operacje nadal trwające po zamknięciu socketów, aby reconnect nie omijał budżetu. Rejestr pending usuwa wpisy/timery po odpowiedzi, błędzie, timeout i disconnect. Odpowiedź musi pasować do requestu, adresów i wersji; późna/niezamówiona nie kończy innego requestu. Binary/malformed/oversize powodują zamknięcie kanału, bez wykonania.

Heartbeat ping/pong wykrywa niemy peer. Reconnect jest jawny: peer.reconnect() zamyka stary kanał, wykonuje ograniczoną liczbę prób z backoff i zwraca **nowy obiekt transportu** do ponownego wstrzyknięcia przez root. Nie zastępuje sam rejestru bindingów, nie ponawia żadnych pending requestów ani skutków ubocznych. Brak automatycznego replay lub trwałego doręczania.

To nie jest profil produkcyjnego uwierzytelniania: loopback jest osiągalny dla innych lokalnych procesów. Multi-host TLS/identity/ACL wymagają osobnego etapu Security; publiczne i zewnętrzne URL są odrzucane. Bez deploymentu i usług zewnętrznych. Uruchomienie demonstratora/testów: npm run test:e2e (potrzebne pozwolenie listen w sandboxie). Testy obejmują równoczesne żądania w obie strony i odpowiedzi poza kolejnością; te same handlery A/B pracują też w InMemory/HTTP.
