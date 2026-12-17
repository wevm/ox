import { type Bytes, type Hex, SlhDsaShake256s } from 'ox'
import { describe, expectTypeOf, test } from 'vp/test'

describe('SlhDsaShake256s', () => {
  test('return types', () => {
    expectTypeOf(SlhDsaShake256s.createKeyPair()).toEqualTypeOf<{
      privateKey: Hex.Hex
      publicKey: Hex.Hex
    }>()
    expectTypeOf(SlhDsaShake256s.createKeyPair({ as: 'Bytes' })).toEqualTypeOf<{
      privateKey: Bytes.Bytes
      publicKey: Bytes.Bytes
    }>()
    expectTypeOf(
      SlhDsaShake256s.sign({
        payload: '0x',
        prehash: 'shake256',
        privateKey: '0x',
      }),
    ).toEqualTypeOf<Hex.Hex>()
    expectTypeOf(
      SlhDsaShake256s.verify({
        payload: '0x',
        prehash: true,
        publicKey: '0x',
        signature: '0x',
      }),
    ).toEqualTypeOf<boolean>()
  })
})
