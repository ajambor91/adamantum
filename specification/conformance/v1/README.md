# Public JSON v1 conformance fixtures

valid.json contains REQUEST/RESPONSE/ERROR, clock.now and exact sample UTF-8 bytes in hex. invalid.json distinguishes invalid structure from structurally valid envelopes rejected by time/hop runtime rules and gives the expected error code. conformance.test.mjs uses independent Ajv2020 and JsonMessageCodec. These fixtures cover one profile; they are neither certification for future language implementations nor cryptographic vectors. Golden bytes are not canonical JSON. Profile details: [protocol/v1](../../protocol/v1/README.md).
