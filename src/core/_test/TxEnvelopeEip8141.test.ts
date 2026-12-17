import { encodeRlp, keccak256 } from 'ethers'
import {
  Address,
  Blobs,
  Frame,
  FrameSignature,
  Hex,
  P256,
  Rlp,
  RpcTransport,
  Secp256k1,
  Transaction,
  TransactionEnvelope,
  TransactionReceipt,
  TransactionRequest,
  TxEnvelopeEip8141,
} from 'ox'
import { z } from 'ox/zod'
import { describe, expect, test } from 'vp/test'
import { accounts } from '../../../test/constants/accounts.js'
import { rpcUrl } from '../../../test/frames/prool.js'

const rpc = RpcTransport.fromHttp(rpcUrl)

test('exports', () => {
  expect(Object.keys(TxEnvelopeEip8141).sort()).toMatchInlineSnapshot(`
    [
      "InvalidError",
      "assert",
      "deserialize",
      "from",
      "fromRpc",
      "getSignPayload",
      "hash",
      "serialize",
      "serializedType",
      "toRpc",
      "type",
      "validate",
    ]
  `)
})

describe('assert', () => {
  test('negative chainId', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: -1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: chainId must be an unsigned 256-bit integer; use bigint for large IDs.]`,
    )
  })

  test('fractional chainId', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1.5,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: chainId must be an unsigned 256-bit integer; use bigint for large IDs.]`,
    )
  })

  test('unsafe numeric chainId', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: Number.MAX_SAFE_INTEGER + 1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: chainId must be an unsigned 256-bit integer; use bigint for large IDs.]`,
    )
  })

  test('chainId exceeds 256 bits', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 2n ** 256n,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: chainId must be an unsigned 256-bit integer; use bigint for large IDs.]`,
    )
  })

  test('negative nonce', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{}],
        nonce: -1n,
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: nonce must be an unsigned 64-bit integer.]`,
    )
  })

  test('nonce exceeds 64 bits', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{}],
        nonce: 2n ** 64n,
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: nonce must be an unsigned 64-bit integer.]`,
    )
  })

  test('null nonce', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{}],
        nonce: null,
        sender: accounts[0].address,
      } as unknown as TxEnvelopeEip8141.TxEnvelopeEip8141),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: nonce must be an unsigned 64-bit integer.]`,
    )
  })

  test('negative fee cap', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{}],
        maxFee: -1n,
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: maxFee must be an unsigned 256-bit integer.]`,
    )
  })

  test('fee cap exceeds 256 bits', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{}],
        maxFee: 2n ** 256n,
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: maxFee must be an unsigned 256-bit integer.]`,
    )
  })

  test('rejects a half-byte versioned hash', () => {
    expect(() =>
      TxEnvelopeEip8141.from({
        blobVersionedHashes: [`0x01${'0'.repeat(61)}`],
        chainId: 1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toThrow('Blob versioned hashes must contain 32 bytes and version 0x01.')
  })

  test('invalid blob hash size', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        blobVersionedHashes: ['0x01'],
        chainId: 1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Blob versioned hashes must contain 32 bytes and version 0x01.]`,
    )
  })

  test('invalid blob hash version', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        blobVersionedHashes: [`0x02${'00'.repeat(31)}`],
        chainId: 1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Blob versioned hashes must contain 32 bytes and version 0x01.]`,
    )
  })

  test('empty frames', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Expected between 1 and 64 frames.]`,
    )
  })

  test('too many frames', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: Array.from({ length: 65 }, () => ({})),
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Expected between 1 and 64 frames.]`,
    )
  })

  test('combined gas exceeds 64 bits', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ executionGas: 2n ** 64n - 1n }, { stateGas: 1n }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Combined frame gas must be less than 2^64.]`,
    )
  })

  test('execution gas exceeds transaction cap', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ executionGas: 16_777_216n }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Transaction execution gas exceeds 16777216.]`,
    )
  })

  test('execution approval targets another account', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ flags: 'approveExecution', to: accounts[1].address }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Execution approval must target the sender.]`,
    )
  })

  test('atomic batch without a following frame', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ flags: 'atomicBatch' }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: An atomic batch requires a following DEFAULT or SENDER frame.]`,
    )
  })

  test('atomic batch followed by verification', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ flags: 'atomicBatch' }, { mode: 'verify' }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: An atomic batch requires a following DEFAULT or SENDER frame.]`,
    )
  })

  test('atomic batch followed by an assertion', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ flags: 'atomicBatch' }, { mode: 'assert' }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: An atomic batch requires a following DEFAULT or SENDER frame.]`,
    )
  })

  test('accepts trailing assertions', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ mode: 'sender' }, { mode: 'assert' }, { mode: 3 }],
        sender: accounts[0].address,
      }),
    ).not.toThrow()
  })

  test('frame after an assertion', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ mode: 'assert' }, { mode: 'sender' }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: ASSERT frames must be the last frames.]`,
    )
  })

  test('approval inside an atomic batch', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{ flags: 'atomicBatch' }, { flags: 'approvePayment' }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Atomic batches cannot contain approval frames.]`,
    )
  })

  test('invalid expiry calldata', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [
          {
            mode: 'verify',
            to: '0x81413f0cf12e9b6a49b1d0439e081c577d57ffff',
          },
        ],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Invalid or duplicate expiry verifier frame.]`,
    )
  })

  test('invalid sender', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({ chainId: 1, frames: [{}], sender: '0x' }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Address.InvalidAddressError: Address "0x" is invalid.

      Details: Address is not a 20 byte (40 hexadecimal character) value.]
    `)
  })
})

describe('deserialize', () => {
  test('default', () => {
    expect(
      TxEnvelopeEip8141.deserialize(
        '0x06e701c080941111111111111111111111111111111111111111c9c8808080c280808080c0c28080c0',
      ),
    ).toMatchInlineSnapshot(`
      {
        "blobVersionedHashes": [],
        "chainId": 1,
        "frames": [
          {
            "data": "0x",
            "executionGas": 0n,
            "flags": 0,
            "mode": 0,
            "stateGas": 0n,
            "value": 0n,
          },
        ],
        "maxFee": 0n,
        "maxPriorityFeePerGas": 0n,
        "nonce": 0n,
        "nonceKeys": [],
        "sender": "0x1111111111111111111111111111111111111111",
        "signatures": [],
        "type": "eip8141",
      }
    `)
  })

  test('unsigned signatures and large chainId', () => {
    const envelope = { chainId: 1, frames: [{}], sender: accounts[0].address }

    const input = {
      ...envelope,
      chainId: 2n ** 256n - 1n,
      signatures: [
        FrameSignature.from({ scheme: 'p256' }),
        FrameSignature.from({ scheme: 'secp256k1' }),
      ],
    }
    const decoded = TxEnvelopeEip8141.deserialize(
      TxEnvelopeEip8141.serialize(input),
    )
    expect(decoded.chainId).toBe(input.chainId)
    expect(decoded.signatures).toEqual(input.signatures)
  })

  test('missing body', () => {
    expect(() =>
      TxEnvelopeEip8141.deserialize('0x06' as TxEnvelopeEip8141.Serialized),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Hex.SliceOffsetOutOfBoundsError: Slice starting at offset \`1\` is out-of-bounds (size: \`1\`).]`,
    )
  })

  test('empty list', () => {
    expect(() =>
      TxEnvelopeEip8141.deserialize('0x06c0' as TxEnvelopeEip8141.Serialized),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Expected eight transaction fields.]`,
    )
  })

  test('truncated scalar', () => {
    expect(() =>
      TxEnvelopeEip8141.deserialize('0x06a0' as TxEnvelopeEip8141.Serialized),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Cursor.PositionOutOfBoundsError: Position \`32\` is out of bounds (\`0 < position < 1\`).]`,
    )
  })

  test('incorrect type', () => {
    expect(() =>
      TxEnvelopeEip8141.deserialize('0x05c0' as TxEnvelopeEip8141.Serialized),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Expected transaction type 0x06.]`,
    )
  })

  test('missing fields', () => {
    expect(() =>
      TxEnvelopeEip8141.deserialize('0x06c180' as TxEnvelopeEip8141.Serialized),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Expected eight transaction fields.]`,
    )
  })

  test('nonminimal integers', () => {
    const serialized =
      '0x06e701c080941111111111111111111111111111111111111111c9c8808080c280808080c0c28080c0'
    const fields = Rlp.toHex(Hex.slice(serialized, 1)) as Hex.Hex[]
    fields[0] = '0x0001'
    expect(() =>
      TxEnvelopeEip8141.deserialize(
        Hex.concat('0x06', Rlp.fromHex(fields)) as TxEnvelopeEip8141.Serialized,
      ),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Expected a minimally encoded integer.]`,
    )
  })
})

describe('from', () => {
  test('default', () => {
    expect(
      TxEnvelopeEip8141.from({
        chainId: 1,
        frames: [{ executionGas: 50000n }],
        sender: accounts[0].address,
      }),
    ).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "frames": [
          {
            "executionGas": 50000n,
          },
        ],
        "sender": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "type": "eip8141",
      }
    `)
  })

  test('serialized', () => {
    expect(
      TxEnvelopeEip8141.from(
        '0x06e701c080941111111111111111111111111111111111111111c9c8808080c280808080c0c28080c0',
      ),
    ).toMatchInlineSnapshot(`
      {
        "blobVersionedHashes": [],
        "chainId": 1,
        "frames": [
          {
            "data": "0x",
            "executionGas": 0n,
            "flags": 0,
            "mode": 0,
            "stateGas": 0n,
            "value": 0n,
          },
        ],
        "maxFee": 0n,
        "maxPriorityFeePerGas": 0n,
        "nonce": 0n,
        "nonceKeys": [],
        "sender": "0x1111111111111111111111111111111111111111",
        "signatures": [],
        "type": "eip8141",
      }
    `)
  })
})

