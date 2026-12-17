import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as core_MlDsa65 from '../../core/MlDsa65.js'
import * as MlDsa65 from '../MlDsa65.js'

type Slot = Awaited<ReturnType<typeof MlDsa65.engine>>

test('return type exposes only deterministic MlDsa65 primitives', () => {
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

test('the WASM namespace exposes the public MlDsa65 API', () => {
  expectTypeOf(MlDsa65.getPublicKey).toEqualTypeOf(core_MlDsa65.getPublicKey)
  expectTypeOf(MlDsa65.randomPrivateKey).toEqualTypeOf(
    core_MlDsa65.randomPrivateKey,
  )
  expectTypeOf(MlDsa65.sign).toEqualTypeOf(core_MlDsa65.sign)
  expectTypeOf(MlDsa65.verify).toEqualTypeOf(core_MlDsa65.verify)
})
