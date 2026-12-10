import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as core_SlhDsaSha2_256s from '../../core/SlhDsaSha2_256s.js'
import * as NodeSlhDsaSha2_256s from '../SlhDsaSha2_256s.js'

type Slot = Awaited<ReturnType<typeof NodeSlhDsaSha2_256s.engine>>

test('every implemented primitive is present', () => {
  expectTypeOf<Slot['randomSecretKey']>().toEqualTypeOf<() => Uint8Array>()
  expectTypeOf<Slot['sign']>().toEqualTypeOf<
    NonNullable<Engine.SlhDsa['sign']>
  >()
  expectTypeOf<Slot['verify']>().toEqualTypeOf<
    NonNullable<Engine.SlhDsa['verify']>
  >()
})

test('seeded keygen, signers, and getPublicKey are absent', () => {
  expectTypeOf<Slot>().not.toHaveProperty('keygen')
  expectTypeOf<Slot>().not.toHaveProperty('signer')
  expectTypeOf<Slot>().not.toHaveProperty('getPublicKey')
})

test('the result is the raw slot', () => {
  expectTypeOf<{ SlhDsaSha2_256s: Slot }>().toExtend<Engine.Engine>()
})

test('the Node namespace exposes the public SlhDsaSha2_256s API', () => {
  expectTypeOf(NodeSlhDsaSha2_256s.sign).toEqualTypeOf(
    core_SlhDsaSha2_256s.sign,
  )
})
