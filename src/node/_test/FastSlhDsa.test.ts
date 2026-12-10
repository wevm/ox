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

describe.runIf(fastslhdsa)('engine: input handling', () => {
  const payload = Uint8Array.of(0xde, 0xad, 0xbe, 0xef)
  const seed = Uint8Array.from({ length: 48 }, (_, i) => i)

  test('behavior: leaves caller-owned Buffer seeds and keys intact', async () => {
    const { SlhDsaShake128s: engine } = await FastSlhDsa.engine({ threads: 1 })
    const seedBuffer = Buffer.from(seed)
    const { publicKey, secretKey } = engine.keygen(seedBuffer)
    expect(Uint8Array.from(seedBuffer)).toEqual(seed)

    const privateKey = Buffer.from(secretKey)
    const signature = engine.sign(payload, privateKey, { extraEntropy: false })
    expect(Uint8Array.from(privateKey)).toEqual(secretKey)
    expect(engine.verify(signature, payload, publicKey, {})).toBe(true)

    const signer = engine.signer({ privateKey })
    signer.sign(payload, { extraEntropy: new Uint8Array(16).fill(9) })
    expect(Uint8Array.from(privateKey)).toEqual(secretKey)
    expect(
      engine.verify(
        signer.sign(payload, { extraEntropy: false }),
        payload,
        publicKey,
        {},
      ),
    ).toBe(true)
    signer.close()
    expect(Uint8Array.from(privateKey)).toEqual(secretKey)

    const seeded = engine.signer({ seed: seedBuffer })
    seeded.close()
    expect(Uint8Array.from(seedBuffer)).toEqual(seed)
  })

  test('error: rejects unknown prehash names', async () => {
    const { SlhDsaShake128s: engine } = await FastSlhDsa.engine({ threads: 1 })
    const { publicKey, secretKey } = engine.keygen(seed)
    const signature = engine.sign(payload, secretKey, { extraEntropy: false })

    expect(() =>
      engine.sign(payload, secretKey, {
        extraEntropy: false,
        prehash: 'md5' as never,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.InvalidPrehashError: Prehash "md5" is not supported.

      Supported: sha256, sha512, shake128, shake256]
    `)
    expect(() =>
      engine.verify(signature, payload, publicKey, {
        prehash: 'toString' as never,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [SlhDsa.InvalidPrehashError: Prehash "toString" is not supported.

      Supported: sha256, sha512, shake128, shake256]
    `)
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
