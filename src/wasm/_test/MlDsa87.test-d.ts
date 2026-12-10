import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as core_MlDsa87 from '../../core/MlDsa87.js'
import * as MlDsa87 from '../MlDsa87.js'

type Slot = Awaited<ReturnType<typeof MlDsa87.engine>>

test('return type exposes only deterministic MlDsa87 primitives', () => {
  expectTypeOf<Slot['getPublicKey']>().toEqualTypeOf<
    NonNullable<Engine.MlDsa['getPublicKey']>
  >()
  expectTypeOf<Slot['sign']>().toEqualTypeOf<
    NonNullable<Engine.MlDsa['sign']>
  >()
  expectTypeOf<Slot['verify']>().toEqualTypeOf<
    NonNullable<Engine.MlDsa['verify']>
  >()
  expectTypeOf<Slot>().not.toHaveProperty('randomSecretKey')
})

test('the WASM namespace exposes the public MlDsa87 API', () => {
  expectTypeOf(MlDsa87.getPublicKey).toEqualTypeOf(core_MlDsa87.getPublicKey)
  expectTypeOf(MlDsa87.randomPrivateKey).toEqualTypeOf(
    core_MlDsa87.randomPrivateKey,
  )
  expectTypeOf(MlDsa87.sign).toEqualTypeOf(core_MlDsa87.sign)
  expectTypeOf(MlDsa87.verify).toEqualTypeOf(core_MlDsa87.verify)
})
