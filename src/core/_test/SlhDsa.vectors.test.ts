import * as fs from 'node:fs'
import * as path from 'node:path'
import { Bytes, Hash, Hex, SlhDsa } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as slhDsa from '../internal/slhDsa.js'

/**
 * NIST ACVP vectors for every SLH-DSA parameter set. The external interface
 * (pure SLH-DSA with a context) runs through `SlhDsa`; the internal interface
 * runs through the FIPS 205 internal functions. See
 * `test/vectors/slh-dsa/README.md` for the subset.
 */

type Vectors = Record<
  SlhDsa.ParameterSet,
  {
    keyGen: readonly { privateKey: string; publicKey: string; seed: string }[]
    sigGen: readonly {
      context: string
      deterministic: boolean
      internal: boolean
      message: string
      privateKey: string
      random: string
      signatureSha256: string
      tcId: number
    }[]
    sigVer: readonly {
      context: string
      internal: boolean
      message: string
      publicKey: string
      reason: string
      signature: string
      tcId: number
      valid: boolean
    }[]
  }
>

const vectors = JSON.parse(
  fs.readFileSync(
    path.join(import.meta.dirname, '../../../test/vectors/slh-dsa/acvp.json'),
    'utf8',
  ),
) as Vectors

const hex = (value: string) => `0x${value}` as Hex.Hex

describe.each(Object.keys(vectors) as SlhDsa.ParameterSet[])(
  '%s',
  (parameterSet) => {
    const { keyGen, sigGen, sigVer } = vectors[parameterSet]
    const p = slhDsa.parameters[parameterSet]

    test('keyGen', { timeout: 60_000 }, () => {
      for (const { privateKey, publicKey, seed } of keyGen) {
        const derived = SlhDsa.fromSeed(hex(seed), { parameterSet })
        expect(derived).toEqual(hex(privateKey))
        expect(SlhDsa.getPublicKey({ privateKey: derived })).toEqual(
          hex(publicKey),
        )
      }
    })

    test.runIf(sigGen.length > 0)('sigGen', { timeout: 60_000 }, () => {
      for (const v of sigGen) {
        const privateKey = Bytes.fromHex(hex(v.privateKey))
        const signature = (() => {
          if (v.internal)
            return slhDsa.sign(
              p,
              Bytes.fromHex(hex(v.message)),
              privateKey,
              v.deterministic
                ? privateKey.subarray(2 * p.n, 3 * p.n)
                : Bytes.fromHex(hex(v.random)),
            )
          return SlhDsa.sign({
            as: 'Bytes',
            context: hex(v.context),
            extraEntropy: v.deterministic ? false : hex(v.random),
            parameterSet,
            payload: hex(v.message),
            privateKey,
          })
        })()
        expect([v.tcId, Hash.sha256(signature, { as: 'Hex' })]).toEqual([
          v.tcId,
          hex(v.signatureSha256),
        ])
      }
    })

    test.runIf(sigVer.length > 0)('sigVer', () => {
      for (const v of sigVer) {
        const valid = v.internal
          ? slhDsa.verify(
              p,
              Bytes.fromHex(hex(v.message)),
              Bytes.fromHex(hex(v.signature)),
              Bytes.fromHex(hex(v.publicKey)),
            )
          : SlhDsa.verify({
              context: hex(v.context),
              parameterSet,
              payload: hex(v.message),
              publicKey: hex(v.publicKey),
              signature: hex(v.signature),
            })
        expect([v.tcId, v.reason, valid]).toEqual([v.tcId, v.reason, v.valid])
      }
    })
  },
)
