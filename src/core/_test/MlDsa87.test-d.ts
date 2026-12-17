import { type Bytes, type Hex, MlDsa87 } from 'ox'
import { expectTypeOf, test } from 'vitest'

test('createKeyPair', () => {
  expectTypeOf(MlDsa87.createKeyPair()).toEqualTypeOf<{
    privateKey: Hex.Hex
    publicKey: Hex.Hex
  }>()
  expectTypeOf(MlDsa87.createKeyPair({ as: 'Bytes' })).toEqualTypeOf<{
    privateKey: Bytes.Bytes
    publicKey: Bytes.Bytes
  }>()
})

test('fromPrf', () => {
  const prf =
    '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'

  expectTypeOf(MlDsa87.fromPrf(prf)).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa87.fromPrf(new Uint8Array(32))).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa87.fromPrf(prf, { as: 'Hex' })).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa87.fromPrf(prf, { as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('fromMnemonic', () => {
  const mnemonic = 'test test test test test test test test test test test junk'

  expectTypeOf(MlDsa87.fromMnemonic(mnemonic)).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa87.fromMnemonic(mnemonic, { passphrase: 'qwerty' }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa87.fromMnemonic(mnemonic, { as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('fromSeed', () => {
  const seed =
    '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'

  expectTypeOf(MlDsa87.fromSeed(seed)).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa87.fromSeed(new Uint8Array(32))).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(MlDsa87.fromSeed(seed, { as: 'Hex' })).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa87.fromSeed(seed, { as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('getPublicKey', () => {
  expectTypeOf(
    MlDsa87.getPublicKey({ privateKey: '0x' }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa87.getPublicKey({ privateKey: '0x', as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('randomPrivateKey', () => {
  expectTypeOf(MlDsa87.randomPrivateKey()).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa87.randomPrivateKey({ as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('sign', () => {
  expectTypeOf(
    MlDsa87.sign({ payload: '0x', privateKey: '0x' }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    MlDsa87.sign({ payload: '0x', privateKey: '0x', as: 'Bytes' }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('verify', () => {
  expectTypeOf(
    MlDsa87.verify({ payload: '0x', publicKey: '0x', signature: '0x' }),
  ).toEqualTypeOf<boolean>()
})
