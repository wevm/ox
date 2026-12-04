import { type Bytes, type Hex, LeanSphincs } from 'ox'
import { expectTypeOf, test } from 'vp/test'

const parameters = LeanSphincs.parameters({ lifetime: 24, shape: 'layered' })
const privateKey = LeanSphincs.randomPrivateKey()
const payload =
  '0x0000000000000000000000000000000000000000000000000000000000000001'

test('parameters', () => {
  expectTypeOf(parameters).toEqualTypeOf<LeanSphincs.Parameters>()
  expectTypeOf<LeanSphincs.Lifetime>().toEqualTypeOf<24 | 26 | 28 | 30 | 32>()
  expectTypeOf<LeanSphincs.Code>().toEqualTypeOf<'compact' | 'signer'>()
})

test('createKeyPair', () => {
  expectTypeOf(LeanSphincs.createKeyPair({ parameters })).toEqualTypeOf<{
    privateKey: Hex.Hex
    publicKey: Hex.Hex
  }>()
  expectTypeOf(
    LeanSphincs.createKeyPair({ as: 'Bytes', parameters }),
  ).toEqualTypeOf<{ privateKey: Bytes.Bytes; publicKey: Bytes.Bytes }>()
})

test('getPublicKey', () => {
  expectTypeOf(
    LeanSphincs.getPublicKey({ parameters, privateKey }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    LeanSphincs.getPublicKey({ as: 'Bytes', parameters, privateKey }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('randomPrivateKey', () => {
  expectTypeOf(privateKey).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    LeanSphincs.randomPrivateKey({ as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('sign', () => {
  expectTypeOf(
    LeanSphincs.sign({ parameters, payload, privateKey }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    LeanSphincs.sign({ as: 'Bytes', parameters, payload, privateKey }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('verify', () => {
  expectTypeOf(
    LeanSphincs.verify({
      parameters,
      payload,
      publicKey: privateKey,
      signature: privateKey,
    }),
  ).toEqualTypeOf<boolean>()
})
