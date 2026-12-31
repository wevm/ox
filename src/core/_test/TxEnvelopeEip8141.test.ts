import * as fs from 'node:fs'
import { shake256 } from '@noble/hashes/sha3.js'
import { encodeRlp } from 'ethers'
import {
  Address,
  Blobs,
  Frame,
  FrameProof,
  Hash,
  Hex,
  LeanSphincs,
  Rlp,
  RpcTransport,
  Secp256k1,
  Signature,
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

// Signs the secp256k1 proof at `index`, filling in its proof.
function sign(
  envelope: TxEnvelopeEip8141.TxEnvelopeEip8141,
  privateKey: Hex.Hex,
  index = 0,
) {
  const { r, s, yParity } = Secp256k1.sign({
    payload: TxEnvelopeEip8141.getSignPayload(envelope),
    privateKey,
  })
  const proof = Hex.concat(
    Hex.fromNumber(yParity, { size: 1 }),
    Hex.padLeft(r, 32),
    Hex.padLeft(s, 32),
  )
  return TxEnvelopeEip8141.from({
    ...envelope,
    proofs: envelope.proofs!.map((entry, i) =>
      i === index ? { ...entry, proof } : entry,
    ),
  })
}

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
      `[TxEnvelopeEip8141.InvalidError: maxFee must be an unsigned 128-bit integer.]`,
    )
  })

  test('fee cap exceeds 128 bits', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{}],
        maxFee: 2n ** 128n,
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: maxFee must be an unsigned 128-bit integer.]`,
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
      `[TxEnvelopeEip8141.InvalidError: Expected between 1 and 64 frames, including proofs.]`,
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
      `[TxEnvelopeEip8141.InvalidError: Expected between 1 and 64 frames, including proofs.]`,
    )
  })

  test('total gas exceeds transaction cap', () => {
    // The frame encodes to 13 bytes, a floor of 12,000 + 64 * 13 = 12,832 gas above
    // the 12,475 intrinsic gas, which leaves 4,294,954,463 gas for state.
    const envelope = (stateGas: bigint) => ({
      chainId: 1,
      frames: [{ stateGas }],
      sender: accounts[0].address,
    })
    expect(TxEnvelopeEip8141.validate(envelope(4_294_954_463n))).toBe(true)
    expect(() =>
      TxEnvelopeEip8141.assert(envelope(4_294_954_464n)),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TxEnvelopeEip8141.InvalidError: Transaction gas exceeds 4294967295.]`,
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

  test('calldata floor prices each encoded frame byte', () => {
    // A frame with 261,941 data bytes encodes to 261,956 bytes, a floor of
    // 12,000 + 64 * 261,956 = 16,777,184 gas. One more byte exceeds the cap.
    const envelope = (size: number) => ({
      chainId: 1,
      frames: [{ data: Hex.padLeft('0x', size) }],
      sender: accounts[0].address,
    })
    expect(TxEnvelopeEip8141.validate(envelope(261_941))).toMatchInlineSnapshot(
      `true`,
    )
    expect(() =>
      TxEnvelopeEip8141.assert(envelope(261_942)),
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

  test('proof frame in the frame list', () => {
    expect(() =>
      TxEnvelopeEip8141.assert({
        chainId: 1,
        frames: [{}, { mode: 3 }],
        sender: accounts[0].address,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Frame.InvalidError: Invalid frame.

      Details: Proof frames must lead the frame list and are represented by FrameProof.]
    `)
  })

  test('prices proof bytes as non-zero calldata', () => {
    const frames = (executionGas: bigint) => [{ executionGas }]
    const envelope = {
      chainId: 1,
      proofs: [
        FrameProof.from({
          key: `0x${'11'.repeat(40)}`,
          verifier: 'leanSphincs',
        }),
      ],
      sender: accounts[0].address,
    }
    // 12000 + 2 * 475 intrinsic; the claim's two length bytes and 40 key bytes cost
    // 16 gas each and its 40 zero message bytes 4; every proof byte costs 16.
    const intrinsic = 12_950n + 42n * 16n + 40n * 4n + 6772n * 16n
    expect(
      TxEnvelopeEip8141.validate({
        ...envelope,
        frames: frames(16_777_216n - intrinsic - 23_600n),
      }),
    ).toBe(true)
    expect(
      TxEnvelopeEip8141.validate({
        ...envelope,
        frames: frames(16_777_216n - intrinsic - 23_600n + 1n),
      }),
    ).toBe(false)
  })

  test('floors protocol verifier proof bytes at 48 gas', () => {
    const proof = (verifier: 'leanSphincs' | Address.Address) =>
      FrameProof.from({
        executionGas: 23_600n,
        key: `0x${'11'.repeat(40)}`,
        proof: Hex.padLeft('0x', 6772),
        verifier,
        wide: true,
      })
    const envelope = (
      size: number,
      verifier: 'leanSphincs' | Address.Address,
    ) => ({
      chainId: 1,
      frames: [{ data: Hex.padLeft('0x', size) }],
      proofs: [proof(verifier)],
      sender: accounts[0].address,
    })
    // The proof frame encodes to 6,889 bytes, 6,772 of them proof: a floor of
    // 64 * 117 + 48 * 6,772 = 332,544 gas. A frame with 256,745 data bytes encodes
    // to 256,760 bytes, so 12,000 + 332,544 + 64 * 256,760 = 16,777,184 gas.
    expect(TxEnvelopeEip8141.validate(envelope(256_745, 'leanSphincs'))).toBe(
      true,
    )
    expect(TxEnvelopeEip8141.validate(envelope(256_746, 'leanSphincs'))).toBe(
      false,
    )
    // A contract verifier's proof bytes stay at 64 gas.
    expect(
      TxEnvelopeEip8141.validate(envelope(256_745, accounts[1].address)),
    ).toBe(false)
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
  test('a proof frame verified by the sender', () => {
    // A null target resolves the verifier to the sender, whose code checks the claim.
    const sender = accounts[0].address
    const key = `0x${'11'.repeat(32)}` as const
    const serialized = `0x06${encodeRlp([
      '0x01',
      [],
      '0x',
      sender,
      [
        [
          '0x03',
          '0x',
          '0x',
          ['0x0c1c', '0x'],
          '0x',
          `0x2020${key.slice(2)}${'00'.repeat(32)}aabb`,
        ],
        ['0x01', '0x03', '0x', ['0xc350', '0x'], '0x', '0x'],
      ],
      ['0x', '0x'],
      [],
    ]).slice(2)}` as const
    const envelope = TxEnvelopeEip8141.deserialize(serialized)
    expect(envelope.proofs).toMatchInlineSnapshot(`
      [
        {
          "executionGas": 3100n,
          "key": "0x1111111111111111111111111111111111111111111111111111111111111111",
          "proof": "0xaabb",
        },
      ]
    `)
    const [proof] = envelope.proofs!
    expect(FrameProof.toRpc(proof!).target).toBeUndefined()
    expect(FrameProof.fromRpc(FrameProof.toRpc(proof!))).toEqual(proof)
    expect(
      TxEnvelopeEip8141.serialize(
        TxEnvelopeEip8141.from({
          chainId: 1,
          frames: [
            Frame.from({
              executionGas: 50_000n,
              flags: 'approveExecutionAndPayment',
              mode: 'verify',
            }),
          ],
          proofs: [
            FrameProof.from({ executionGas: 3_100n, key, proof: '0xaabb' }),
          ],
          sender,
        }),
      ),
    ).toBe(serialized)
  })

  test('default', () => {
    expect(
      TxEnvelopeEip8141.deserialize(
        '0x06e601c080941111111111111111111111111111111111111111c9c8808080c280808080c28080c0',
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
        "type": "eip8141",
      }
    `)
  })

  test('placeholder proofs and large chainId', () => {
    const key = accounts[0].address
    const input = {
      chainId: 2n ** 256n - 1n,
      proofs: [
        FrameProof.from({
          key: `0x${'11'.repeat(40)}`,
          verifier: 'leanSphincs',
        }),
        FrameProof.from({ key, verifier: 'secp256k1' }),
      ],
      frames: [{}],
      sender: key,
    }
    const decoded = TxEnvelopeEip8141.deserialize(
      TxEnvelopeEip8141.serialize(input),
    )
    expect(decoded.chainId).toBe(input.chainId)
    expect(decoded.proofs).toEqual(input.proofs)
    expect(decoded.frames).toHaveLength(1)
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
      `[TxEnvelopeEip8141.InvalidError: Expected seven transaction fields.]`,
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
      `[TxEnvelopeEip8141.InvalidError: Expected seven transaction fields.]`,
    )
  })

  test('nonminimal integers', () => {
    const serialized =
      '0x06e601c080941111111111111111111111111111111111111111c9c8808080c280808080c28080c0'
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
        '0x06e601c080941111111111111111111111111111111111111111c9c8808080c280808080c28080c0',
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
        "type": "eip8141",
      }
    `)
  })
})

describe('getSignPayload', () => {
  // EIP-8141 and EIP-8250 transaction hash vectors from ethereum/EIPs 19ca3abf, which
  // hegota-devnet-1 pins: SHAKE256 signature hashes over elided proofs, and the
  // 32-byte signature hash as the transaction hash.
  const vectors = [
    'transaction-hash-vectors',
    'keyed-transaction-hash-vectors',
  ].flatMap((file) =>
    (
      JSON.parse(
        fs.readFileSync(`test/vectors/eip8141/${file}.json`, 'utf8'),
      ) as {
        name: string
        payloadHash?: Hex.Hex | undefined
        proofs?: { elidedData: Hex.Hex }[] | undefined
        rawTransaction: TxEnvelopeEip8141.Serialized
        resolvedClaims?: Hex.Hex[] | undefined
        sigHash?: Hex.Hex | undefined
        signingPreimage?: Hex.Hex | undefined
        txHash?: Hex.Hex | undefined
        validTransaction?: false | undefined
        wideSigHash?: Hex.Hex | undefined
      }[]
    ).map((vector) => ({ ...vector, name: `${file}: ${vector.name}` })),
  )

  test.each(vectors.filter((vector) => vector.validTransaction === undefined))(
    '$name',
    (vector) => {
      const envelope = TxEnvelopeEip8141.deserialize(vector.rawTransaction)
      expect(TxEnvelopeEip8141.serialize(envelope)).toBe(vector.rawTransaction)
      expect(Hash.keccak256(vector.rawTransaction)).toBe(vector.payloadHash)
      expect(
        Hex.fromBytes(
          shake256(Hex.toBytes(vector.signingPreimage!), { dkLen: 40 }),
        ),
      ).toBe(vector.wideSigHash)
      expect(TxEnvelopeEip8141.getSignPayload(envelope)).toBe(vector.sigHash)
      expect(TxEnvelopeEip8141.getSignPayload(envelope, { wide: true })).toBe(
        vector.wideSigHash,
      )
      expect(TxEnvelopeEip8141.hash(envelope)).toBe(vector.txHash)
      const proofs = envelope.proofs ?? []
      // A proof frame's data is elided to its claim and the proof's uint32 length.
      expect(
        proofs.map((proof) => {
          const data = FrameProof.toTuple(proof)[5]
          const size = Hex.size(proof.proof)
          return {
            elidedData: Hex.concat(
              Hex.slice(data, 0, Hex.size(data) - size),
              Hex.fromNumber(size, { size: 4 }),
            ),
          }
        }),
      ).toEqual(vector.proofs)
      // A claim over the signature hash resolves to the hash of its message length.
      if (vector.resolvedClaims)
        expect(
          proofs.map((proof) => {
            const message =
              proof.message ??
              Hex.slice(vector.wideSigHash!, 0, proof.wide ? 40 : 32)
            return Hex.concat(
              Hex.fromNumber(Hex.size(proof.key), { size: 1 }),
              Hex.fromNumber(Hex.size(message), { size: 1 }),
              proof.key,
              message,
            )
          }),
        ).toEqual(vector.resolvedClaims)
    },
  )

  test.each(vectors.filter((vector) => vector.validTransaction !== undefined))(
    'rejects $name',
    (vector) => {
      expect(() =>
        TxEnvelopeEip8141.deserialize(vector.rawTransaction),
      ).toThrow('Proof frames cannot set flags.')
    },
  )

  test('verifies the secp256k1 and leanSPHINCS proofs of the mixed signature vector', () => {
    // ethereum/EIPs 19ca3abf, which hegota-devnet-1 pins.
    const vector = JSON.parse(
      fs.readFileSync('test/vectors/eip8141/mixed-signatures.json', 'utf8'),
    ) as {
      rawTransaction: TxEnvelopeEip8141.Serialized
      sigHash: Hex.Hex
      wideSigHash: Hex.Hex
    }
    const envelope = TxEnvelopeEip8141.deserialize(vector.rawTransaction)
    expect(TxEnvelopeEip8141.serialize(envelope)).toBe(vector.rawTransaction)
    const payload = TxEnvelopeEip8141.getSignPayload(envelope)
    const wide = TxEnvelopeEip8141.getSignPayload(envelope, { wide: true })
    expect({ payload, wide }).toEqual({
      payload: vector.sigHash,
      wide: vector.wideSigHash,
    })
    const [secp256k1, leanSphincs] = envelope.proofs!
    expect(
      [secp256k1!, leanSphincs!].map((proof) => ({
        key: Hex.size(proof.key),
        proof: Hex.size(proof.proof),
        verifier: proof.verifier,
        wide: proof.wide,
      })),
    ).toMatchInlineSnapshot(`
      [
        {
          "key": 32,
          "proof": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
          "wide": undefined,
        },
        {
          "key": 40,
          "proof": 6772,
          "verifier": "0x00000000000000000000000000000000000081a3",
          "wide": true,
        },
      ]
    `)
    const signature = Signature.fromHex(
      Hex.concat(
        Hex.slice(secp256k1!.proof, 1),
        Hex.slice(secp256k1!.proof, 0, 1),
      ),
    )
    expect(
      Address.isEqual(
        Address.fromPublicKey(
          Secp256k1.recoverPublicKey({ payload, signature }),
        ),
        Hex.slice(secp256k1!.key, 12),
      ),
    ).toBe(true)
    expect(
      LeanSphincs.verify({
        payload: wide,
        publicKey: leanSphincs!.key,
        signature: leanSphincs!.proof,
      }),
    ).toBe(true)
    expect(
      LeanSphincs.verify({
        payload: Hex.padRight(payload, 40),
        publicKey: leanSphincs!.key,
        signature: leanSphincs!.proof,
      }),
    ).toBe(false)
  })

  test('default', () => {
    const envelope = {
      chainId: 1,
      frames: [{}],
      sender: '0x1111111111111111111111111111111111111111' as const,
    }
    expect(TxEnvelopeEip8141.getSignPayload(envelope)).toMatchInlineSnapshot(
      `"0xbba207f5367386bbb338f63a58ade7f47e834f5429a2c9dac8ccf185198f8e67"`,
    )
  })

  test('commits only the length of a proof without mutation', () => {
    const key = '0x1111111111111111111111111111111111111111' as const
    const proof = (bytes: Hex.Hex) =>
      FrameProof.from({ key, proof: bytes, verifier: key })
    const input = {
      chainId: 1,
      frames: [{}],
      proofs: [proof('0xaabb')],
      sender: key,
    }
    const original = structuredClone(input)
    const expected = TxEnvelopeEip8141.getSignPayload(input)

    expect(TxEnvelopeEip8141.hash(input)).toBe(expected)
    expect(input).toEqual(original)
    expect(
      TxEnvelopeEip8141.getSignPayload({
        ...input,
        proofs: [proof('0xeeff')],
      }),
    ).toBe(expected)
    expect(
      TxEnvelopeEip8141.hash({ ...input, proofs: [proof('0xeeff')] }),
    ).toBe(TxEnvelopeEip8141.hash(input))
    expect(
      TxEnvelopeEip8141.getSignPayload({
        ...input,
        proofs: [proof('0xaabbcc')],
      }),
    ).not.toBe(expected)
  })

  test('does not commit to the bytes of an explicit-message proof', () => {
    const key = '0x1111111111111111111111111111111111111111' as const
    const proof = (bytes: Hex.Hex) =>
      FrameProof.from({
        key,
        message: `0x${'ab'.repeat(32)}`,
        proof: bytes,
        verifier: key,
      })
    const input = {
      chainId: 1,
      frames: [{}],
      proofs: [proof('0xaabb')],
      sender: key,
    }
    expect(
      TxEnvelopeEip8141.getSignPayload({
        ...input,
        proofs: [proof('0xeeff')],
      }),
    ).toBe(TxEnvelopeEip8141.getSignPayload(input))
  })

  test('signature hash remains stable after attaching a secp256k1 proof', () => {
    const { address: sender, privateKey } = accounts[0]
    const input = {
      chainId: 1,
      proofs: [FrameProof.from({ key: sender, verifier: 'secp256k1' })],
      frames: [{}],
      sender,
    }
    const payload = TxEnvelopeEip8141.getSignPayload(input)
    const { r, s, yParity } = Secp256k1.sign({ payload, privateKey })
    const signed = {
      ...input,
      proofs: [
        FrameProof.from({
          key: sender,
          proof: Hex.concat(
            Hex.fromNumber(yParity, { size: 1 }),
            Hex.padLeft(r, 32),
            Hex.padLeft(s, 32),
          ),
          verifier: 'secp256k1',
        }),
      ],
      frames: [{}],
    }
    expect(TxEnvelopeEip8141.getSignPayload(signed)).toBe(payload)
    const [proof] = TxEnvelopeEip8141.deserialize(
      TxEnvelopeEip8141.serialize(signed),
    ).proofs!
    expect(proof).toEqual(signed.proofs[0])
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
      `"0xbba207f5367386bbb338f63a58ade7f47e834f5429a2c9dac8ccf185198f8e67"`,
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
      `"0xbba207f5367386bbb338f63a58ade7f47e834f5429a2c9dac8ccf185198f8e67"`,
    )
    expect(
      TxEnvelopeEip8141.hash(envelope, { presign: 'wide' }),
    ).toMatchInlineSnapshot(
      `"0xbba207f5367386bbb338f63a58ade7f47e834f5429a2c9dac8ccf185198f8e6762f520f7e1f2aeb1"`,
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
        // Nodes fill a claim without its proof.
        proofs: [
          FrameProof.from({ key: sender, proof: '0x', verifier: 'secp256k1' }),
        ],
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

      // The signature hash commits to the proof length, so sign over a placeholder.
      const filled = TxEnvelopeEip8141.fromRpc(tx)
      const signed = sign(
        {
          ...filled,
          proofs: [FrameProof.from({ key: sender, verifier: 'secp256k1' })],
        },
        accounts[0].privateKey,
      )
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
          proofs: [
            FrameProof.from({
              key: accounts[0].address,
              verifier: 'secp256k1',
            }),
          ],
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
        })
        const signed = sign(envelope, accounts[0].privateKey)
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
        ).rejects.toThrow('invalid frame mode')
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
        proofs: [
          FrameProof.from({ key: accounts[0].address, verifier: 'secp256k1' }),
        ],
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
      })
      const signed = sign(envelope, accounts[0].privateKey)
      const serialized = TxEnvelopeEip8141.serialize(signed)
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

    test('refuses a separate sponsor in the public mempool', async () => {
      // A sponsored transaction is valid in a block, but the public mempool admits
      // only a sender that approves execution and payment in one frame.
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        proofs: [
          FrameProof.from({ key: accounts[0].address, verifier: 'secp256k1' }),
          FrameProof.from({ key: accounts[1].address, verifier: 'secp256k1' }),
        ],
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
      })
      const signed = sign(
        sign(envelope, accounts[0].privateKey),
        accounts[1].privateKey,
        1,
      )
      await expect(
        rpc.request({
          method: 'eth_sendRawTransaction',
          params: [TxEnvelopeEip8141.serialize(signed)],
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[RpcResponse.InvalidInputError: EIP-8141 public mempool policy: unrecognized validation prefix]`,
      )
    })

    test('rolls back an atomic batch and skips its remaining frames', async () => {
      const before = await rpc.request({
        method: 'eth_getBalance',
        params: [accounts[1].address, 'latest'],
      })
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        proofs: [
          FrameProof.from({ key: accounts[0].address, verifier: 'secp256k1' }),
        ],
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
      })
      const signed = sign(envelope, accounts[0].privateKey)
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
        proofs: [
          FrameProof.from({ key: accounts[0].address, verifier: 'secp256k1' }),
        ],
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
      })
      await expect(
        rpc.request({
          method: 'eth_sendRawTransaction',
          params: [
            TxEnvelopeEip8141.serialize(sign(envelope, accounts[1].privateKey)),
          ],
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[RpcResponse.InvalidInputError: EIP-8141 protocol proof failed]`,
      )
    })

    test('rejects an expired transaction', async () => {
      const envelope = TxEnvelopeEip8141.from({
        chainId: 8141,
        proofs: [
          FrameProof.from({ key: accounts[0].address, verifier: 'secp256k1' }),
        ],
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
      })
      const signed = sign(envelope, accounts[0].privateKey)
      await expect(
        rpc.request({
          method: 'eth_sendRawTransaction',
          params: [TxEnvelopeEip8141.serialize(signed)],
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[RpcResponse.InvalidInputError: EIP-8141 public mempool policy: validation prefix execution failed]`,
      )
    })

    describe('leanSPHINCS', () => {
      // The genesis account approves when the transaction proves a leanSPHINCS
      // claim by `publicKey` over the 40-byte signature hash.
      const sender = '0x1ea5000000000000000000000000000000000001'
      const privateKey = accounts[0].privateKey
      const publicKey = LeanSphincs.getPublicKey({ privateKey })

      async function prepare() {
        const envelope = TxEnvelopeEip8141.from({
          chainId: 8141,
          proofs: [
            FrameProof.from({ key: publicKey, verifier: 'leanSphincs' }),
          ],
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
        })
        const signature = LeanSphincs.sign({
          payload: TxEnvelopeEip8141.getSignPayload(envelope, { wide: true }),
          privateKey,
        })
        return { envelope, signature }
      }

      test('authorizes through a protocol verifier claim', async () => {
        const { envelope, signature } = await prepare()
        const before = BigInt(
          await rpc.request({
            method: 'eth_getBalance',
            params: [accounts[1].address, 'latest'],
          }),
        )
        const signed = TxEnvelopeEip8141.from({
          ...envelope,
          proofs: [
            FrameProof.from({
              key: publicKey,
              proof: signature,
              verifier: 'leanSphincs',
            }),
          ],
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

      test('rejects a signature over the 32-byte signature hash', async () => {
        const { envelope } = await prepare()
        const signature = LeanSphincs.sign({
          payload: Hex.concat(
            TxEnvelopeEip8141.getSignPayload(envelope),
            '0x0000000000000000',
          ),
          privateKey,
        })
        const signed = TxEnvelopeEip8141.from({
          ...envelope,
          proofs: [
            FrameProof.from({
              key: publicKey,
              proof: signature,
              verifier: 'leanSphincs',
            }),
          ],
        })

        await expect(
          rpc.request({
            method: 'eth_sendRawTransaction',
            params: [TxEnvelopeEip8141.serialize(signed)],
          }),
        ).rejects.toThrowErrorMatchingInlineSnapshot(
          `[RpcResponse.InvalidInputError: EIP-8141 protocol proof failed]`,
        )
      })
    })
  })

  test('default', () => {
    const envelope = {
      chainId: 1,
      frames: [{}],
      sender: '0x1111111111111111111111111111111111111111' as const,
    }
    expect(TxEnvelopeEip8141.serialize(envelope)).toMatchInlineSnapshot(
      `"0x06e601c080941111111111111111111111111111111111111111c9c8808080c280808080c28080c0"`,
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

  test('fee cap exceeds 128 bits', () => {
    expect(
      TxEnvelopeEip8141.validate({
        chainId: 1,
        frames: [{}],
        maxFee: 2n ** 128n,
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
      type: '0x6',
    })
  })
})

describe('fromRpc', () => {
  test('retains large chain IDs and canonical bytes', () => {
    const envelope = TxEnvelopeEip8141.from({
      chainId: 9007199254740993n,
      proofs: [
        FrameProof.from({ key: accounts[0].address, verifier: 'secp256k1' }),
      ],
      frames: [Frame.from({})],
      sender: accounts[0].address,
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
  })

  // Generated independently from the literal EIP-8141 and EIP-8250 RLP layouts, with
  // the SHAKE256/320 signature hash, which is also the transaction hash.
  const vectors = [
    {
      nonceKeys: [0n],
      nonce: 0n,
      serialized:
        '0x06e701c18080941111111111111111111111111111111111111111c9c8028080c280808080c28080c0',
      signHash:
        '0x915d0311265693e420858df7b608d49681938b72b8a98c04147d5c7b2f2dc25a',
    },
    {
      nonceKeys: [1n, 128n, 2n ** 256n - 1n],
      nonce: 2n ** 64n - 2n,
      serialized:
        '0x06f85201e4018180a0ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff88fffffffffffffffe941111111111111111111111111111111111111111c9c8028080c280808080c28080c0',
      signHash:
        '0xe6c354a42ba6313bf40c2813a4bbe0a8ffe26292d44aa85c0588638a87f2090d',
    },
    {
      nonceKeys: [],
      nonce: 0n,
      serialized:
        '0x06e601c080941111111111111111111111111111111111111111c9c8028080c280808080c28080c0',
      signHash:
        '0xf0fddf1fffa80ba10977a69977984dbef4bce75a3f82c8dc7f3eb105fc494040',
    },
    {
      nonceKeys: [1n],
      nonce: 2n ** 64n - 1n,
      serialized:
        '0x06ef01c10188ffffffffffffffff941111111111111111111111111111111111111111c9c8028080c280808080c28080c0',
      signHash:
        '0x6b255f887ece842e1190179eb5d0cdc5b4012aa22414159735c94cd6a2488932',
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
        expect(TxEnvelopeEip8141.hash(value)).toBe(vector.signHash)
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
        '0x06e601c080941111111111111111111111111111111111111111c9c8028080c280808080c28080c0',
      )
      expect(TxEnvelopeEip8141.getSignPayload(envelope)).toBe(
        '0xf0fddf1fffa80ba10977a69977984dbef4bce75a3f82c8dc7f3eb105fc494040',
      )
    })

    test('rejects the six-field encoding', () => {
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          '0x06e50180941111111111111111111111111111111111111111c9c8028080c280808080c28080c0',
        ),
      ).toThrow('Expected seven transaction fields.')
    })

    test('matches independent literal RLP layout', () => {
      const body = [
        '0x01',
        ['0x01', '0x8180'],
        '0x05',
        sender,
        [['0x02', '0x', '0x', ['0x', '0x'], '0x', '0x']],
        ['0x', '0x'],
        [],
      ]
      const serialized = `0x06${encodeRlp(body).slice(2)}`
      const value = { ...envelope, nonceKeys: [1n, 33152n], nonce: 5n }
      expect(TxEnvelopeEip8141.serialize(value)).toBe(serialized)
      expect(TxEnvelopeEip8141.getSignPayload(value)).toBe(
        Hex.fromBytes(
          shake256(Hex.toBytes(serialized as Hex.Hex), { dkLen: 32 }),
        ),
      )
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
        frames: [{ executionGas: 16_764_741n }],
      }
      // The reserved empty key list is not priced.
      expect(TxEnvelopeEip8141.validate(value)).toBe(true)
      expect(
        TxEnvelopeEip8141.validate({
          ...value,
          frames: [{ executionGas: 16_764_742n }],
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
        `0x06${encodeRlp(['0x01', keys, nonce, sender, [['0x02', '0x', '0x', ['0x', '0x'], '0x', '0x']], ['0x', '0x'], []]).slice(2)}` as const
      expect(() => TxEnvelopeEip8141.deserialize(serialized)).toThrow()
    })

    test('rejects nonminimal RLP string and list lengths', () => {
      const canonical = vectors[0].serialized
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          canonical.replace(
            'e701c180',
            'e801c28100',
          ) as TxEnvelopeEip8141.Serialized,
        ),
      ).toThrow()
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          canonical.replace(
            'e701c180',
            'e801f80180',
          ) as TxEnvelopeEip8141.Serialized,
        ),
      ).toThrow()
      expect(() =>
        TxEnvelopeEip8141.deserialize(
          canonical.replace('e701', 'f82701') as TxEnvelopeEip8141.Serialized,
        ),
      ).toThrow()
    })
  })

  describe('getSignPayload', () => {
    const proof = (bytes?: Hex.Hex) =>
      FrameProof.from({ key: sender, proof: bytes, verifier: 'secp256k1' })

    test('signatures bind the complete key set and sequence', () => {
      const value = {
        ...envelope,
        proofs: [proof()],
        nonceKeys: [1n, 2n],
        nonce: 0n,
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
        proofs: [
          proof(
            Hex.concat(
              Hex.fromNumber(signature.yParity, { size: 1 }),
              Hex.padLeft(signature.r, 32),
              Hex.padLeft(signature.s, 32),
            ),
          ),
        ],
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

    test('commits to keys and shared sequence but not to proofs', () => {
      const value = {
        ...envelope,
        proofs: [proof()],
        nonceKeys: [1n, 2n],
        nonce: 3n,
      }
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
          proofs: [proof(`0x${'01'.repeat(65)}`)],
        }),
      ).toBe(hash)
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
