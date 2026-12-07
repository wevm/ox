import { expectTypeOf, test } from 'vp/test'
import type * as Engine from '../../core/Engine.js'
import * as core_SlhDsaSha2_128s from '../../core/SlhDsaSha2_128s.js'
import * as NodeSlhDsaSha2_128s from '../SlhDsaSha2_128s.js'

type Slot = Awaited<ReturnType<typeof NodeSlhDsaSha2_128s.engine>>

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
  expectTypeOf<{ SlhDsaSha2_128s: Slot }>().toExtend<Engine.Engine>()
})

test('the Node namespace exposes the public SlhDsaSha2_128s API', () => {
  expectTypeOf(NodeSlhDsaSha2_128s.sign).toEqualTypeOf(
    core_SlhDsaSha2_128s.sign,
  )
})

test('threads applies to fastslhdsa only', () => {
  NodeSlhDsaSha2_128s.engine({ threads: 'auto' })
  NodeSlhDsaSha2_128s.engine({ backend: 'fastslhdsa', threads: 4 })
  // @ts-expect-error node:crypto signs on one thread.
  NodeSlhDsaSha2_128s.engine({ backend: 'node:crypto', threads: 4 })
})
