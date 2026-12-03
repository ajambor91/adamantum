# Security Core

## Rozdział odpowiedzialności

AbstractAuth / GenericAuth / implementacja aplikacji: uwierzytelnienie użytkownika, sesje, uprawnienia, decyzja autoryzacyjna. Bez własnych kluczy podpisujących JWT. Może korzystać bezpośrednio z Redis security.

AbstractSecurity / GenericSecurity / implementacja aplikacji: wystawianie JWT, podpisy, zarządzanie i rotacja kluczy; tylko kontrolowane RPC, nie dowolny signing oracle. Nie podejmuje decyzji o rolach użytkownika. Nie udostępnia prywatnego klucza innym komponentom.

CredentialVerifier, KeyProvider, PolicyEngine: biblioteki lokalne Core. Każdy Gateway, Service i Router może weryfikować JWT bez zdalnego wywołania. Publiczne klucze z zaufanej konfiguracji lub zaufanego JWKS (cache z TTL, rotacja z nakładaniem okresów ważności, brak fetch z adresu przekazanego w tokenie).

## Rodzaje poświadczeń

| Typ | Kto wystawia | Cel |
|---|---|---|
| User access JWT | Security na żądanie Auth | Tożsamość i sesja użytkownika |
| Authorization JWT | Security po decyzji Auth | Zgoda na konkretne żądanie biznesowe |
| Service credential | Security / zaufany provisioning | Tożsamość komponentu i uprawnienia infrastrukturalne |
| Delegated capability | Security po autoryzowanej delegacji | Dostęp do konkretnego Gatewaya, operacji i zakresu danych |

Każdy typ ma rozłączny profil walidacji (`typ`, `iss`, `aud`, `sub`, `iat`, `exp`, `jti`, `kid`, dozwolony algorytm). Nie akceptuj user JWT jako service credential. Authorization JWT wiąże operation, logical destination, session, messageId i digest koperty. Tokeny nie są domyślnie zaszyfrowane: nie zawieraj sekretów. Użyj krótkiego TTL (roboczo 60 s dla synchronicznych authorization tokens), rotacji i kontroli clock skew. Kolejka wymaga odrębnej polityki ważności, patrz niżej.

## Jak identyfikujemy serwis?

W pierwszym prototypie: prywatny, dedykowany named RPC entrypoint o wąskim interfejsie, przydzielony wyłącznie określonemu callerowi przez zaufany deployment. Entry point przypisuje tożsamość z konfiguracji, nigdy z pola source przesłanego przez klienta. To capability kontrolowana przez deployment, nie automatyczne odkrycie tożsamości nadawcy przez Cloudflare. Alternatywa dla wspólnych entrypointów i innych runtime: indywidualne poświadczenie serwisowe wydane i weryfikowane przez Security Core; dla silniejszego modelu proof-of-possession i podpis żądania własnym kluczem serwisu (oddzielnym od klucza wystawcy JWT). Nie używaj jednego wspólnego sekretu wszystkich usług.

Każdy odbiorca egzekwuje allowlistę komponentów i operacji niezależnie od Routera. Zaufany adapter runtime, a nie publiczna metoda klasy potomnej, stanowi granicę wejściową. Uprawnienia z bindingu i JWT są przecinane z lokalną polityką, a nie sumowane. Chroniona operacja nie działa bez poświadczenia nawet przy bezpośrednim RPC.

## Gateway: kontrola dostępu

```text
receive RPC
  validate envelope / schema / deadline
  establish caller identity from trusted entrypoint or credential
  look up operation and allowed caller/resource scope
  if user context required:
      verify delegated JWT locally (issuer, audience, type, scope, hash, exp)
      check user/resource policy and bind subject to request
  check replay/idempotency where needed
  execute only registered operation using trusted adapter
  return result to original caller; audit decision
```

Gateway nie musi pytać Auth lub Security za każdym razem. Do operacji systemowych może wystarczyć zaufana tożsamość serwisu + lokalna allowlista. Dla operacji zależnych od użytkownika token skierowany do PostService nie wystarcza do D1Gateway. Proponowane warianty: preautoryzowane capability o ograniczonym zakresie dla Gatewaya wystawione wraz z główną decyzją; albo exchange/delegation on demand z kontrolą dozwolonego zakresu przez Auth i Security. Nie pozwól service samodzielnie rozszerzać scope. W MVP preferuj dedykowane entrypointy + wąskie operacje DB; gdy operacja wymaga kontekstu użytkownika, dodatkowo ograniczone capability. Szczegóły protokołu delegacji pozostają ADR do zatwierdzenia.

## Unieważnianie, kolejka, replay

Lokalna walidacja podpisu nie wykrywa natychmiast unieważnionego JWT. Auth sprawdza sesję i revocation w Redis; odbiorcy opierają się o krótkie ważności lub opcjonalne online checks dla wrażliwych operacji. Poświadczenie wygasłe w kolejce nie może być automatycznie przedłużone: odrzuć lub ponownie autoryzuj z trwałego kontekstu zaufanego joba. Nie zapisuj surowego user tokenu w kolejce. Rozróżnij replay (bezpieczeństwo) i retry legalnego zadania (idempotencja); ponowienie autoryzowanego messageId nie może powtórzyć efektu biznesowego. Awaria Auth/Security/Redis przy chronionej operacji → fail-closed. Publiczne ścieżki bez tych zależności pozostają dostępne.

## Pozostałe granice

TLS/WSS, Origin, rate limiting, rozmiary, schematy, redakcja logów. Klucze wystawcy tylko w Secrets/odpowiednim magazynie kluczy; rozdziel klucze według środowiska. Rotacja i kompromitacja klucza wymaga procedury. Opcjonalne szyfrowanie payloadu później; nonce nigdy nie powtarza się dla tego samego klucza, również po hibernacji. Nie projektuj własnego protokołu kryptograficznego.
