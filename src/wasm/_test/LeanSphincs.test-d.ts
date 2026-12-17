import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as core_LeanSphincs from '../../core/LeanSphincs.js'
import * as LeanSphincs from '../LeanSphincs.js'

type Slot = Awaited<ReturnType<typeof LeanSphincs.engine>>

test('return type exposes every LeanSphincs primitive', () => {
  expectTypeOf<Slot['getSigningKey']>().toEqualTypeOf<
    NonNullable<Engine.LeanSphincs['getSigningKey']>
  >()
  expectTypeOf<Slot['sign']>().toEqualTypeOf<
    NonNullable<Engine.LeanSphincs['sign']>
  >()
  expectTypeOf<Slot['verify']>().toEqualTypeOf<
    NonNullable<Engine.LeanSphincs['verify']>
  >()
})

test('the WASM namespace exposes the public LeanSphincs API', () => {
  expectTypeOf(LeanSphincs.createKeyPair).toEqualTypeOf(
    core_LeanSphincs.createKeyPair,
  )
  expectTypeOf(LeanSphincs.getPublicKey).toEqualTypeOf(
    core_LeanSphincs.getPublicKey,
  )
  expectTypeOf(LeanSphincs.getSigningKey).toEqualTypeOf(
    core_LeanSphincs.getSigningKey,
  )
  expectTypeOf(LeanSphincs.sign).toEqualTypeOf(core_LeanSphincs.sign)
  expectTypeOf(LeanSphincs.verify).toEqualTypeOf(core_LeanSphincs.verify)
})
