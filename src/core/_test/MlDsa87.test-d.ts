import { type Bytes, type Hex, MlDsa87 } from 'ox'
import { describe, expectTypeOf, test } from 'vitest'

describe('MlDsa87', () => {
  test('return types', () => {
    expectTypeOf(MlDsa87.createKeyPair()).toEqualTypeOf<{
      privateKey: Hex.Hex
      publicKey: Hex.Hex
    }>()
    expectTypeOf(MlDsa87.createKeyPair({ as: 'Bytes' })).toEqualTypeOf<{
      privateKey: Bytes.Bytes
      publicKey: Bytes.Bytes
    }>()
    expectTypeOf(
      MlDsa87.sign({ payload: '0x', privateKey: '0x' }),
    ).toEqualTypeOf<Hex.Hex>()
    expectTypeOf(
      MlDsa87.sign({ as: 'Bytes', payload: '0x', privateKey: '0x' }),
    ).toEqualTypeOf<Bytes.Bytes>()
    expectTypeOf(
      MlDsa87.verify({ payload: '0x', publicKey: '0x', signature: '0x' }),
    ).toEqualTypeOf<boolean>()
  })
})
