# Fixture'y zgodności public JSON v1

valid.json zawiera REQUEST/RESPONSE/ERROR, clock.now oraz dokładne przykładowe bajty UTF-8 w hex. invalid.json rozróżnia niepoprawną strukturę od kopert strukturalnie poprawnych, odrzucanych przez reguły runtime czasu/hop; podaje oczekiwany kod błędu. test conformance.test.mjs stosuje niezależny Ajv2020 oraz JsonMessageCodec. To fixture'y jednego profilu, nie certyfikat zgodności przyszłych języków ani wektory kryptograficzne. Golden bytes nie są canonical JSON. Szczegóły profilu: ../../protocol/v1/README.md.
