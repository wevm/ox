import { type Bytes, type Hex, SlhDsaSha2_256s } from 'ox'
import { describe, expectTypeOf, test } from 'vp/test'

describe('SlhDsaSha2_256s', () => {
  test('return types', () => {
    expectTypeOf(SlhDsaSha2_256s.createKeyPair()).toEqualTypeOf<{
      privateKey: Hex.Hex
      publicKey: Hex.Hex
    }>()
    expectTypeOf(SlhDsaSha2_256s.createKeyPair({ as: 'Bytes' })).toEqualTypeOf<{
      privateKey: Bytes.Bytes
      publicKey: Bytes.Bytes
    }>()
    expectTypeOf(
      SlhDsaSha2_256s.sign({
        payload: '0x',
        prehash: 'sha512',
        privateKey: '0x',
      }),
    ).toEqualTypeOf<Hex.Hex>()
    expectTypeOf(
      SlhDsaSha2_256s.verify({
        payload: '0x',
        prehash: true,
        publicKey: '0x',
        signature: '0x',
      }),
    ).toEqualTypeOf<boolean>()
  })
})
