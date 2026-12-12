import { expectTypeOf, test } from 'vitest'
import type * as internal from '../../core/internal/leanSphincs.js'
import * as LeanSphincs from '../LeanSphincs.js'

test('engine returns every LeanSphincs primitive', () => {
  expectTypeOf<
    Awaited<ReturnType<typeof LeanSphincs.engine>>
  >().toEqualTypeOf<internal.Primitives>()
})

test('install and uninstall', () => {
  expectTypeOf(LeanSphincs.install).toEqualTypeOf<() => Promise<void>>()
  expectTypeOf(LeanSphincs.uninstall).toEqualTypeOf<() => void>()
})
