import { Engine, SlhDsaShake128s } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as Wasm from '../../wasm/SlhDsaShake128s.js'
import * as FastSlhDsa from '../FastSlhDsa.js'

// fastslhdsa is an optional peer dependency (`pnpm fastslhdsa:setup`).
// `FASTSLHDSA=1`, set by its CI job, runs its tests even when it fails to load.
// The per-parameter-set suites check its signatures against the vectors.
const fastslhdsa =
  process.env.FASTSLHDSA === '1' ||
  (await FastSlhDsa.engine().then(
    () => true,
    () => false,
  ))

describe.runIf(fastslhdsa)('engine', () => {
  test('behavior: covers every parameter set without installing', async () => {
    const engine = await FastSlhDsa.engine({ threads: 'auto' })

    expect(
      Object.fromEntries(
        Object.entries(engine).map(([slot, value]) => [
          slot,
          Object.keys(value).sort(),
        ]),
      ),
    ).toMatchInlineSnapshot(`
      {
        "SlhDsaSha2_128s": [
          "keygen",
          "randomSecretKey",
          "sign",
          "signer",
          "verify",
        ],
        "SlhDsaSha2_256s": [
          "keygen",
          "randomSecretKey",
          "sign",
          "signer",
          "verify",
        ],
        "SlhDsaShake128s": [
          "keygen",
          "randomSecretKey",
          "sign",
          "signer",
          "verify",
        ],
        "SlhDsaShake256s": [
          "keygen",
          "randomSecretKey",
          "sign",
          "signer",
          "verify",
        ],
      }
    `)
    expect(Engine.get()).toMatchInlineSnapshot('{}')
  })
})

describe.runIf(fastslhdsa)('install', () => {
  test('behavior: routes the public API through fastslhdsa', async () => {
    const installed = await FastSlhDsa.install({ threads: 2 })
    const wasm = await Wasm.engine()
    const seed = new Uint8Array(48).fill(4)
    const { publicKey, secretKey } = wasm.keygen(seed)

    expect(Object.keys(Engine.get()).sort()).toEqual(
      Object.keys(installed).sort(),
    )
    expect(Engine.get().SlhDsaShake128s!.signer).toBe(
      installed.SlhDsaShake128s.signer,
    )
    expect(
      SlhDsaShake128s.sign({
        as: 'Bytes',
        payload: '0xdeadbeef',
        privateKey: secretKey,
      }),
    ).toEqual(
      wasm.sign(Uint8Array.of(0xde, 0xad, 0xbe, 0xef), secretKey, {
        extraEntropy: false,
      }),
    )
    expect(
      SlhDsaShake128s.getPublicKey({ as: 'Bytes', privateKey: secretKey }),
    ).toEqual(publicKey)
  })
})

describe.runIf(!fastslhdsa)('without fastslhdsa', () => {
  test('error: rejects', async () => {
    await expect(FastSlhDsa.install()).rejects
      .toThrowErrorMatchingInlineSnapshot(`
      [FastSlhDsa.UnsupportedError: fastslhdsa is not available.

      Install the optional fastslhdsa peer dependency, which needs Zig 0.17.1 to build:
      pnpm add "github:gakonst/fastslhdsa#path:/bindings/node"]
    `)
    expect(Engine.get()).toMatchInlineSnapshot('{}')
  })
})
