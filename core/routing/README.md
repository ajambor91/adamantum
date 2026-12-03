# Routing & Balancing

## Implementacja etapów 0–1

[`AbstractRouter`](AbstractRouter.ts) jest rozszerzalną bazą komponentu. [`RouterDispatcher`](../messaging/index.ts) waliduje wejście, przypisuje zaufane `source`/`replyTo`/transit, rozwiązuje operację w `OperationRegistry`, sprawdza zależności i wywołuje transport wskazany manifestem. Obsługuje wyłącznie jawnie publiczne operacje service z odpowiedzią inline. Egress, balancer, shardy i discovery opisane poniżej są poza zakresem.

`AbstractRouter`: walidacja wejścia, lookup operacji, przygotowanie zaufanego context i replyTo, wywołanie Auth jeśli wymagany, dispatch według polityki. `IngressRouter` przyjmuje klienta, `EgressRouter` dostarcza odpowiedź na podstawie zaufanego adresu sesji. `AbstractBalancer` wybiera cel w granicach dopuszczonych przez rejestr. Strategia: RoundRobin, consistent hash, adaptive; bez balancera deterministyczny binding.

```text
Ingress:
  parse / validate / rate limit
  lookup logical destination + operation + version
  bind authenticated connection context; sanitize replyTo/source
  public? skip user auth : authorize and issue credential
  select allowed execution policy
  resolve configured binding or DO shard
  dispatch inline or enqueue; return accepted or inline result

Egress:
  verify sender and response correlation / delivery scope
  resolve registered session / connection epoch
  deliver via owning Connection Manager
  if disconnected and reliable: retain in MessageStore
  return delivery status; never send to arbitrary URL from message
```

Balancer obserwuje własne pending requests, EWMA latency, error rate i dostępne logiczne shardy; nie ma wglądu w realne procesy platformy. Przy przekroczeniu progów wybiera dodatkowy deterministyczny DO ID, z hysteresis, górnym limitem i ograniczeniem kosztów. Pierwsze wywołanie aktywuje DO. Cloudflare sam skaluje bezstanowe Workers. Nie wykonuj ciągłych heartbeatów do uśpionych obiektów. Awaria pojedynczego gateway DO nie może oznaczać utraty całego rejestru; shardowanie wejścia i ograniczenie fan-out. Nie przenoś stanu przypisanego do użytkownika pomiędzy shardami bez migracji i reguły affinity.

Service Registry opisuje capabilities, logiczne wersje i znane bindings. Deployment buduje tablicę z manifestu; runtime może wybierać tylko spośród dozwolonych celów. Brak dynamicznego tworzenia bindingów. Registry i routing cache nie są źródłem praw autoryzacji.
