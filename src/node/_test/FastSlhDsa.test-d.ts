import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as FastSlhDsa from '../FastSlhDsa.js'

type Result = Awaited<ReturnType<typeof FastSlhDsa.engine>>

test('every slot carries seeded keygen and signers', () => {
  expectTypeOf<Result['SlhDsaShake128s']['keygen']>().toEqualTypeOf<
    NonNullable<Engine.SlhDsa['keygen']>
  >()
  expectTypeOf<Result['SlhDsaSha2_256s']['signer']>().toEqualTypeOf<
    NonNullable<Engine.SlhDsa['signer']>
  >()
  expectTypeOf<Result>().toExtend<Engine.Engine>()
})

test('threads takes a count or auto', () => {
  expectTypeOf<FastSlhDsa.install.Options['threads']>().toEqualTypeOf<
    number | 'auto' | undefined
  >()
})
