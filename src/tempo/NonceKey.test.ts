import { Hash, Hex } from 'ox'
import { NonceKey } from 'ox/tempo'
import { describe, expect, test } from 'vitest'

describe('from', () => {
  test('default', () => {
    const nonceKey = NonceKey.from(
      Hex.fromString('promo-claim:campaign-1:user-1'),
    )
    expect(Hex.fromNumber(nonceKey)).toMatchInlineSnapshot(
      `"0x2576a7ba4438543308e069c931027647ba7cba339ab0a527"`,
    )
  })

  test('behavior: deterministic', () => {
    const seed = Hex.fromString('promo-claim:campaign-1:user-1')
    expect(NonceKey.from(seed)).toBe(NonceKey.from(seed))
  })

  test('behavior: accepts bytes', () => {
    expect(NonceKey.from(new TextEncoder().encode('seed'))).toBe(
      NonceKey.from(Hex.fromString('seed')),
    )
  })

  test('behavior: never uses the reserved subblock prefix', () => {
    // About 1 in 256 of these seeds hash to a value starting with 0x5b.
    let prefixed = 0
    for (let i = 0; i < 2048; i++) {
      const seed = Hex.fromNumber(i, { size: 32 })
      if (Hash.keccak256(seed).startsWith('0x5b')) prefixed++
      const nonceKey = NonceKey.from(seed)
      expect(nonceKey < 2n ** 192n).toBe(true)
      expect(NonceKey.validate(nonceKey)).toBe(true)
    }
    expect(prefixed).toBeGreaterThan(0)
  })
})

describe('assert', () => {
  test('default', () => {
    expect(() => NonceKey.assert(1n)).not.toThrow()
    expect(() => NonceKey.assert(0x5an << 248n)).not.toThrow()
    expect(() => NonceKey.assert(2n ** 256n - 1n)).not.toThrow()
  })

  test('error: reserved subblock prefix', () => {
    expect(() =>
      NonceKey.assert(0x5bn << 248n),
    ).toThrowErrorMatchingInlineSnapshot(`
      [NonceKey.ReservedPrefixError: Nonce key 0x5b00000000000000000000000000000000000000000000000000000000000000 uses the subblock prefix (0x5b) that Tempo reserves.

      Tempo rejects these transactions before they reach a block. Use \`NonceKey.from\` to derive a key from a seed.]
    `)
  })

  test('error: reserved subblock prefix with other bytes set', () => {
    expect(() =>
      NonceKey.assert(
        0x5bbfb552bbabc13df5e63e9d959000a945c122b12d2329b50970af93466c819fn,
      ),
    ).toThrow(NonceKey.ReservedPrefixError)
  })
})

describe('validate', () => {
  test('default', () => {
    expect(NonceKey.validate(1n)).toBe(true)
    expect(NonceKey.validate(0x5bn)).toBe(true)
    expect(NonceKey.validate(0x5bn << 248n)).toBe(false)
  })
})
