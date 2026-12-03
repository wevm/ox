import { Bytes, Hex, SlhDsa } from 'ox'
import { expectTypeOf, test } from 'vp/test'

const parameterSet = 'SHA2-128f'
const privateKey = '0x00'

test('createKeyPair', () => {
  expectTypeOf(SlhDsa.createKeyPair({ parameterSet })).toEqualTypeOf<{
    privateKey: Hex.Hex
    publicKey: Hex.Hex
  }>()
  expectTypeOf(
    SlhDsa.createKeyPair({ as: 'Bytes', parameterSet }),
  ).toEqualTypeOf<{
    privateKey: Bytes.Bytes
    publicKey: Bytes.Bytes
  }>()
})

test('fromSeed', () => {
  expectTypeOf(
    SlhDsa.fromSeed('0x00', { parameterSet }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    SlhDsa.fromSeed(new Uint8Array(48), { as: 'Bytes', parameterSet }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('getPublicKey', () => {
  expectTypeOf(SlhDsa.getPublicKey({ privateKey })).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    SlhDsa.getPublicKey({ as: 'Bytes', privateKey }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('randomPrivateKey', () => {
  expectTypeOf(
    SlhDsa.randomPrivateKey({ parameterSet }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    SlhDsa.randomPrivateKey({ as: 'Bytes', parameterSet }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('sign', () => {
  expectTypeOf(
    SlhDsa.sign({ parameterSet, payload: '0xdeadbeef', privateKey }),
  ).toEqualTypeOf<Hex.Hex>()
  expectTypeOf(
    SlhDsa.sign({
      as: 'Bytes',
      parameterSet,
      payload: '0xdeadbeef',
      privateKey,
    }),
  ).toEqualTypeOf<Bytes.Bytes>()
})

test('verify', () => {
  expectTypeOf(
    SlhDsa.verify({
      parameterSet,
      payload: '0xdeadbeef',
      publicKey: '0x00',
      signature: '0x00',
    }),
  ).toEqualTypeOf<boolean>()
  SlhDsa.verify({
    // @ts-expect-error unknown parameter set
    parameterSet: 'SHA2-512f',
    payload: '0x',
    publicKey: '0x',
    signature: '0x',
  })
})
