# Node HTTP RPC — profil lokalny

HttpRpcServer uruchamia dedykowany receiver na 127.0.0.1 i losowym porcie, POST /adamantum/dispatch. HttpRpcTransport posiada statyczną mapę binding→URL, odrzuca zewnętrzne hosty, credentials/query/fragment i przekierowania. Limity bytes/UTF-8/deadline/pending oraz walidacja response/correlation są obowiązkowe. Bez automatycznego retry. Stop zamyka połączenia.

To profil demonstracyjny lokalny, nie produkcyjne uwierzytelnienie: każdy proces lokalny może dotrzeć do loopback. Tożsamość w dispatcherze wynika ze stałej konfiguracji odbiorcy, nigdy z source lub nagłówka callera. Nie uruchamiać między hostami bez osobnego profilu TLS i authenticated peers. Nie ma listenera publicznego.

HTTP 200 oznacza poprawny transport koperty RESPONSE lub biznesowego ERROR. Błędy parsowania/rozmiaru/media/path/method dają odpowiednio 400/413/415/404/405 ze stałym komunikatem. Timeout nie oznacza rollback i nie uruchamia replay. Testy tworzą dwa prawdziwe listenery dla tych samych klas A/B co InMemory; core nie importuje Node.

Źródło API: https://nodejs.org/api/http.html . Uruchomienie lokalne: npm run test:e2e; sandbox musi umożliwiać listen na loopback.