describe('getSignPayload', () => {
  test.each([
    { scheme: 'secp256k1', signature: '0x' },
    { scheme: 'p256', signature: '0x' },
  ] as const)(
    'empty $scheme placeholders preserve the signing hash',
    (entry) => {
      const { signature: _, ...unsigned } = entry
      const envelope = {
        chainId: 1,
        frames: [{ executionGas: 50_000n, mode: 'sender' }],
        sender: accounts[0].address,
        signatures: [unsigned],
      } as const
      const input = {
        ...envelope,
        signatures: [entry],
      } as const
      expect(TxEnvelopeEip8141.getSignPayload(input)).toBe(
        TxEnvelopeEip8141.getSignPayload(envelope),
      )
      expect(TxEnvelopeEip8141.serialize(input)).toBe(
        TxEnvelopeEip8141.serialize(envelope),
      )
      expect(input.signatures[0].signature).toBe('0x')
    },
  )

  test('omitted nested defaults preserve the signing hash and encoding', () => {
    const envelope = TxEnvelopeEip8141.from({
      chainId: 1,
      frames: [{ executionGas: 50_000n, mode: 'sender' }],
      sender: accounts[0].address,
      signatures: [{ scheme: 'secp256k1' }],
    })
    const explicit = TxEnvelopeEip8141.from({
      ...envelope,
      frames: [Frame.from({ executionGas: 50_000n, mode: 'sender' })],
      signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
    })
    expect(TxEnvelopeEip8141.getSignPayload(envelope)).toBe(
      TxEnvelopeEip8141.getSignPayload(explicit),
    )
    expect(TxEnvelopeEip8141.serialize(envelope)).toBe(
      TxEnvelopeEip8141.serialize(explicit),
    )
  })

  test('default', () => {
    const envelope = {
      chainId: 1,
      frames: [{}],
      sender: '0x1111111111111111111111111111111111111111' as const,
    }
    expect(TxEnvelopeEip8141.getSignPayload(envelope)).toMatchInlineSnapshot(
      `"0xc40fc88afc4c1a6f9e625a46bccc3d6224a1ce9a0e87eca8fd8c374f6aff9a91"`,
    )
  })

  test('commits only the length of canonical-payload signature bytes without mutation', () => {
    const envelope = {
      chainId: 1,
      frames: [{}],
      sender: '0x1111111111111111111111111111111111111111' as const,
    }

    const canonical = FrameSignature.from('0xaabb')
    const explicit = FrameSignature.from({
      payload: `0x${'ab'.repeat(32)}`,
      signature: '0xccdd',
    })
    const input = { ...envelope, signatures: [canonical, explicit] }
    expect(TxEnvelopeEip8141.hash(input)).toBe(
      '0x591aeda206598a9c97d303f2e12b746b6f36bcc4d38f274a61bd9bdff45b3263',
    )
    const original = structuredClone(input)
    const expected =
      '0x47c15f093b1b40e00fbcb5a5371b31e7f60573c47945fc324974db36ccc8b44b'
    expect(TxEnvelopeEip8141.getSignPayload(input)).toBe(expected)
    expect(TxEnvelopeEip8141.hash(input, { presign: true })).toBe(expected)
    expect(TxEnvelopeEip8141.hash(input)).not.toBe(expected)
    expect(input).toEqual(original)
    expect(
      TxEnvelopeEip8141.getSignPayload({
        ...input,
        signatures: [FrameSignature.from('0xeeff'), explicit],
      }),
    ).toBe(expected)
    expect(
      TxEnvelopeEip8141.getSignPayload({
        ...input,
        signatures: [FrameSignature.from('0xaabbcc'), explicit],
      }),
    ).not.toBe(expected)
    expect(
      TxEnvelopeEip8141.getSignPayload({
        ...input,
        signatures: [
          canonical,
          FrameSignature.from({ ...explicit, signature: '0xee' }),
        ],
      }),
    ).not.toBe(expected)
  })

  test('signing digest remains stable after attaching a protocol signature', () => {
    const envelope = { chainId: 1, frames: [{}], sender: accounts[0].address }

    const input = {
      ...envelope,
      signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
    }
    const payload = TxEnvelopeEip8141.getSignPayload(input)
    const signature = Secp256k1.sign({
      payload,
      privateKey: accounts[0].privateKey,
    })
    const signed = {
      ...input,
      signatures: [FrameSignature.from({ scheme: 'secp256k1', signature })],
    }
    expect(TxEnvelopeEip8141.getSignPayload(signed)).toBe(payload)
    expect(
      TxEnvelopeEip8141.deserialize(TxEnvelopeEip8141.serialize(signed))
        .signatures,
    ).toEqual(signed.signatures)
  })
})

describe('hash', () => {
  test('default', () => {
    const envelope = {
      chainId: 1,
      frames: [{}],
      sender: '0x1111111111111111111111111111111111111111' as const,
    }
    expect(TxEnvelopeEip8141.hash(envelope)).toMatchInlineSnapshot(
      `"0xc40fc88afc4c1a6f9e625a46bccc3d6224a1ce9a0e87eca8fd8c374f6aff9a91"`,
    )
  })

  test('presign', () => {
    const envelope = {
      chainId: 1,
      frames: [{}],
      sender: '0x1111111111111111111111111111111111111111' as const,
    }
    expect(
      TxEnvelopeEip8141.hash(envelope, { presign: true }),
    ).toMatchInlineSnapshot(
      `"0xc40fc88afc4c1a6f9e625a46bccc3d6224a1ce9a0e87eca8fd8c374f6aff9a91"`,
    )
  })
})

