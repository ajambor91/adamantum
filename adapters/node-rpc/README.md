# Node HTTP RPC — local profile

HttpRpcServer starts a dedicated receiver on 127.0.0.1 and a random port, POST /adamantum/dispatch. HttpRpcTransport holds a static binding→URL map and rejects external hosts, credentials/query/fragment and redirects. Byte/UTF-8/deadline/pending limits and response/correlation validation are mandatory. No automatic retry. Stopping closes connections.

This is a local demonstration profile, not production authentication: any local process can reach loopback. Dispatcher identity comes from fixed receiver configuration, never source or a caller header. Do not use it between hosts without a separate TLS and authenticated-peer profile. There is no public listener.

HTTP 200 means successful transport of a RESPONSE or business ERROR envelope. Parsing/size/media/path/method failures return 400/413/415/404/405 respectively, with a fixed message. A timeout does not mean rollback or trigger replay. Tests create two real listeners for the same A/B classes as InMemory; Core does not import Node.

API source: https://nodejs.org/api/http.html . Run locally: npm run test:e2e; the sandbox must allow listening on loopback.
