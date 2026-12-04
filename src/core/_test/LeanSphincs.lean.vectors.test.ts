import { readFileSync } from 'node:fs'
import { type Hex, LeanSphincs } from 'ox'
import { describe, expect, test } from 'vp/test'

/**
 * Vectors from the transcription of sphincs.art's Lean model of leanSPHINCS in
 * `proofs/lean/OxProofs/LeanSphincs`, run with Keccak-256:
 *
 * - `configuration`: the 59 configurations with a lifetime theorem in
 *   upstream `FORS/Main.lean`, with their limits and signature sizes.
 * - `sign`: the public key and signature the model computes from a seed and a
 *   message, and the model's verdict on the signature with one bit flipped in
 *   each region, on another payload or public key, and at the wrong length.
 * - `verify`: the model's verdict on each signature of sphincs.art's EVM tests
 *   (`test/vectors/lean-sphincs/evm.json`, signed by its Python reference and
 *   its Rust crate), which must also be the verdict the EVM tests expect.
 */

type Described = {
  code: LeanSphincs.Code
  keptHeight?: number | undefined
  lifetime: LeanSphincs.Lifetime
  shape: 'layered' | 'pruned'
}

type Vector =
  | (Described & {
      forsHeight: number
      forsTrees: number
      height: number
      keptHeight: number
      layerHeights: readonly number[]
      signatureLimit: number
      signatureSize: number
      type: 'configuration'
    })
  | (Described & {
      cases: readonly {
        name: string
        payload: Hex.Hex
        publicKey: Hex.Hex
        signature: Hex.Hex
        valid: boolean
      }[]
      payload: Hex.Hex
      privateKey: Hex.Hex
      publicKey: Hex.Hex
      signature: Hex.Hex
      type: 'sign'
    })
  | { case: string; type: 'verify'; valid: boolean; verifier: string }
  | { error: string; type?: undefined }

type EvmVector = {
  case: string
  code: LeanSphincs.Code
  lifetime: LeanSphincs.Lifetime
  payload: Hex.Hex
  publicKey: Hex.Hex
  shape: 'layered' | 'pruned'
  signature: Hex.Hex
  valid: boolean
  verifier: string
}

const read = (path: string) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

const vectors = read(
  '../../../test/vectors/lean/lean-sphincs.json',
) as readonly Vector[]
const evm = read(
  '../../../test/vectors/lean-sphincs/evm.json',
) as readonly EvmVector[]

function toParameters(described: Described) {
  const { code, keptHeight, lifetime, shape } = described
  if (shape === 'layered')
    return LeanSphincs.parameters({ code, lifetime, shape })
  return LeanSphincs.parameters({
    code,
    keptHeight: keptHeight!,
    lifetime,
    shape,
  })
}

describe('parameters', () => {
  const configurations = vectors.filter((v) => v.type === 'configuration')

  test('vectors are well formed', () => {
    expect(vectors.filter((v) => 'error' in v)).toMatchInlineSnapshot(`[]`)
    expect(configurations.length).toMatchInlineSnapshot(`59`)
  })

  test('every proven configuration, as the model states it', () => {
    for (const { type: _, ...vector } of configurations)
      expect(toParameters(vector)).toEqual(vector)
  })

  test('no other kept height', () => {
    const proven = new Set(
      configurations.map(
        (c) => `${c.code} ${c.lifetime} ${c.shape} ${c.keptHeight}`,
      ),
    )
    for (const code of ['compact', 'signer'] as const)
      for (const lifetime of [24, 26, 28, 30, 32] as const)
        for (let keptHeight = 0; keptHeight <= 28; keptHeight++) {
          const accepted = (() => {
            try {
              toParameters({ code, keptHeight, lifetime, shape: 'pruned' })
              return true
            } catch {
              return false
            }
          })()
          expect(accepted).toBe(
            proven.has(`${code} ${lifetime} pruned ${keptHeight}`),
          )
        }
  })
})

describe('sign', () => {
  const signed = vectors.filter((v) => v.type === 'sign')

  test('vectors are well formed', () => {
    expect(signed.map((v) => `${v.code} ${v.shape} 2^${v.lifetime}`))
      .toMatchInlineSnapshot(`
      [
        "signer pruned 2^24",
        "signer layered 2^24",
        "compact layered 2^24",
        "signer pruned 2^26",
      ]
    `)
  })

  test.each(signed.map((v) => [`${v.code} ${v.shape} 2^${v.lifetime}`, v]))(
    '%s: the model’s key, signature and verdicts',
    (_, vector) => {
      const parameters = toParameters(vector)
      const { payload, privateKey } = vector
      expect(LeanSphincs.getPublicKey({ parameters, privateKey })).toBe(
        vector.publicKey,
      )
      expect(LeanSphincs.sign({ parameters, payload, privateKey })).toBe(
        vector.signature,
      )
      for (const { name, valid, ...options } of vector.cases)
        expect([name, LeanSphincs.verify({ parameters, ...options })]).toEqual([
          name,
          valid,
        ])
    },
    120_000,
  )
})

describe('verify', () => {
  const verdicts = vectors.filter((v) => v.type === 'verify')

  test('every EVM test signature has a verdict', () => {
    expect(verdicts.length).toBe(evm.length)
    expect(evm.length).toMatchInlineSnapshot(`90`)
  })

  test('the model’s verdict and the EVM tests’ agree', () => {
    for (const [i, vector] of evm.entries()) {
      const verdict = verdicts[i]!
      expect([verdict.verifier, verdict.case]).toEqual([
        vector.verifier,
        vector.case,
      ])
      expect([vector.verifier, vector.case, verdict.valid]).toEqual([
        vector.verifier,
        vector.case,
        vector.valid,
      ])
    }
  })

  test.each(evm.map((v) => [`${v.verifier} ${v.case}`, v]))(
    '%s',
    (_, vector) => {
      const { code, lifetime, payload, publicKey, shape, signature } = vector
      // The verifier does not read the kept height: verify under the full key.
      const parameters = toParameters({
        code,
        keptHeight: toParameters({
          code,
          keptHeight: code === 'signer' ? 8 : 12,
          lifetime,
          shape,
        }).height,
        lifetime,
        shape,
      })
      expect(
        LeanSphincs.verify({ parameters, payload, publicKey, signature }),
      ).toBe(vector.valid)
    },
  )
})