describe('serialize', () => {
  describe('e2e', () => {
    test('fills, signs, and mines a frame transaction', async () => {
      const sender = accounts[0].address
      const target = accounts[1].address
      const balance = await rpc.request({
        method: 'eth_getBalance',
        params: [target, 'latest'],
      })
      const nonce = await rpc.request({
        method: 'eth_getTransactionCount',
        params: [sender, 'pending'],
      })
      const request = TransactionRequest.toRpc({
        frames: [
          Frame.from({
            executionGas: 50_000n,
            flags: 'approveExecutionAndPayment',
            mode: 'verify',
            stateGas: 0n,
          }),
          Frame.from({
            executionGas: 50_000n,
            mode: 'sender',
            stateGas: 0n,
            to: target,
            value: 1n,
          }),
        ],
        from: sender,
        signatures: [{ scheme: 'secp256k1' }],
        type: 'eip8141',
      })
      const { tx } = await rpc.request({
        method: 'eth_fillTransaction',
        params: [request],
      })
      expect(tx.type).toBe('0x6')
      if (tx.type !== '0x6' || !tx.frames)
        throw new Error('Expected a frame transaction')
      expect(tx.chainId).toBe('0x1fcd')
      expect(tx.nonce).toBe(nonce)
      expect(tx.frames).toEqual(request.frames)
      expect(tx.signatures).toEqual(request.signatures)
      expect(Hex.toBigInt(tx.maxFee)).toBeGreaterThan(0n)
      expect(Hex.toBigInt(tx.maxPriorityFeePerGas)).toBeGreaterThanOrEqual(0n)
      expect(Hex.toBigInt(tx.maxFee)).toBeGreaterThanOrEqual(
        Hex.toBigInt(tx.maxPriorityFeePerGas),
      )
      expect(
        await rpc.request({
          method: 'eth_getTransactionCount',
          params: [sender, 'pending'],
        }),
      ).toBe(nonce)
      expect(
        await rpc.request({
          method: 'eth_getBalance',
          params: [target, 'latest'],
        }),
      ).toBe(balance)

      const envelope = TxEnvelopeEip8141.fromRpc(tx)
      const signature = Secp256k1.sign({
        payload: TxEnvelopeEip8141.getSignPayload(envelope),
        privateKey: accounts[0].privateKey,
      })
      const signed = TxEnvelopeEip8141.from({
        ...envelope,
        signatures: [{ scheme: 'secp256k1', signature }],
      })
      const hash = await rpc.request({
        method: 'eth_sendRawTransaction',
        params: [TxEnvelopeEip8141.serialize(signed)],
      })
      expect(hash).toBe(TxEnvelopeEip8141.hash(signed))
      await expect
        .poll(
          () =>
            rpc.request({
              method: 'eth_getTransactionReceipt',
              params: [hash],
            }),
          { timeout: 30_000 },
        )
        .toMatchObject({ status: '0x1' })
      expect(
        Hex.toBigInt(
          await rpc.request({
            method: 'eth_getBalance',
            params: [target, 'latest'],
          }),
        ),
      ).toBe(Hex.toBigInt(balance) + 1n)
    })

    test('mines a transaction whose failing assertion reverts the body', async () => {
      const sender = accounts[0].address
      const target = accounts[1].address
      const balance = await rpc.request({
        method: 'eth_getBalance',
        params: [target, 'latest'],
      })
      const nonce = await rpc.request({
        method: 'eth_getTransactionCount',
        params: [sender, 'pending'],
      })
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        frames: [
          Frame.from({
            executionGas: 50_000n,
            flags: 'approveExecutionAndPayment',
            mode: 'verify',
          }),
          Frame.from({
            executionGas: 50_000n,
            mode: 'sender',
            to: target,
            value: 1n,
          }),
          // The expiry verifier reverts for a deadline in the past.
          Frame.from({
            data: '0x0000000000000001',
            executionGas: 50_000n,
            mode: 'assert',
            to: '0x81413f0cF12e9b6a49B1D0439E081c577D57FfFf',
          }),
        ],
        maxFee: 10_000_000_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonce: Hex.toBigInt(nonce),
        sender,
        signatures: [{ scheme: 'secp256k1' }],
      })
      const signature = Secp256k1.sign({
        payload: TxEnvelopeEip8141.getSignPayload(envelope),
        privateKey: accounts[0].privateKey,
      })
      const signed = TxEnvelopeEip8141.from({
        ...envelope,
        signatures: [{ scheme: 'secp256k1', signature }],
      })
      const hash = await rpc.request({
        method: 'eth_sendRawTransaction',
        params: [TxEnvelopeEip8141.serialize(signed)],
      })
      expect(hash).toBe(TxEnvelopeEip8141.hash(signed))
      await expect
        .poll(
          () =>
            rpc.request({
              method: 'eth_getTransactionReceipt',
              params: [hash],
            }),
          { timeout: 30_000 },
        )
        .toBeTruthy()
      const { frameReceipts } = (await rpc.request({
        method: 'eth_getTransactionReceipt',
        params: [hash],
      })) as unknown as { frameReceipts: { status: Hex.Hex }[] }
      expect(frameReceipts.map(({ status }) => status)).toEqual([
        '0x1',
        '0x1',
        '0x0',
      ])
      expect(
        await rpc.request({
          method: 'eth_getBalance',
          params: [target, 'latest'],
        }),
      ).toBe(balance)
    })

    test.each(['eth_call', 'eth_estimateGas'] as const)(
      '%s handles frame transactions without changing state',
      async (method) => {
        const sender = accounts[0].address
        const target = accounts[1].address
        const balance = await rpc.request({
          method: 'eth_getBalance',
          params: [target, 'latest'],
        })
        const nonce = await rpc.request({
          method: 'eth_getTransactionCount',
          params: [sender, 'latest'],
        })
        const envelope = TxEnvelopeEip8141.from({
          chainId: 8141,
          frames: [
            Frame.from({
              executionGas: 50_000n,
              flags: 'approveExecutionAndPayment',
              mode: 'verify',
            }),
            Frame.from({
              executionGas: 50_000n,
              mode: 'sender',
              to: target,
              value: 1n,
            }),
            Frame.from({
              data: '0xdeadbeef',
              executionGas: 50_000n,
              mode: 'sender',
              to: '0x0000000000000000000000000000000000000004',
            }),
          ],
          maxFee: 10_000_000_000_000_000n,
          maxPriorityFeePerGas: 1_000_000_000n,
          nonceKeys: [],
          nonce: Hex.toBigInt(nonce),
          sender,
          signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
        })
        const signature = Secp256k1.sign({
          payload: TxEnvelopeEip8141.getSignPayload(envelope),
          privateKey: accounts[0].privateKey,
        })
        const signed = TxEnvelopeEip8141.from({
          ...envelope,
          signatures: [FrameSignature.from({ scheme: 'secp256k1', signature })],
        })
        const request = TransactionRequest.toRpc({
          ...TransactionEnvelope.toTransactionRequest(signed),
        })
        const result = await rpc.request({
          method,
          params: [request, 'latest'],
        })
        // Transaction-level calls do not expose individual frame return data.
        if (method === 'eth_call') expect(result).toBe('0x')
        else {
          // Estimation includes all signed frame budgets plus intrinsic gas.
          expect(Hex.toBigInt(result)).toBeGreaterThan(150_000n)
          expect(Hex.toBigInt(result)).toBeLessThan(200_000n)
        }
        await expect(
          rpc.request({
            method,
            params: [
              {
                ...request,
                frames: [{ ...request.frames![0]!, mode: '0xff' }],
              },
              'latest',
            ],
          }),
        ).rejects.toThrow('Invalid params')
        expect(
          await rpc.request({
            method: 'eth_getBalance',
            params: [target, 'latest'],
          }),
        ).toBe(balance)
        expect(
          await rpc.request({
            method: 'eth_getTransactionCount',
            params: [sender, 'latest'],
          }),
        ).toBe(nonce)
      },
    )

    test('signs, submits, and mines through the generic envelope API', async () => {
      const target = accounts[1].address
      const before = BigInt(
        await rpc.request({
          method: 'eth_getBalance',
          params: [target, 'latest'],
        }),
      )
      const envelope = TransactionEnvelope.from({
        chainId: 8141,
        frames: [
          Frame.from({
            executionGas: 50_000n,
            flags: 'approveExecutionAndPayment',
            mode: 'verify',
          }),
          Frame.from({
            executionGas: 50_000n,
            mode: 'sender',
            to: target,
            value: 1n,
          }),
        ],
        maxFee: 10_000_000_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonceKeys: [],
        nonce: BigInt(
          await rpc.request({
            method: 'eth_getTransactionCount',
            params: [accounts[0].address, 'latest'],
          }),
        ),
        sender: accounts[0].address,
        signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
      })
      const payload = TransactionEnvelope.getSignPayload(envelope)
      const signature = Secp256k1.sign({
        payload,
        privateKey: accounts[0].privateKey,
      })

      const signed = TransactionEnvelope.from({
        ...envelope,
        signatures: [FrameSignature.from({ scheme: 'secp256k1', signature })],
      })
      const serialized = TransactionEnvelope.serialize(signed)
      const hash = await rpc.request({
        method: 'eth_sendRawTransaction',
        params: [serialized],
      })
      expect(hash).toBe(TransactionEnvelope.hash(signed))
      expect(
        TransactionEnvelope.serialize(
          TransactionRequest.toEnvelope(
            TransactionEnvelope.toTransactionRequest(signed),
          ),
        ),
      ).toBe(serialized)
      expect(TxEnvelopeEip8141.toRpc(signed)).toMatchObject(
        TransactionRequest.toRpc(
          TransactionEnvelope.toTransactionRequest(signed),
        ),
      )
      await expect
        .poll(
          () =>
            rpc.request({
              method: 'eth_getTransactionReceipt',
              params: [hash],
            }),
          { timeout: 30_000 },
        )
        .not.toBeNull()
      const receiptRpc = await rpc.request({
        method: 'eth_getTransactionReceipt',
        params: [hash],
      })
      const receipt = TransactionReceipt.fromRpc(receiptRpc)!
      expect(receipt.payer!.toLowerCase()).toBe(
        accounts[0].address.toLowerCase(),
      )
      const transactionRpc = await rpc.request({
        method: 'eth_getTransactionByHash',
        params: [hash],
      })
      expect(transactionRpc).not.toBeNull()
      const transaction = Transaction.fromRpc(transactionRpc)!
      expect(transaction.type).toBe('eip8141')
      const schemaTransaction = z.decode(
        z.Transaction.Transaction,
        transactionRpc!,
      )
      if (schemaTransaction.type !== 'eip8141')
        throw new Error('Expected a frame transaction')
      expect(schemaTransaction.frames).toEqual(transaction.frames)
      expect(schemaTransaction.signatures).toEqual(transaction.signatures)
      expect(
        z.decode(z.TransactionReceipt.TransactionReceipt, receiptRpc!)
          .frameReceipts,
      ).toEqual(receipt.frameReceipts)
      expect(
        z.encode(z.TransactionReceipt.TransactionReceipt, receipt)
          .frameReceipts,
      ).toEqual(receiptRpc!.frameReceipts)

      if (transaction.type !== 'eip8141')
        throw new Error('Expected a frame transaction')
      const decoded = TxEnvelopeEip8141.fromRpc(
        transactionRpc as Transaction.Eip8141Rpc,
      )
      expect(TxEnvelopeEip8141.hash(decoded)).toBe(hash)
      expect(transaction.frames).toEqual(decoded.frames)
      expect(transaction.signatures).toEqual(decoded.signatures)
      expect(Transaction.toRpc(transaction)).toMatchObject(
        TxEnvelopeEip8141.toRpc(decoded),
      )
      expect(receipt.type).toBe('eip8141')
      expect(receipt.frameReceipts![0]!.gasUsed).toBeGreaterThan(0n)
      expect(receipt.frameReceipts![0]!.stateGasUsed).toBe(0n)
      expect(TransactionReceipt.toRpc(receipt).frameReceipts).toEqual(
        receiptRpc!.frameReceipts,
      )
      expect(receipt.frameReceipts!.map((frame) => frame.status)).toEqual([
        'success',
        'success',
      ])
      expect(
        BigInt(
          await rpc.request({
            method: 'eth_getBalance',
            params: [target, 'latest'],
          }),
        ),
      ).toBe(before + 1n)
    })

    test('charges a separate sponsor', async () => {
      const senderBefore = BigInt(
        await rpc.request({
          method: 'eth_getBalance',
          params: [accounts[0].address, 'latest'],
        }),
      )
      const payerBefore = BigInt(
        await rpc.request({
          method: 'eth_getBalance',
          params: [accounts[1].address, 'latest'],
        }),
      )
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        frames: [
          Frame.from({
            executionGas: 20_000n,
            flags: 'approveExecution',
            mode: 'verify',
          }),
          Frame.from({
            executionGas: 20_000n,
            flags: 'approvePayment',
            mode: 'verify',
            to: accounts[1].address,
          }),
          Frame.from({
            executionGas: 20_000n,
            mode: 'sender',
            to: accounts[1].address,
            value: 1n,
          }),
        ],
        maxFee: 10_000_000_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonceKeys: [],
        nonce: BigInt(
          await rpc.request({
            method: 'eth_getTransactionCount',
            params: [accounts[0].address, 'latest'],
          }),
        ),
        sender: accounts[0].address,
        signatures: [
          FrameSignature.from({ scheme: 'secp256k1' }),
          FrameSignature.from({
            scheme: 'secp256k1',
            signer: accounts[1].address,
          }),
        ],
      })
      const payload = TxEnvelopeEip8141.getSignPayload(envelope)
      const signature = Secp256k1.sign({
        payload,
        privateKey: accounts[0].privateKey,
      })
      const payerSignature = Secp256k1.sign({
        payload,
        privateKey: accounts[1].privateKey,
      })
      const signed = TxEnvelopeEip8141.from({
        ...envelope,
        signatures: [
          FrameSignature.from({ scheme: 'secp256k1', signature }),
          FrameSignature.from({
            scheme: 'secp256k1',
            signature: payerSignature,
            signer: accounts[1].address,
          }),
        ],
      })
      const serialized = TxEnvelopeEip8141.serialize(signed)
      const hash = await rpc.request({
        method: 'eth_sendRawTransaction',
        params: [serialized],
      })
      expect(hash).toBe(TxEnvelopeEip8141.hash(signed))
      await expect
        .poll(
          () =>
            rpc.request({
              method: 'eth_getTransactionReceipt',
              params: [hash],
            }),
          { timeout: 30_000 },
        )
        .not.toBeNull()
      const receipt = TransactionReceipt.fromRpc(
        await rpc.request({
          method: 'eth_getTransactionReceipt',
          params: [hash],
        }),
      )!
      expect(receipt.payer!.toLowerCase()).toBe(
        accounts[1].address.toLowerCase(),
      )
      expect(
        BigInt(
          await rpc.request({
            method: 'eth_getBalance',
            params: [accounts[0].address, 'latest'],
          }),
        ),
      ).toBe(senderBefore - 1n)
      expect(
        BigInt(
          await rpc.request({
            method: 'eth_getBalance',
            params: [accounts[1].address, 'latest'],
          }),
        ),
      ).toBeLessThan(payerBefore)
    })

    test('rolls back an atomic batch and skips its remaining frames', async () => {
      const before = await rpc.request({
        method: 'eth_getBalance',
        params: [accounts[1].address, 'latest'],
      })
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        frames: [
          Frame.from({
            executionGas: 50_000n,
            flags: 'approveExecutionAndPayment',
            mode: 'verify',
          }),
          Frame.from({
            executionGas: 50_000n,
            flags: 'atomicBatch',
            mode: 'sender',
            to: accounts[1].address,
            value: 1n,
          }),
          Frame.from({
            executionGas: 50_000n,
            flags: 'atomicBatch',
            mode: 'sender',
            to: '0x0000000000000000000000000000000000001000',
          }),
          Frame.from({
            executionGas: 50_000n,
            mode: 'sender',
            to: accounts[1].address,
            value: 2n,
          }),
        ],
        maxFee: 10_000_000_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonceKeys: [],
        nonce: BigInt(
          await rpc.request({
            method: 'eth_getTransactionCount',
            params: [accounts[0].address, 'latest'],
          }),
        ),
        sender: accounts[0].address,
        signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
      })
      const payload = TxEnvelopeEip8141.getSignPayload(envelope)
      const signature = Secp256k1.sign({
        payload,
        privateKey: accounts[0].privateKey,
      })

      const signed = TxEnvelopeEip8141.from({
        ...envelope,
        signatures: [FrameSignature.from({ scheme: 'secp256k1', signature })],
      })
      const serialized = TxEnvelopeEip8141.serialize(signed)
      const hash = await rpc.request({
        method: 'eth_sendRawTransaction',
        params: [serialized],
      })
      expect(hash).toBe(TxEnvelopeEip8141.hash(signed))
      await expect
        .poll(
          () =>
            rpc.request({
              method: 'eth_getTransactionReceipt',
              params: [hash],
            }),
          { timeout: 30_000 },
        )
        .not.toBeNull()
      const receipt = TransactionReceipt.fromRpc(
        await rpc.request({
          method: 'eth_getTransactionReceipt',
          params: [hash],
        }),
      )!
      expect(receipt.frameReceipts!.map((frame) => frame.status)).toEqual([
        'success',
        'success',
        'reverted',
        'skipped',
      ])
      expect(
        await rpc.request({
          method: 'eth_getBalance',
          params: [accounts[1].address, 'latest'],
        }),
      ).toBe(before)
    })

    test('rejects a signature from the wrong sender', async () => {
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        frames: [
          Frame.from({
            executionGas: 50_000n,
            flags: 'approveExecutionAndPayment',
            mode: 'verify',
          }),
        ],
        maxFee: 10_000_000_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonceKeys: [],
        nonce: BigInt(
          await rpc.request({
            method: 'eth_getTransactionCount',
            params: [accounts[0].address, 'latest'],
          }),
        ),
        sender: accounts[0].address,
        signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
      })
      const signature = Secp256k1.sign({
        payload: TxEnvelopeEip8141.getSignPayload(envelope),
        privateKey: accounts[1].privateKey,
      })
      await expect(
        rpc.request({
          method: 'eth_sendRawTransaction',
          params: [
            TxEnvelopeEip8141.serialize(
              TxEnvelopeEip8141.from({
                ...envelope,
                signatures: [
                  FrameSignature.from({ scheme: 'secp256k1', signature }),
                ],
              }),
            ),
          ],
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[RpcResponse.InvalidInputError: EIP-8141 public mempool policy: validation prefix execution failed]`,
      )
    })

    test('rejects an expired transaction', async () => {
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        frames: [
          Frame.from({
            data: '0x0000000000000001',
            executionGas: 20_000n,
            mode: 'verify',
            to: '0x81413f0cf12e9b6a49b1d0439e081c577d57ffff',
          }),
          Frame.from({
            executionGas: 20_000n,
            flags: 'approveExecutionAndPayment',
            mode: 'verify',
          }),
        ],
        maxFee: 10_000_000_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonceKeys: [],
        nonce: BigInt(
          await rpc.request({
            method: 'eth_getTransactionCount',
            params: [accounts[0].address, 'latest'],
          }),
        ),
        sender: accounts[0].address,
        signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
      })
      const payload = TxEnvelopeEip8141.getSignPayload(envelope)
      const signature = Secp256k1.sign({
        payload,
        privateKey: accounts[0].privateKey,
      })

      const signed = TxEnvelopeEip8141.from({
        ...envelope,
        signatures: [FrameSignature.from({ scheme: 'secp256k1', signature })],
      })
      await expect(
        rpc.request({
          method: 'eth_sendRawTransaction',
          params: [TxEnvelopeEip8141.serialize(signed)],
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[RpcResponse.InvalidInputError: EIP-8141 public mempool policy: validation prefix execution failed]`,
      )
    })

    test('authorizes P-256 through signature introspection', async () => {
      const privateKey = accounts[0].privateKey
      const publicKey = P256.getPublicKey({ privateKey })
      const sender = Address.fromPublicKey(publicKey)
      // Genesis verifier checks SIGPARAM signer, scheme, and payload before APPROVE(3).
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        frames: [
          Frame.from({
            executionGas: 50_000n,
            flags: 'approveExecutionAndPayment',
            mode: 'verify',
          }),
          Frame.from({
            executionGas: 50_000n,
            mode: 'sender',
            to: accounts[1].address,
            value: 1n,
          }),
        ],
        maxFee: 10_000_000_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonceKeys: [],
        nonce: BigInt(
          await rpc.request({
            method: 'eth_getTransactionCount',
            params: [sender, 'latest'],
          }),
        ),
        sender,
        signatures: [FrameSignature.from({ scheme: 'p256' })],
      })
      const signature = P256.sign({
        payload: TxEnvelopeEip8141.getSignPayload(envelope),
        privateKey,
      })
      const before = BigInt(
        await rpc.request({
          method: 'eth_getBalance',
          params: [accounts[1].address, 'latest'],
        }),
      )
      const signed = TxEnvelopeEip8141.from({
        ...envelope,
        signatures: [
          FrameSignature.from({ publicKey, scheme: 'p256', signature }),
        ],
      })
      const serialized = TxEnvelopeEip8141.serialize(signed)
      const hash = await rpc.request({
        method: 'eth_sendRawTransaction',
        params: [serialized],
      })
      expect(hash).toBe(TxEnvelopeEip8141.hash(signed))
      await expect
        .poll(
          () =>
            rpc.request({
              method: 'eth_getTransactionReceipt',
              params: [hash],
            }),
          { timeout: 30_000 },
        )
        .not.toBeNull()
      const receipt = TransactionReceipt.fromRpc(
        await rpc.request({
          method: 'eth_getTransactionReceipt',
          params: [hash],
        }),
      )!
      expect(receipt.frameReceipts!.map((frame) => frame.status)).toEqual([
        'success',
        'success',
      ])
      expect(
        BigInt(
          await rpc.request({
            method: 'eth_getBalance',
            params: [accounts[1].address, 'latest'],
          }),
        ),
      ).toBe(before + 1n)
    })
  })

  test('default', () => {
    const envelope = {
      chainId: 1,
      frames: [{}],
      sender: '0x1111111111111111111111111111111111111111' as const,
    }
    expect(TxEnvelopeEip8141.serialize(envelope)).toMatchInlineSnapshot(
      `"0x06e701c080941111111111111111111111111111111111111111c9c8808080c280808080c0c28080c0"`,
    )
  })
  describe('sidecars', () => {
    const envelope = { chainId: 1, frames: [{}], sender: accounts[0].address }
    const commitment = `0x${'00'.repeat(48)}` as const
    const sidecars = {
      blobs: [`0x${'00'.repeat(131072)}` as const],
      cellProofs: Array.from({ length: 128 }, () => commitment),
      commitments: [commitment],
    }
    const input = {
      ...envelope,
      blobVersionedHashes: [Blobs.commitmentToVersionedHash(commitment)],
      sidecars,
    }
    test.each(['blobs', 'cellProofs', 'commitments'] as const)(
      'rejects half-byte %s',
      (field) => {
        const values = [...sidecars[field]]
        values[0] = values[0]!.slice(0, -1) as Hex.Hex
        expect(() =>
          TxEnvelopeEip8141.serialize({
            ...input,
            sidecars: { ...sidecars, [field]: values },
          }),
        ).toThrow(TxEnvelopeEip8141.InvalidError)
      },
    )

    test('round-trips the version 1 network wrapper', () => {
      const encoded = TxEnvelopeEip8141.serialize(input)
      const tuple = Rlp.toHex(Hex.slice(encoded, 1))
      expect(tuple[1]).toBe('0x01')
      expect(tuple.length).toBe(5)
      expect(
        z.decode(z.TxEnvelopeEip8141.serialized, encoded).sidecars,
      ).toEqual(sidecars)
      expect(TxEnvelopeEip8141.deserialize(encoded).sidecars).toEqual(sidecars)
      expect(
        TransactionEnvelope.serialize(
          TxEnvelopeEip8141.from({ ...input, sidecars: undefined }),
          { sidecars },
        ),
      ).toBe(encoded)
      expect(TxEnvelopeEip8141.hash(input)).toBe(
        TxEnvelopeEip8141.hash({ ...input, sidecars: undefined }),
      )
      expect(TxEnvelopeEip8141.getSignPayload(input)).toBe(
        TxEnvelopeEip8141.getSignPayload({ ...input, sidecars: undefined }),
      )
    })
    test('missing blobs', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({
          ...input,
          sidecars: { ...sidecars, blobs: [] },
        }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: PeerDAS sidecar counts do not match blob hashes.]`,
      )
    })

    test('missing commitments', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({
          ...input,
          sidecars: { ...sidecars, commitments: [] },
        }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: PeerDAS sidecar counts do not match blob hashes.]`,
      )
    })

    test('missing cell proofs', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({
          ...input,
          sidecars: { ...sidecars, cellProofs: [] },
        }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: PeerDAS sidecar counts do not match blob hashes.]`,
      )
    })

    test('invalid blob size', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({
          ...input,
          sidecars: { ...sidecars, blobs: ['0x'] },
        }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: Invalid blob size or commitment.]`,
      )
    })

    test('invalid commitment size', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({
          ...input,
          sidecars: { ...sidecars, commitments: ['0x'] },
        }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: Invalid blob size or commitment.]`,
      )
    })

    test('invalid proof size', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({
          ...input,
          sidecars: {
            ...sidecars,
            cellProofs: Array.from({ length: 128 }, () => '0x' as const),
          },
        }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: Cell proofs must contain 48 bytes.]`,
      )
    })

    test('commitment does not match versioned hash', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({
          ...input,
          sidecars: { ...sidecars, commitments: [`0x${'11'.repeat(48)}`] },
        }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: Invalid blob size or commitment.]`,
      )
    })
    test('rejects a wrapper without blob hashes', () => {
      expect(() =>
        TxEnvelopeEip8141.serialize({ ...envelope, sidecars }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: PeerDAS sidecar counts do not match blob hashes.]`,
      )
    })
  })
})

