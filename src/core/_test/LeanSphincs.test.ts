import * as workerThreads from 'node:worker_threads'
import { Bytes, Hex, LeanSphincs } from 'ox'
import { describe, expect, test } from 'vitest'

const privateKey = Hex.fromBytes(new Uint8Array(32).fill(7))
const payload = Hex.fromBytes(new Uint8Array(40).fill(1))
const signingKey = LeanSphincs.getSigningKey({ privateKey })
const publicKey = LeanSphincs.getPublicKey({ privateKey })
const signature = LeanSphincs.sign({ payload, signingKey })

/** Key generation takes seconds; a loaded CI runner needs more than the default. */
const timeout = 60_000

describe('constants', () => {
  test('default', () => {
    expect({
      payloadSize: LeanSphincs.payloadSize,
      privateKeySize: LeanSphincs.privateKeySize,
      publicKeySize: LeanSphincs.publicKeySize,
      signatureLimits: LeanSphincs.signatureLimits,
      signatureSize: LeanSphincs.signatureSize,
    }).toMatchInlineSnapshot(`
      {
        "payloadSize": 40,
        "privateKeySize": 32,
        "publicKeySize": 40,
        "signatureLimits": {
          "automated": 33981680,
          "standard": 130687,
        },
        "signatureSize": 6772,
      }
    `)
  })
})

describe('randomPrivateKey', () => {
  test('default', () => {
    expect(LeanSphincs.randomPrivateKey()).toMatch(/^0x[0-9a-f]{64}$/)
  })

  test('options: as', () => {
    const privateKey = LeanSphincs.randomPrivateKey({ as: 'Bytes' })
    expect(privateKey).toBeInstanceOf(Uint8Array)
    expect(privateKey).toHaveLength(LeanSphincs.privateKeySize)
  })
})

describe('createKeyPair', () => {
  test(
    'default',
    () => {
      const { privateKey, publicKey } = LeanSphincs.createKeyPair()
      expect(privateKey).toMatch(/^0x[0-9a-f]{64}$/)
      expect(publicKey).toMatch(/^0x[0-9a-f]{80}$/)
    },
    timeout,
  )
})

describe('getPublicKey', () => {
  test('default', () => {
    expect(publicKey).toMatchInlineSnapshot(
      `"0xdedd17468941fe8574a80294d9894bac34698a7f4c758751af50b473b45bc6a5bed4aedaf88acfb3"`,
    )
  })

  test('options: as', () => {
    expect(LeanSphincs.getPublicKey({ as: 'Bytes', privateKey })).toStrictEqual(
      Bytes.fromHex(publicKey),
    )
  })

  test('error: private key size', () => {
    expect(() =>
      LeanSphincs.getPublicKey({ privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })
})

describe('getSigningKey', () => {
  test('default', () => {
    expect({
      publicKey: Hex.concat(
        Hex.slice(signingKey, 32, 52),
        Hex.slice(signingKey, 84, 104),
      ),
      size: Hex.size(signingKey),
    }).toMatchInlineSnapshot(`
      {
        "publicKey": "0xdedd17468941fe8574a80294d9894bac34698a7f4c758751af50b473b45bc6a5bed4aedaf88acfb3",
        "size": 41245,
      }
    `)
  })

  test(
    'behavior: leaves a Buffer private key intact',
    () => {
      const key = Buffer.from(Bytes.fromHex(privateKey))
      expect(LeanSphincs.getSigningKey({ privateKey: key })).toBe(signingKey)
      expect(Hex.fromBytes(key)).toBe(privateKey)
    },
    timeout,
  )

  test(
    'behavior: private key that another thread writes',
    async () => {
      const shared = new Uint8Array(new SharedArrayBuffer(32))
      shared.set(Bytes.fromHex(privateKey))

      // The key matches the key of the seed it stores, whichever that was.
      const consistent = await whileWriting(shared, 'bytes[0] ^= 1', () => {
        const key = LeanSphincs.getSigningKey({
          as: 'Bytes',
          privateKey: shared,
        })
        const again = LeanSphincs.getSigningKey({
          as: 'Bytes',
          privateKey: key.slice(0, 32),
        })
        return Bytes.isEqual(key, again)
      })
      expect(consistent).toMatchInlineSnapshot(`true`)
    },
    timeout,
  )

  test('error: private key size', () => {
    expect(() =>
      LeanSphincs.getSigningKey({ privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })
})

describe('sign', () => {
  test('default', () => {
    expect(Hex.size(signature)).toBe(LeanSphincs.signatureSize)
    expect(LeanSphincs.verify({ payload, publicKey, signature })).toBe(true)
  })

  test(
    'options: privateKey',
    () => {
      expect(LeanSphincs.sign({ payload, privateKey })).toBe(signature)
    },
    timeout,
  )

  test('options: as', () => {
    expect(
      LeanSphincs.sign({ as: 'Bytes', payload, signingKey }),
    ).toStrictEqual(Bytes.fromHex(signature))
  })

  test('error: signing key', () => {
    expect(() =>
      LeanSphincs.sign({ payload, signingKey: Hex.slice(signingKey, 1) }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidSigningKeyError: Signing key is not a standard or automated signing key (41244 bytes).]`,
    )
  })

  test('error: payload size', () => {
    expect(() =>
      LeanSphincs.sign({ payload: '0xdeadbeef', signingKey }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPayloadSizeError: Payload must be exactly 40 bytes. Received 4 bytes.]`,
    )
  })

  test('error: private key size', () => {
    expect(() =>
      LeanSphincs.sign({ payload, privateKey: '0x01' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 1 bytes.]`,
    )
  })
})

describe('verify', () => {
  test('behavior: another payload', () => {
    expect(
      LeanSphincs.verify({
        payload: Hex.fromBytes(new Uint8Array(40).fill(2)),
        publicKey,
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: sizes', () => {
    expect(LeanSphincs.verify({ payload: '0x01', publicKey, signature })).toBe(
      false,
    )
    expect(LeanSphincs.verify({ payload, publicKey: '0x01', signature })).toBe(
      false,
    )
    expect(
      LeanSphincs.verify({
        payload,
        publicKey,
        signature: Hex.concat(signature, '0x00'),
      }),
    ).toBe(false)
  })
})

/**
 * Calls `fn` while a worker thread runs `write` on `shared` in a loop, as
 * another thread holding the same memory could.
 *
 * @internal
 */
async function whileWriting<result>(
  shared: Uint8Array,
  write: string,
  fn: () => result,
): Promise<result> {
  const flags = new Int32Array(new SharedArrayBuffer(8))
  const worker = new workerThreads.Worker(
    `
    const { workerData } = require('node:worker_threads')
    const bytes = new Uint8Array(workerData.buffer)
    const flags = new Int32Array(workerData.flags)
    Atomics.store(flags, 1, 1)
    Atomics.notify(flags, 1)
    while (Atomics.load(flags, 0) === 0) { ${write} }
    `,
    { eval: true, workerData: { buffer: shared.buffer, flags: flags.buffer } },
  )
  Atomics.wait(flags, 1, 0, 10_000)
  try {
    return fn()
  } finally {
    Atomics.store(flags, 0, 1)
    await new Promise((resolve) => worker.once('exit', resolve))
  }
}
