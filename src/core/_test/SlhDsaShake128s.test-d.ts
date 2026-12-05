import { type Bytes, type Hex, SlhDsaShake128s } from 'ox'
import { describe, expectTypeOf, test } from 'vp/test'

describe('SlhDsaShake128s', () => {
  test('return types', () => {
    expectTypeOf(SlhDsaShake128s.createKeyPair()).toEqualTypeOf<{
      privateKey: Hex.Hex
      publicKey: Hex.Hex
    }>()
    expectTypeOf(SlhDsaShake128s.createKeyPair({ as: 'Bytes' })).toEqualTypeOf<{
      privateKey: Bytes.Bytes
      publicKey: Bytes.Bytes
    }>()
    expectTypeOf(
      SlhDsaShake128s.sign({
        payload: '0x',
        prehash: 'sha256',
        privateKey: '0x',
      }),
    ).toEqualTypeOf<Hex.Hex>()
    expectTypeOf(
      SlhDsaShake128s.verify({
        payload: '0x',
        prehash: true,
        publicKey: '0x',
        signature: '0x',
      }),
    ).toEqualTypeOf<boolean>()
  })
})
