import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Bytes, SlhDsaSha2_256s as Core } from 'ox'
import { afterEach, describe, expect, test } from 'vitest'
import * as SlhDsaSha2_256s from '../SlhDsaSha2_256s.js'

const seed = Uint8Array.from({ length: 96 }, (_, i) => i)
const keys = Core.noble.keygen(seed)
const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)

afterEach(() => SlhDsaSha2_256s.uninstall())

// Noble takes seconds per SHA2-256s signature, so this suite checks one pure
// and one HashSLH-DSA signature; the SHA2-128s suite covers the shared wrapper
// paths exhaustively.
describe('engine', () => {
  test('behavior: matches noble keygen', async () => {
    const engine = await SlhDsaSha2_256s.engine()

    expect(engine.keygen(seed)).toEqual(keys)
  })
})

describe('install', () => {
  test('behavior: verifies the noble and OpenSSL fixture signatures', async () => {
    const fixture = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../../test/core/slhDsaSha2_256sSignature.json'),
        'utf8',
      ),
    )
    const context = Bytes.fromString(fixture.context)
    const { payload, publicKey } = fixture

    await SlhDsaSha2_256s.install()
    expect([
      Core.verify({
        context,
        payload,
        prehash: 'sha512',
        publicKey,
        signature: fixture.signature,
      }),
      Core.verify({
        context,
        payload,
        publicKey,
        signature: fixture.pureSignature,
      }),
      Core.verify({
        context,
        payload,
        publicKey,
        signature: fixture.signature,
      }),
    ]).toEqual([true, true, false])
  })

  // Noble 0.4 takes minutes per SHA2-256s signature on CI, so this signs only with WASM and
  // verifies through the noble default. The SHA2-128s suite compares signatures byte for byte.
  test(
    'behavior: signs signatures the noble default verifies',
    { timeout: 60_000 },
    async () => {
      const cases = [
        { context: Uint8Array.of(1, 2, 3), payload },
        { payload, prehash: 'sha512' },
      ] as const

      await SlhDsaSha2_256s.install()
      const signatures = cases.map((options) =>
        Core.sign({
          as: 'Bytes',
          extraEntropy: false,
          privateKey: keys.secretKey,
          ...options,
        }),
      )
      SlhDsaSha2_256s.uninstall()

      for (const [i, options] of cases.entries()) {
        const signature = signatures[i]!
        expect(
          Core.verify({ ...options, publicKey: keys.publicKey, signature }),
        ).toBe(true)
        const bad = signature.slice()
        bad[signature.length - 1]! ^= 1
        expect(
          Core.verify({
            ...options,
            publicKey: keys.publicKey,
            signature: bad,
          }),
        ).toBe(false)
      }
    },
  )
})