describe('validate', () => {
  test('negative chainId', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: -1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('fractional chainId', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1.5,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('unsafe numeric chainId', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: Number.MAX_SAFE_INTEGER + 1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('chainId exceeds 256 bits', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 2n ** 256n,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('negative nonce', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{}],
        nonce: -1n,
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('nonce exceeds 64 bits', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{}],
        nonce: 2n ** 64n,
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('null nonce', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{}],
        nonce: null,
        sender: accounts[0].address,
      } as unknown as TxEnvelopeEip8141.TxEnvelopeEip8141),
    ).toBe(false)
  })

  test('negative fee cap', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{}],
        maxFee: -1n,
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('fee cap exceeds 256 bits', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{}],
        maxFee: 2n ** 256n,
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('invalid blob hash size', () => {
    expect(
      TxEnvelopeEip8141.validate({
        blobVersionedHashes: ['0x01'],
        chainId: 1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('invalid blob hash version', () => {
    expect(
      TxEnvelopeEip8141.validate({
        blobVersionedHashes: [`0x02${'00'.repeat(31)}`],
        chainId: 1,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('empty frames', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('too many frames', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: Array.from({ length: 65 }, () => ({})),
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('combined gas exceeds 64 bits', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{ executionGas: 2n ** 64n - 1n }, { stateGas: 1n }],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('execution gas exceeds transaction cap', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{ executionGas: 16_777_216n }],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('execution approval targets another account', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{ flags: 'approveExecution', to: accounts[1].address }],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('atomic batch without a following frame', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{ flags: 'atomicBatch' }],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('atomic batch followed by verification', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{ flags: 'atomicBatch' }, { mode: 'verify' }],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('approval inside an atomic batch', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{ flags: 'atomicBatch' }, { flags: 'approvePayment' }],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('invalid expiry calldata', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [
          {
            mode: 'verify',
            to: '0x81413f0cf12e9b6a49b1d0439e081c577d57ffff',
          },
        ],
        sender: accounts[0].address,
      }),
    ).toBe(false)
  })

  test('invalid sender', () => {
    expect(
      TxEnvelopeEip8141.validate({ chainId: 1, frames: [{}], sender: '0x' }),
    ).toBe(false)
  })

  test('accepts atomic batches and implicit sender approval', () => {
    const envelope = { chainId: 1, frames: [{}], sender: accounts[0].address }

    expect(
      TxEnvelopeEip8141.validate({
        ...envelope,
        frames: [{ flags: 'approveExecution' }, { flags: 'atomicBatch' }, {}],
      }),
    ).toBe(true)
  })

  test('validates expiry shape and uniqueness', () => {
    const envelope = { chainId: 1, frames: [{}], sender: accounts[0].address }

    const frame = {
      data: '0x0000000000000001',
      executionGas: 5000n,
      mode: 'verify',
      to: '0x81413f0cf12e9b6a49b1d0439e081c577d57ffff',
    } as const
    expect(TxEnvelopeEip8141.validate({ ...envelope, frames: [frame] })).toBe(
      true,
    )
    expect(
      TxEnvelopeEip8141.validate({ ...envelope, frames: [frame, frame] }),
    ).toBe(false)
    expect(
      TxEnvelopeEip8141.validate({
        ...envelope,
        frames: [{ ...frame, stateGas: 1n }],
      }),
    ).toBe(false)
  })
})

describe('toRpc', () => {
  test('maps sender and defaults without an outer signature', () => {
    const envelope = TxEnvelopeEip8141.from({
      chainId: 1,
      frames: [Frame.from({})],
      sender: accounts[0].address,
    })
    expect(TxEnvelopeEip8141.toRpc(envelope)).toEqual({
      blobVersionedHashes: [],
      chainId: '0x1',
      frames: [
        {
          data: '0x',
          executionGas: '0x0',
          flags: '0x0',
          mode: '0x0',
          stateGas: '0x0',
          value: '0x0',
        },
      ],
      from: accounts[0].address,
      maxFee: '0x0',
      maxPriorityFeePerGas: '0x0',
      nonce: '0x0',
      signatures: [],
      type: '0x6',
    })
  })
})

describe('fromRpc', () => {
  test('retains large chain IDs and canonical bytes', () => {
    const envelope = TxEnvelopeEip8141.from({
      chainId: 9007199254740993n,
      frames: [Frame.from({})],
      sender: accounts[0].address,
      signatures: [FrameSignature.from({ scheme: 'secp256k1' })],
    })
    const rpc = TxEnvelopeEip8141.toRpc(envelope)
    expect(rpc.chainId).toBe('0x20000000000001')
    const result = TxEnvelopeEip8141.fromRpc(rpc)
    expect(result.chainId).toBe(9007199254740993n)
    expect(TxEnvelopeEip8141.serialize(result)).toBe(
      TxEnvelopeEip8141.serialize(envelope),
    )
  })
})

describe('keyed nonces', () => {
  const sender = '0x1111111111111111111111111111111111111111'
  const envelope = TxEnvelopeEip8141.from({
    chainId: 1,
    frames: [{ mode: 'sender' }],
    sender,
    signatures: [{ scheme: 'arbitrary', signature: '0xdeadbeef' }],
  })

  // Generated independently from the literal EIP-8141 and EIP-8250 RLP layouts.
  const vectors = [
    {
      nonceKeys: [0n],
      nonce: 0n,
      serialized:
        '0x06f101c18080941111111111111111111111111111111111111111c9c8028080c280808080c9c880808084deadbeefc28080c0',
      hash: '0xc0e04d2aa4734f1a95e0a9819f5dc352572abc280cb0e05150ee5bf7d72ca094',
      signHash:
        '0x0ca637ad10b799783caebb367a5642ad776dc75d21147b753fdb771296b4b80e',
    },
    {
      nonceKeys: [1n, 128n, 2n ** 256n - 1n],
      nonce: 2n ** 64n - 2n,
      serialized:
        '0x06f85c01e4018180a0ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff88fffffffffffffffe941111111111111111111111111111111111111111c9c8028080c280808080c9c880808084deadbeefc28080c0',
      hash: '0xe274b884d3384ec5f46f4001123cc44898f3aaa60e12f6c416c3eb9f7b081f35',
      signHash:
        '0x48d8425e513ffadf64ab7fe3d62ee1ef3c099a8288e74f641b002d733e3b551f',
    },
    {
      nonceKeys: [],
      nonce: 0n,
      serialized:
        '0x06f001c080941111111111111111111111111111111111111111c9c8028080c280808080c9c880808084deadbeefc28080c0',
      hash: '0x41916de2ff6461bac2d09cb3f68dc3bf9c6f1df7d0a85aeee61cbfd99c142272',
      signHash:
        '0xb058919e9cd1229d87bdddc48f01cc868980334bd11dc871d5b0f1b96cd2b29f',
    },
    {
      nonceKeys: [1n],
      nonce: 2n ** 64n - 1n,
      serialized:
        '0x06f83901c10188ffffffffffffffff941111111111111111111111111111111111111111c9c8028080c280808080c9c880808084deadbeefc28080c0',
      hash: '0x21ed8e67b7714ab7724c5a4d263c50a120a9058ed0bd591d3c0d7905ea9bee13',
      signHash:
        '0xb406574b3b85940c97bae1d492784eb73223193d9b72e7fa4e166b735ee450e2',
    },
  ] as const

  describe('serialize', () => {
    test.each(vectors)(
      'independent encoding and signing vector %#',
      (vector) => {
        const value = {
          ...envelope,
          nonce: vector.nonce,
          nonceKeys: vector.nonceKeys,
        }
        expect(TxEnvelopeEip8141.serialize(value)).toBe(vector.serialized)
        expect(TxEnvelopeEip8141.hash(value)).toBe(vector.hash)
        expect(TxEnvelopeEip8141.getSignPayload(value)).toBe(vector.signHash)
        expect(TransactionEnvelope.serialize(value)).toBe(vector.serialized)
        expect(TransactionEnvelope.getSignPayload(value)).toBe(vector.signHash)
        const decoded = TransactionEnvelope.deserialize(vector.serialized)
        expect(TxEnvelopeEip8141.serialize(decoded)).toBe(vector.serialized)
        expect(decoded.nonceKeys).toEqual(vector.nonceKeys)
        expect(decoded.nonce).toBe(vector.nonce)
        expect(TxEnvelopeEip8141.getSignPayload(decoded)).toBe(vector.signHash)
      },
    )

    test('encodes omitted nonce keys as an empty list', () => {
      expect(TxEnvelopeEip8141.serialize(envelope)).toBe(
        '0x06f001c080941111111111111111111111111111111111111111c9c8028080c280808080c9c880808084deadbeefc28080c0',
      )
      expect(TxEnvelopeEip8141.getSignPayload(envelope)).toBe(
        '0xb058919e9cd1229d87bdddc48f01cc868980334bd11dc871d5b0f1b96cd2b29f',
      )
    })

    test('rejects the seven-field encoding', () => {
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          '0x06ef0180941111111111111111111111111111111111111111c9c8028080c280808080c9c880808084deadbeefc28080c0',
        ),
      ).toThrow('Expected eight transaction fields.')
    })

    test('matches independent literal RLP layout', () => {
      const body = [
        '0x01',
        ['0x01', '0x8180'],
        '0x05',
        sender,
        [['0x02', '0x', '0x', ['0x', '0x'], '0x', '0x']],
        [['0x', '0x', '0x', '0xdeadbeef']],
        ['0x', '0x'],
        [],
      ]
      const serialized = `0x06${encodeRlp(body).slice(2)}`
      const value = { ...envelope, nonceKeys: [1n, 33152n], nonce: 5n }
      expect(TxEnvelopeEip8141.serialize(value)).toBe(serialized)
      expect(TxEnvelopeEip8141.hash(value)).toBe(keccak256(serialized))
    })

    test('keyed PeerDAS wrapper preserves keys and excludes sidecars from hashes', () => {
      const commitment = `0x${'00'.repeat(48)}` as const
      const value = {
        ...envelope,
        nonceKeys: [1n],
        blobVersionedHashes: [Blobs.commitmentToVersionedHash(commitment)],
        sidecars: {
          blobs: [`0x${'00'.repeat(Blobs.bytesPerBlob)}` as const],
          commitments: [commitment],
          cellProofs: Array.from({ length: 128 }, () => commitment),
        },
      }
      const serialized = TxEnvelopeEip8141.serialize(value)
      const decoded = TxEnvelopeEip8141.deserialize(serialized)
      expect(decoded.nonceKeys).toMatchInlineSnapshot(`
        [
          1n,
        ]
      `)
      expect(TxEnvelopeEip8141.serialize(decoded)).toBe(serialized)
      expect(TxEnvelopeEip8141.hash(value)).toBe(
        TxEnvelopeEip8141.hash({ ...value, sidecars: undefined }),
      )
      expect(TxEnvelopeEip8141.getSignPayload(value)).toBe(
        TxEnvelopeEip8141.getSignPayload({ ...value, sidecars: undefined }),
      )
    })
  })

  describe('assert', () => {
    test.each([
      [1n, 1n],
      [2n, 1n],
      [-1n],
      [2n ** 256n],
      Array.from({ length: 17 }, (_, i) => BigInt(i + 1)),
    ])('rejects invalid keys %#', (...nonceKeys) => {
      expect(TxEnvelopeEip8141.validate({ ...envelope, nonceKeys })).toBe(false)
      expect(() =>
        TxEnvelopeEip8141.serialize({ ...envelope, nonceKeys }),
      ).toThrow()
    })

    test('accepts the legacy key set and the zero key alongside other keys', () => {
      expect(TxEnvelopeEip8141.validate({ ...envelope, nonceKeys: [] })).toBe(
        true,
      )
      expect(
        TxEnvelopeEip8141.validate({ ...envelope, nonceKeys: [0n, 1n] }),
      ).toBe(true)
    })

    test('accepts 16 keys and the maximum key', () => {
      expect(
        TxEnvelopeEip8141.validate({
          ...envelope,
          nonceKeys: Array.from({ length: 16 }, (_, i) => BigInt(i + 1)),
        }),
      ).toBe(true)
      expect(
        TxEnvelopeEip8141.validate({
          ...envelope,
          nonceKeys: [2n ** 256n - 1n],
        }),
      ).toBe(true)
    })

    test.each([
      [[1n], -1n],
      [[1n], 2n ** 64n],
      [[], 2n ** 64n - 1n],
    ] as const)('rejects invalid shared sequence %#', (nonceKeys, nonce) => {
      expect(() =>
        TxEnvelopeEip8141.assert({ ...envelope, nonceKeys, nonce }),
      ).toThrow(/nonce must be/i)
    })

    test('rejects the maximum sequence without nonce keys', () => {
      expect(() =>
        TxEnvelopeEip8141.assert({ ...envelope, nonce: 2n ** 64n - 1n }),
      ).toThrow('less than 2^64 - 1 without nonce keys')
    })

    test('rejects a numeric key or null list', () => {
      // @ts-expect-error invalid runtime input
      expect(TxEnvelopeEip8141.validate({ ...envelope, nonceKeys: [1] })).toBe(
        false,
      )
      // @ts-expect-error invalid runtime input
      expect(TxEnvelopeEip8141.validate({ ...envelope, nonceKeys: null })).toBe(
        false,
      )
    })

    test('charges encoded nonce calldata against the transaction gas cap', () => {
      const value = {
        ...envelope,
        signatures: [],
        frames: [{ executionGas: 16_764_709n }],
      }
      expect(TxEnvelopeEip8141.validate(value)).toBe(true)
      expect(
        TxEnvelopeEip8141.validate({
          ...value,
          frames: [{ executionGas: 16_764_710n }],
        }),
      ).toBe(false)
      expect(TxEnvelopeEip8141.validate({ ...value, nonceKeys: [0n] })).toBe(
        false,
      )
      // rlp([0]) || rlp(0) = c1 80 80, three nonzero bytes at 16 gas each,
      // plus 12100 to access the key's slot.
      expect(
        TxEnvelopeEip8141.validate({
          ...value,
          nonceKeys: [0n],
          frames: [{ executionGas: 16_752_593n }],
        }),
      ).toBe(true)
      expect(
        TxEnvelopeEip8141.validate({
          ...value,
          nonceKeys: [0n],
          frames: [{ executionGas: 16_752_594n }],
        }),
      ).toBe(false)
      // rlp([]) || rlp(0) = c0 80, two nonzero bytes at 16 gas each.
      expect(
        TxEnvelopeEip8141.validate({
          ...value,
          nonceKeys: [],
          frames: [{ executionGas: 16_764_709n }],
        }),
      ).toBe(true)
      // A single-use key set prices only rlp([1]) = c1 01, two nonzero bytes,
      // plus 12100 to access the key's slot.
      expect(
        TxEnvelopeEip8141.validate({
          ...value,
          nonceKeys: [1n],
          nonce: 2n ** 64n - 1n,
          frames: [{ executionGas: 16_752_609n }],
        }),
      ).toBe(true)
      expect(
        TxEnvelopeEip8141.validate({
          ...value,
          nonceKeys: [1n],
          nonce: 2n ** 64n - 1n,
          frames: [{ executionGas: 16_752_610n }],
        }),
      ).toBe(false)
    })
  })

  describe('deserialize', () => {
    test.each([
      ['0x', '0x'],
      [[], '0xffffffffffffffff'],
      [['0x00'], '0x'],
      [['0x0001'], '0x'],
      [[['0x01']], '0x'],
      [['0x01'], '0x00'],
      [['0x01'], '0x0001'],
      [['0x01'], []],
      [['0x01', '0x01'], '0x'],
      [['0x02', '0x01'], '0x'],
      [[`0x01${'00'.repeat(32)}`], '0x'],
      [['0x01'], '0x010000000000000000'],
    ])('rejects malformed nonce fields %#', (keys, nonce) => {
      const serialized =
        `0x06${encodeRlp(['0x01', keys, nonce, sender, [['0x02', '0x', '0x', ['0x', '0x'], '0x', '0x']], [], ['0x', '0x'], []]).slice(2)}` as const
      expect(() => TxEnvelopeEip8141.deserialize(serialized)).toThrow()
    })

    test('rejects nonminimal RLP string and list lengths', () => {
      const canonical = vectors[0].serialized
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          canonical.replace(
            'f101c180',
            'f201c28100',
          ) as TxEnvelopeEip8141.Serialized,
        ),
      ).toThrow()
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          canonical.replace(
            'f101c180',
            'f201f80180',
          ) as TxEnvelopeEip8141.Serialized,
        ),
      ).toThrow()
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          canonical.replace('f101', 'f83101') as TxEnvelopeEip8141.Serialized,
        ),
      ).toThrow()
    })
  })

  describe('getSignPayload', () => {
    test('signatures bind the complete key set and sequence', () => {
      const value = {
        ...envelope,
        nonceKeys: [1n, 2n],
        nonce: 0n,
        signatures: [{ scheme: 'secp256k1' } as const],
      }
      const privateKey =
        '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
      const publicKey = Secp256k1.getPublicKey({ privateKey })
      const signature = Secp256k1.sign({
        privateKey,
        payload: TxEnvelopeEip8141.getSignPayload(value),
      })
      const signed = {
        ...value,
        signatures: [{ scheme: 'secp256k1', signature } as const],
      }
      expect(
        Secp256k1.verify({
          publicKey,
          signature,
          payload: TxEnvelopeEip8141.getSignPayload(signed),
        }),
      ).toBe(true)
      expect(
        Secp256k1.verify({
          publicKey,
          signature,
          payload: TxEnvelopeEip8141.getSignPayload({
            ...signed,
            nonceKeys: [1n, 3n],
          }),
        }),
      ).toBe(false)
      expect(
        Secp256k1.verify({
          publicKey,
          signature,
          payload: TxEnvelopeEip8141.getSignPayload({ ...signed, nonce: 1n }),
        }),
      ).toBe(false)
    })

    test('commits to keys and shared sequence without mutating signatures', () => {
      const value = { ...envelope, nonceKeys: [1n, 2n], nonce: 3n }
      const hash = TxEnvelopeEip8141.getSignPayload(value)
      expect(
        TxEnvelopeEip8141.getSignPayload({ ...value, nonceKeys: [1n, 3n] }),
      ).not.toBe(hash)
      expect(
        TxEnvelopeEip8141.getSignPayload({ ...value, nonce: 4n }),
      ).not.toBe(hash)
      expect(
        TxEnvelopeEip8141.getSignPayload({ ...value, nonceKeys: [1n] }),
      ).not.toBe(hash)
      expect(
        TxEnvelopeEip8141.getSignPayload({
          ...value,
          signatures: [{ scheme: 'arbitrary', signature: '0xabcdef01' }],
        }),
      ).toBe(hash)
      expect(value.signatures[0].signature).toBe('0xdeadbeef')
    })

    test('retains explicit-message signatures', () => {
      const value = {
        ...envelope,
        nonceKeys: [1n],
        signatures: [
          {
            scheme: 'arbitrary',
            payload: `0x${'11'.repeat(32)}`,
            signature: '0xdeadbeef',
          } as const,
        ],
      }
      expect(TxEnvelopeEip8141.getSignPayload(value)).toBe(
        TxEnvelopeEip8141.hash(value),
      )
      expect(
        TxEnvelopeEip8141.getSignPayload({
          ...value,
          signatures: [{ ...value.signatures[0]!, signature: '0xabcdef' }],
        }),
      ).not.toBe(TxEnvelopeEip8141.getSignPayload(value))
    })
  })

  describe('toRpc', () => {
    test.each(vectors)('preserves explicit nonce keys %#', (vector) => {
      const value = {
        ...envelope,
        nonceKeys: vector.nonceKeys,
        nonce: vector.nonce,
      }
      const rpc = TxEnvelopeEip8141.toRpc(value)
      expect('nonceSeq' in rpc).toBe(false)
      expect('nonceKeys' in rpc).toBe(vector.nonceKeys !== undefined)
      expect(rpc.nonceKeys).toEqual(
        vector.nonceKeys?.map((key) => Hex.fromNumber(key)),
      )
      expect(rpc.nonce).toBe(Hex.fromNumber(vector.nonce))
      expect(TxEnvelopeEip8141.serialize(TxEnvelopeEip8141.fromRpc(rpc))).toBe(
        vector.serialized,
      )
      const request = TransactionEnvelope.toTransactionRequest(value)
      expect(request.nonceKeys).toEqual(vector.nonceKeys)
      expect(
        TransactionEnvelope.serialize(TransactionRequest.toEnvelope(request)),
      ).toBe(vector.serialized)
    })

    test('request conversion preserves omitted sequence and frame gas', () => {
      const request = {
        type: 'eip8141',
        nonceKeys: [1n, 2n],
        frames: [{ mode: 'sender' }, { mode: 'sender', executionGas: 0n }],
      } as const
      const rpc = TransactionRequest.toRpc(request)
      expect(rpc.nonce).toBeUndefined()
      expect(rpc.nonceKeys).toMatchInlineSnapshot(`
        [
          "0x1",
          "0x2",
        ]
      `)
      expect(rpc.frames?.map((frame) => frame.executionGas)).toEqual([
        undefined,
        '0x0',
      ])
      expect(TransactionRequest.fromRpc(rpc).nonceKeys).toEqual(
        request.nonceKeys,
      )
      expect(TransactionRequest.toRpc({ ...request, nonce: 0n }).nonce).toBe(
        '0x0',
      )
    })

    test('transaction result conversion retains keyed nonces', () => {
      const rpc = {
        ...TxEnvelopeEip8141.toRpc({
          ...envelope,
          nonceKeys: [1n, 2n],
          nonce: 3n,
        }),
        blockHash: null,
        blockNumber: null,
        transactionIndex: null,
        hash: `0x${'11'.repeat(32)}` as const,
      }
      const value = Transaction.fromRpc(rpc, { pending: true })!
      expect(value.nonceKeys).toMatchInlineSnapshot(`
        [
          1n,
          2n,
        ]
      `)
      expect(Transaction.toRpc(value, { pending: true }).nonceKeys).toEqual(
        rpc.nonceKeys,
      )
      expect(value.nonce).toBe(3n)
    })

    test('accepts numberish keys without losing uint256 precision', () => {
      expect(
        TxEnvelopeEip8141.toRpc({
          ...envelope,
          nonceKeys: ['0x1', 128, 2n ** 256n - 1n],
          nonce: '0x0',
        }).nonceKeys,
      ).toEqual(['0x1', '0x80', `0x${'ff'.repeat(32)}`])
    })
  })

  describe('fromRpc', () => {
    test('requires the sequence in keyed transaction results', () => {
      const value = {
        ...TxEnvelopeEip8141.toRpc({ ...envelope, nonceKeys: [1n] }),
        nonce: undefined,
      }
      expect(() =>
        Transaction.fromRpc(value as never),
      ).toThrowErrorMatchingInlineSnapshot(
        `[FrameNonce.InvalidError: A keyed transaction result requires nonce.]`,
      )
    })

    test.each(['0x00', '0x01', '0x', '0x10000000000000000'])(
      'rejects invalid keyed sequence %s',
      (nonce) => {
        expect(() =>
          TxEnvelopeEip8141.fromRpc({
            ...TxEnvelopeEip8141.toRpc(envelope),
            nonceKeys: ['0x1'],
            nonce: nonce as Hex.Hex,
          }),
        ).toThrow()
        expect(() =>
          TransactionRequest.fromRpc({
            nonceKeys: ['0x1'],
            nonce: nonce as Hex.Hex,
          }),
        ).toThrow()
      },
    )
    test('rejects the maximum sequence for the legacy key set', () => {
      expect(() =>
        TransactionRequest.fromRpc({
          nonceKeys: [],
          nonce: '0xffffffffffffffff',
        }),
      ).toThrow()
      expect(
        TransactionRequest.fromRpc({
          nonceKeys: ['0x1'],
          nonce: '0xffffffffffffffff',
        }).nonce,
      ).toBe(2n ** 64n - 1n)
    })

    test.each([['0x01'], ['0x'], ['0x2', '0x1']])(
      'rejects invalid RPC keys %j',
      (...nonceKeys) => {
        expect(() =>
          TransactionRequest.fromRpc({ nonceKeys: nonceKeys as Hex.Hex[] }),
        ).toThrow()
      },
    )
  })
})
