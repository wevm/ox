import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as core_SlhDsaShake128s from '../../core/SlhDsaShake128s.js'
import * as NodeSlhDsaShake128s from '../SlhDsaShake128s.js'

type Slot = Awaited<ReturnType<typeof NodeSlhDsaShake128s.engine>>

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
  expectTypeOf<{ SlhDsaShake128s: Slot }>().toExtend<Engine.Engine>()
})

test('the Node namespace exposes the public SlhDsaShake128s API', () => {
  expectTypeOf(NodeSlhDsaShake128s.sign).toEqualTypeOf(
    core_SlhDsaShake128s.sign,
  )
})
