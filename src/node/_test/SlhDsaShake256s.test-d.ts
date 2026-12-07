import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as core_SlhDsaShake256s from '../../core/SlhDsaShake256s.js'
import * as NodeSlhDsaShake256s from '../SlhDsaShake256s.js'

type Slot = Awaited<ReturnType<typeof NodeSlhDsaShake256s.engine>>

test('every implemented primitive is present', () => {
  expectTypeOf<Slot['randomSecretKey']>().toEqualTypeOf<() => Uint8Array>()
  expectTypeOf<Slot['sign']>().toEqualTypeOf<
    NonNullable<Engine.SlhDsa['sign']>
  >()
  expectTypeOf<Slot['verify']>().toEqualTypeOf<
    NonNullable<Engine.SlhDsa['verify']>
  >()
})

test('seeded keygen is optional, and getPublicKey is absent', () => {
  expectTypeOf<Slot['keygen']>().toEqualTypeOf<
    NonNullable<Engine.SlhDsa['keygen']> | undefined
  >()
  expectTypeOf<Slot>().not.toHaveProperty('getPublicKey')
})

test('the result is the raw slot', () => {
  expectTypeOf<{ SlhDsaShake256s: Slot }>().toExtend<Engine.Engine>()
})

test('the Node namespace exposes the public SlhDsaShake256s API', () => {
  expectTypeOf(NodeSlhDsaShake256s.sign).toEqualTypeOf(
    core_SlhDsaShake256s.sign,
  )
})
