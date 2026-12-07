import { Engine as CoreEngine } from 'ox'
import { Engine, Hash, SlhDsaSha2_128s } from 'ox/node'
import { describe, expect, test } from 'vp/test'

// Node.js before 24.8 has no SLH-DSA in node:crypto.
const supported = await SlhDsaSha2_128s.engine().then(
  () => true,
  () => false,
)
const slhDsa = [
  'SlhDsaSha2_128s',
  'SlhDsaSha2_256s',
  'SlhDsaShake128s',
  'SlhDsaShake256s',
]
const withoutSlhDsa = (slots: readonly string[]) =>
  slots.filter((slot) => !slhDsa.includes(slot))

describe('engine', () => {
  test('behavior: does not install', async () => {
    const engine = await Engine.engine()

    expect(withoutSlhDsa(Object.keys(engine))).toMatchInlineSnapshot(`
      [
        "Ed25519",
        "Hash",
        "Keystore",
        "Mnemonic",
        "P256",
        "X25519",
      ]
    `)
    expect(Engine.get()).toMatchInlineSnapshot('{}')
  })

  test('behavior: installs for the duration of a call', async () => {
    const node = await Engine.engine()
    const digest = Engine.with(node, () => Hash.sha256('0xdeadbeef'))

    expect(digest).toMatchInlineSnapshot(
      `"0x5f78c33274e43fa9de5659265c1d917e25c03722dcb0b8d27db8d5feaa813953"`,
    )
    expect(CoreEngine.get()).toMatchInlineSnapshot('{}')
  })
})

describe('install', () => {
  test('behavior: installs and returns what it installed', async () => {
    const engine = await Engine.install()

    expect(Engine.get()).toEqual(CoreEngine.get())
    expect(Object.keys(Engine.get())).toEqual(Object.keys(engine))
    expect(
      Object.fromEntries(
        Object.entries(Engine.get())
          .filter(([slot]) => !slhDsa.includes(slot))
          .map(([slot, value]) => [slot, Object.keys(value ?? {}).sort()]),
      ),
    ).toMatchInlineSnapshot(`
        {
          "Ed25519": [
            "getPublicKey",
            "sign",
            "toMontgomerySecret",
          ],
          "Hash": [
            "createRipemd160",
            "createSha256",
            "hmacSha256",
            "ripemd160",
            "sha256",
          ],
          "Keystore": [
            "aesCtrDecrypt",
            "aesCtrEncrypt",
            "pbkdf2Sha256",
            "pbkdf2Sha256Async",
          ],
          "Mnemonic": [
            "toSeed",
          ],
          "P256": [
            "getPublicKey",
          ],
          "X25519": [
            "getPublicKey",
            "getSharedSecret",
          ],
        }
      `)
  })

  test.runIf(supported)(
    'behavior: includes the SLH-DSA slots node:crypto supports',
    async () => {
      const engine = await Engine.install()

      expect(
        slhDsa.map((slot) =>
          // fastslhdsa, when installed, adds seeded `keygen` and `signer`.
          Object.keys(engine[slot as keyof typeof engine] ?? {})
            .filter(
              (primitive) => primitive !== 'keygen' && primitive !== 'signer',
            )
            .sort(),
        ),
      ).toMatchInlineSnapshot(`
        [
          [
            "randomSecretKey",
            "sign",
            "verify",
          ],
          [
            "randomSecretKey",
            "sign",
            "verify",
          ],
          [
            "randomSecretKey",
            "sign",
            "verify",
          ],
          [
            "randomSecretKey",
            "sign",
            "verify",
          ],
        ]
      `)
    },
  )

  test.runIf(!supported)(
    'behavior: omits SLH-DSA where node:crypto lacks it',
    async () => {
      const engine = await Engine.install()

      expect(slhDsa.filter((slot) => slot in engine)).toMatchInlineSnapshot(
        '[]',
      )
    },
  )

  test('behavior: leaves unsupported primitives on the default', async () => {
    await Engine.install()

    expect(Hash.keccak256('0xdeadbeef')).toMatchInlineSnapshot(
      `"0xd4fd4e189132273036449fc9e11198c739161b4c0116a9a2dccdfa1c492006f1"`,
    )
  })

  test('behavior: merges with later engines', async () => {
    await Engine.install()
    Engine.set({ Bls: { randomSecretKey: () => new Uint8Array(32) } })

    expect(withoutSlhDsa(Object.keys(Engine.get())).sort())
      .toMatchInlineSnapshot(`
      [
        "Bls",
        "Ed25519",
        "Hash",
        "Keystore",
        "Mnemonic",
        "P256",
        "X25519",
      ]
    `)
  })
})
