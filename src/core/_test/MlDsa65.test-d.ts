import { type Bytes, type Hex, MlDsa65 } from 'ox'
import { expectTypeOf, test } from 'vitest'

test('createKeyPair', () => {
  expectTypeOf(MlDsa65.createKeyPair()).toEqualTypeOf<{
    privateKey: Hex.Hex
    publicKey: Hex.Hex
  }>()
  expectTypeOf(MlDsa65.createKeyPair({ as: 'Bytes' })).toEqualTypeOf<{
    privateKey: Bytes.Bytes
    publicKey: Bytes.Bytes
  }>()
})

test('fromPrf', () => {
  const prf =
    '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'

  expectTypeOf(MlDsa65.fromPrf(prf)).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa65.fromPrf(new Uint8Array(32))).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa65.fromPrf(prf, { as: 'Hex' })).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa65.fromPrf(prf, { as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('fromMnemonic', () => {
  const mnemonic = 'test test test test test test test test test test test junk'

  expectTypeOf(MlDsa65.fromMnemonic(mnemonic)).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa65.fromMnemonic(mnemonic, { passphrase: 'qwerty' }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa65.fromMnemonic(mnemonic, { as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('fromSeed', () => {
  const seed =
    '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'

  expectTypeOf(MlDsa65.fromSeed(seed)).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa65.fromSeed(new Uint8Array(32))).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa65.fromSeed(seed, { as: 'Hex' })).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa65.fromSeed(seed, { as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('getPublicKey', () => {
  expectTypeOf(
    MlDsa65.getPublicKey({ privateKey: '0x' }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa65.getPublicKey({ privateKey: '0x', as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('randomPrivateKey', () => {
  expectTypeOf(MlDsa65.randomPrivateKey()).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa65.randomPrivateKey({ as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('sign', () => {
  expectTypeOf(
    MlDsa65.sign({ payload: '0x', privateKey: '0x' }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa65.sign({ payload: '0x', privateKey: '0x', as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('verify', () => {
  expectTypeOf(
    MlDsa65.verify({ payload: '0x', publicKey: '0x', signature: '0x' }),
  ).toEqualTypeOf<boolean>()
})
