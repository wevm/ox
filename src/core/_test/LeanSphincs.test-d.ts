import { type Bytes, type Hex, LeanSphincs } from 'ox'
import { expectTypeOf, test } from 'vp/test'

const privateKey = LeanSphincs.randomPrivateKey()
const payload =
  '0x00000000000000000000000000000000000000000000000000000000000000000000000000000001'

test('createKeyPair', () => {
  expectTypeOf(LeanSphincs.createKeyPair()).toEqualTypeOf<{
    privateKey: Hex.Hex
    publicKey: Hex.Hex
  }>()
  expectTypeOf(LeanSphincs.createKeyPair({ as: 'Bytes' })).toEqualTypeOf<{
    privateKey: Bytes.Bytes
    publicKey: Bytes.Bytes
  }>()
})

test('getPublicKey', () => {
  expectTypeOf(
    LeanSphincs.getPublicKey({ privateKey }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    LeanSphincs.getPublicKey({ as: 'Bytes', privateKey }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('getSigningKey', () => {
  expectTypeOf(
    LeanSphincs.getSigningKey({ privateKey, profile: 'automated' }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    LeanSphincs.getSigningKey({ as: 'Bytes', privateKey }),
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
    LeanSphincs.sign({ payload, privateKey }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    LeanSphincs.sign({ as: 'Bytes', payload, privateKey }),
  ).toEqualTypeOf<Bytes.Bytes>()
  expectTypeOf(
    LeanSphincs.sign({ payload, signingKey: privateKey }),
  ).toEqualTypeOf<Hex.Hex>()
  // @ts-expect-error a signing key carries its own profile
  LeanSphincs.sign({ payload, profile: 'standard', signingKey: privateKey })
})

test('verify', () => {
  expectTypeOf(
    LeanSphincs.verify({
      payload,
      publicKey: privateKey,
      signature: privateKey,
    }),
  ).toEqualTypeOf<boolean>()
})
