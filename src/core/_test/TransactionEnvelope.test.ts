import {
  Frame,
  FrameProof,
  Rlp,
  TransactionEnvelope,
  TxEnvelopeEip1559,
  TxEnvelopeEip2930,
  TxEnvelopeEip4844,
  TxEnvelopeEip7702,
  TxEnvelopeEip8141,
  TxEnvelopeLegacy,
} from 'ox'
import { describe, expect, test } from 'vp/test'

const legacy = TxEnvelopeLegacy.from({
  chainId: 1,
  gas: 21000n,
  gasPrice: 10n,
  nonce: 0n,
  to: '0x0000000000000000000000000000000000000000',
  value: 1n,
})

const eip2930 = TxEnvelopeEip2930.from({
  accessList: [],
  chainId: 1,
  gas: 21000n,
  gasPrice: 10n,
  nonce: 0n,
  to: '0x0000000000000000000000000000000000000000',
  value: 1n,
})

const eip1559 = TxEnvelopeEip1559.from({
  chainId: 1,
  gas: 21000n,
  maxFeePerGas: 10n,
  maxPriorityFeePerGas: 1n,
  nonce: 0n,
  to: '0x0000000000000000000000000000000000000000',
  value: 1n,
})

const eip4844 = TxEnvelopeEip4844.from({
  blobVersionedHashes: [
    '0x0100000000000000000000000000000000000000000000000000000000000000',
  ],
  chainId: 1,
  gas: 21000n,
  maxFeePerBlobGas: 10n,
  maxFeePerGas: 10n,
  maxPriorityFeePerGas: 1n,
  nonce: 0n,
  to: '0x0000000000000000000000000000000000000000',
  value: 1n,
})

const eip7702 = TxEnvelopeEip7702.from({
  authorizationList: [],
  chainId: 1,
  gas: 21000n,
  maxFeePerGas: 10n,
  maxPriorityFeePerGas: 1n,
  nonce: 0n,
  to: '0x0000000000000000000000000000000000000000',
  value: 1n,
})

const eip8141 = TxEnvelopeEip8141.from({
  chainId: 1,
  frames: [Frame.from({})],
  sender: '0x1111111111111111111111111111111111111111',
})
const serialized8141 =
  '0x06e601c080941111111111111111111111111111111111111111c9c8808080c280808080c28080c0'

test('exports', () => {
  expect(Object.keys(TransactionEnvelope)).toMatchInlineSnapshot(`
    [
      "assert",
      "deserialize",
      "from",
      "getSignPayload",
      "getType",
      "getSerializedType",
      "hash",
      "serialize",
      "toRpc",
      "toTransactionRequest",
      "validate",
      "FeeCapTooHighError",
      "GasPriceTooHighError",
      "InvalidChainIdError",
      "InvalidSerializedError",
      "InvalidSerializedTypeError",
      "InvalidTypeError",
      "MissingToError",
      "TipAboveFeeCapError",
    ]
  `)
})

describe('getType', () => {
  test('infers frame transactions from nonce keys', () => {
    expect([
      TransactionEnvelope.getType({ nonceKeys: [1n] }),
      TransactionEnvelope.getType({ nonceKeys: [0n] }),
      TransactionEnvelope.getType({ nonceKeys: [] }),
      TransactionEnvelope.getType({
        nonceKeys: [1n],
        frames: undefined,
        authorizationList: [],
        blobVersionedHashes: [],
        gasPrice: 1n,
      }),
      TransactionEnvelope.getType({ nonceKeys: undefined, maxFeePerGas: 1n }),
      TransactionEnvelope.getType({ nonceKeys: [1n], type: 'eip1559' }),
    ]).toMatchInlineSnapshot(`
      [
        "eip8141",
        "eip8141",
        "eip8141",
        "eip8141",
        "eip1559",
        "eip1559",
      ]
    `)
  })

  test('frame fields take precedence over blobs and fees', () => {
    expect(
      TransactionEnvelope.getType({
        blobVersionedHashes: [],
        frames: [],
        maxFeePerGas: 1n,
      }),
    ).toBe('eip8141')
    expect(
      TransactionEnvelope.getType({ frames: undefined, maxFeePerGas: 1n }),
    ).toBe('eip1559')
    expect(TransactionEnvelope.getType({ frames: [], type: 'eip1559' })).toBe(
      'eip1559',
    )
    expect(() => TransactionEnvelope.getType({ type: '0x6' })).toThrow(
      TransactionEnvelope.InvalidTypeError,
    )
  })

  test('behavior: routes explicit transaction types', () => {
    expect(TransactionEnvelope.getType(legacy)).toBe('legacy')
    expect(TransactionEnvelope.getType(eip2930)).toBe('eip2930')
    expect(TransactionEnvelope.getType(eip1559)).toBe('eip1559')
    expect(TransactionEnvelope.getType(eip4844)).toBe('eip4844')
    expect(TransactionEnvelope.getType(eip7702)).toBe('eip7702')
  })

  test('behavior: routes implicit transaction types', () => {
    expect(TransactionEnvelope.getType({ gasPrice: 1n })).toBe('legacy')
    expect(TransactionEnvelope.getType({ accessList: [], gasPrice: 1n })).toBe(
      'eip2930',
    )
    expect(TransactionEnvelope.getType({ maxFeePerGas: 1n })).toBe('eip1559')
    expect(TransactionEnvelope.getType({ blobs: [] })).toBe('eip4844')
    expect(TransactionEnvelope.getType({ maxFeePerBlobGas: 1n })).toBe(
      'eip4844',
    )
    expect(TransactionEnvelope.getType({ authorizationList: [] })).toBe(
      'eip7702',
    )
  })

  test('behavior: ignores undefined discriminator fields', () => {
    expect(
      TransactionEnvelope.getType({
        chainId: 1,
        gasPrice: undefined,
        maxFeePerGas: 1n,
      }),
    ).toBe('eip1559')
    expect(
      TransactionEnvelope.getType({
        accessList: [],
        chainId: 1,
        gasPrice: 1n,
        maxFeePerGas: undefined,
        maxPriorityFeePerGas: undefined,
      }),
    ).toBe('eip2930')
    expect(
      TransactionEnvelope.getType({
        gasPrice: 1n,
        maxFeePerGas: undefined,
        maxPriorityFeePerGas: undefined,
      }),
    ).toBe('legacy')
  })

  test('behavior: returns explicit transaction types', () => {
    expect(TransactionEnvelope.getType({ type: '0x7e' })).toMatchInlineSnapshot(
      `"0x7e"`,
    )
  })

  test('behavior: defaults ambiguous transactions to EIP-1559', () => {
    expect(TransactionEnvelope.getType({})).toBe('eip1559')
    expect(
      TransactionEnvelope.getType({
        chainId: 1,
        data: '0x1234',
        nonce: 69n,
      }),
    ).toBe('eip1559')
  })
})

describe('getSerializedType', () => {
  test('eip8141', () => {
    expect(TransactionEnvelope.getSerializedType(serialized8141)).toBe(
      'eip8141',
    )
  })

  test('behavior: routes serialized transaction types', () => {
    expect(
      TransactionEnvelope.getSerializedType(TxEnvelopeLegacy.serialize(legacy)),
    ).toBe('legacy')
    expect(
      TransactionEnvelope.getSerializedType(
        TxEnvelopeEip2930.serialize(eip2930),
      ),
    ).toBe('eip2930')
    expect(
      TransactionEnvelope.getSerializedType(
        TxEnvelopeEip1559.serialize(eip1559),
      ),
    ).toBe('eip1559')
    expect(
      TransactionEnvelope.getSerializedType(
        TxEnvelopeEip4844.serialize(eip4844),
      ),
    ).toBe('eip4844')
    expect(
      TransactionEnvelope.getSerializedType(
        TxEnvelopeEip7702.serialize(eip7702),
      ),
    ).toBe('eip7702')
  })

  test('behavior: rejects invalid serialized transaction types', () => {
    expect(() => TransactionEnvelope.getSerializedType('0x00'))
      .toThrowErrorMatchingInlineSnapshot(`
      [TransactionEnvelope.InvalidSerializedTypeError: Serialized transaction type is invalid.

      Serialized Transaction: "0x00"]
    `)
  })

  test('behavior: rejects unknown serialized transaction types', () => {
    expect(() => TransactionEnvelope.getSerializedType('0x7ec0'))
      .toThrowErrorMatchingInlineSnapshot(`
      [TransactionEnvelope.InvalidSerializedTypeError: Serialized transaction type is invalid.

      Serialized Transaction: "0x7ec0"]
    `)
  })
})

describe('deserialize', () => {
  test('eip8141', () => {
    expect(TransactionEnvelope.deserialize(serialized8141)).toEqual(
      TxEnvelopeEip8141.deserialize(serialized8141),
    )
  })

  test('behavior: routes to the matching concrete deserializer', () => {
    const serialized = TxEnvelopeEip1559.serialize(eip1559)

    expect(TransactionEnvelope.deserialize(serialized)).toEqual(
      TxEnvelopeEip1559.deserialize(serialized),
    )
  })
  test('behavior: rejects non-canonical integer fields', () => {
    // `nonce` is written `0x0001`: re-serializing would write `0x01`, so the
    // hash would not be the hash of the input.
    const serialized = `0x02${Rlp.fromHex([
      '0x01', // chainId
      '0x0001', // nonce
      '0x01', // maxPriorityFeePerGas
      '0x01', // maxFeePerGas
      '0x5208', // gas
      '0x', // to
      '0x', // value
      '0x', // data
      [], // accessList
    ]).slice(2)}` as const
    expect(() =>
      TransactionEnvelope.deserialize(serialized),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Rlp.NonCanonicalError: RLP payload is not canonically encoded: integer \`0x0001\` has a leading zero byte.]`,
    )
  })
})

describe('from', () => {
  test('eip8141', () => {
    const { type: _, ...input } = eip8141
    expect(TransactionEnvelope.from(input)).toEqual(eip8141)
    expect(TransactionEnvelope.from(serialized8141)).toEqual(
      TxEnvelopeEip8141.deserialize(serialized8141),
    )
  })

  test('behavior: routes objects to the matching concrete converter', () => {
    expect(TransactionEnvelope.from({ maxFeePerGas: 10n, chainId: 1 })).toEqual(
      TxEnvelopeEip1559.from({ maxFeePerGas: 10n, chainId: 1 }),
    )
  })

  test('behavior: falls back unknown explicit types to EIP-1559', () => {
    expect(
      TransactionEnvelope.from({
        chainId: 1,
        maxFeePerGas: 10n,
        type: '0x7e',
      }),
    ).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "maxFeePerGas": 10n,
        "type": "eip1559",
      }
    `)
  })

  test('behavior: routes serialized envelopes to the matching concrete converter', () => {
    const serialized = TxEnvelopeEip2930.serialize(eip2930)

    expect(TransactionEnvelope.from(serialized)).toEqual(
      TxEnvelopeEip2930.from(serialized),
    )
  })
})

describe('getSignPayload', () => {
  test('eip8141 proof elision', () => {
    const withProof = (proof?: `0x${string}`) =>
      TxEnvelopeEip8141.from({
        ...eip8141,
        proofs: [
          FrameProof.from({
            key: '0x1111111111111111111111111111111111111111',
            proof,
            verifier: 'secp256k1',
          }),
        ],
        frames: [...eip8141.frames],
      })
    const envelope = withProof(`0x${'aa'.repeat(65)}`)
    expect(TransactionEnvelope.getSignPayload(envelope)).toBe(
      TransactionEnvelope.getSignPayload(withProof()),
    )
    expect(TransactionEnvelope.hash(envelope, { presign: true })).toBe(
      TransactionEnvelope.getSignPayload(envelope),
    )
  })

  test('behavior: routes to the matching concrete payload helper', () => {
    expect(TransactionEnvelope.getSignPayload(eip1559)).toBe(
      TxEnvelopeEip1559.getSignPayload(eip1559),
    )
  })
})

describe('hash', () => {
  test('eip8141 without outer signature fields', () => {
    expect(TransactionEnvelope.hash(eip8141)).toBe(
      '0x9691a29973e2b3d67f5716439d84bc0c78147d8df3263c4a3d16860b2762f6a6',
    )
  })

  test('behavior: routes to the matching concrete hash helper', () => {
    expect(TransactionEnvelope.hash(eip1559, { presign: true })).toBe(
      TxEnvelopeEip1559.hash(eip1559, { presign: true }),
    )
  })
})

describe('serialize', () => {
  test('eip8141', () => {
    expect(TransactionEnvelope.serialize(eip8141)).toBe(serialized8141)
  })

  test('behavior: rejects a value above 2^256 - 1', () => {
    // `deserialize` rejects a 33-byte `value`, so `serialize` must not write one.
    const errors = [legacy, eip2930, eip1559, eip4844, eip7702].map(
      (envelope) => {
        try {
          return TransactionEnvelope.serialize({
            ...envelope,
            value: 2n ** 256n,
          } as never)
        } catch (error) {
          return `${envelope.type}: ${(error as Error).name}`
        }
      },
    )
    expect(errors).toMatchInlineSnapshot(`
      [
        "legacy: Hex.IntegerOutOfRangeError",
        "eip2930: Hex.IntegerOutOfRangeError",
        "eip1559: Hex.IntegerOutOfRangeError",
        "eip4844: Hex.IntegerOutOfRangeError",
        "eip7702: Hex.IntegerOutOfRangeError",
      ]
    `)
  })

  test('behavior: routes to the matching concrete serializer', () => {
    expect(TransactionEnvelope.serialize(eip1559)).toBe(
      TxEnvelopeEip1559.serialize(eip1559),
    )
  })

  test('behavior: defaults ambiguous transactions to EIP-1559', () => {
    expect(
      TransactionEnvelope.serialize({
        chainId: 1,
        data: '0x1234',
        nonce: 69n,
      }),
    ).toBe(
      TxEnvelopeEip1559.serialize({
        chainId: 1,
        data: '0x1234',
        nonce: 69n,
      }),
    )
  })
})

describe('toRpc', () => {
  test('converts frame envelopes', () => {
    expect(TransactionEnvelope.toRpc(eip8141)).toEqual(
      TxEnvelopeEip8141.toRpc(eip8141),
    )
  })

  test('behavior: routes to the matching concrete RPC converter', () => {
    expect(TransactionEnvelope.toRpc(eip1559)).toEqual(
      TxEnvelopeEip1559.toRpc(eip1559),
    )
  })
})

describe('assert', () => {
  test('eip8141', () => {
    expect(() => TransactionEnvelope.assert(eip8141)).not.toThrow()
    expect(() =>
      TransactionEnvelope.assert({ ...eip8141, frames: [] }),
    ).toThrow(TxEnvelopeEip8141.InvalidError)
  })

  test('behavior: routes to the matching concrete assertion', () => {
    expect(() =>
      TransactionEnvelope.assert({
        chainId: 1,
        maxFeePerGas: 1n,
        maxPriorityFeePerGas: 2n,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TransactionEnvelope.TipAboveFeeCapError: The provided tip (\`maxPriorityFeePerGas\` = 0.000000002 gwei) cannot be higher than the fee cap (\`maxFeePerGas\` = 0.000000001 gwei).]`,
    )
  })
})

describe('validate', () => {
  test('eip8141', () => {
    expect(TransactionEnvelope.validate(eip8141)).toBe(true)
    expect(TransactionEnvelope.validate({ ...eip8141, frames: [] })).toBe(false)
  })

  test('behavior: returns validation result for routed envelope', () => {
    expect(TransactionEnvelope.validate(eip1559)).toBe(true)
    expect(
      TransactionEnvelope.validate({
        chainId: 1,
        maxFeePerGas: 1n,
        maxPriorityFeePerGas: 2n,
      }),
    ).toBe(false)
  })
})

describe('getType', () => {
  test('error: rejects RPC-style type strings', () => {
    expect(() =>
      TransactionEnvelope.getType({
        chainId: 1,
        maxFeePerGas: 1n,
        type: '0x2',
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[TransactionEnvelope.InvalidTypeError: Transaction type "0x2" is invalid.]`,
    )
  })
})

describe('toTransactionRequest', () => {
  test('maps frame sender to request from', () => {
    expect(TransactionEnvelope.toTransactionRequest(eip8141)).toEqual({
      chainId: 1,
      frames: [{ executionGas: 0n, stateGas: 0n }],
      from: '0x1111111111111111111111111111111111111111',
      type: 'eip8141',
    })
  })

  test('behavior: eip1559', () => {
    const request = TransactionEnvelope.toTransactionRequest(eip1559)
    expect(request).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "gas": 21000n,
        "maxFeePerGas": 10n,
        "maxPriorityFeePerGas": 1n,
        "nonce": 0n,
        "to": "0x0000000000000000000000000000000000000000",
        "type": "eip1559",
        "value": 1n,
      }
    `)
  })

  test('behavior: preserves signature fields', () => {
    const request = TransactionEnvelope.toTransactionRequest({
      ...eip1559,
      r: '0x0000000000000000000000000000000000000000000000000000000000000001',
      s: '0x0000000000000000000000000000000000000000000000000000000000000002',
      v: 27,
      yParity: 0,
    })
    expect(request.r).toBe(
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    )
    expect(request.s).toBe(
      '0x0000000000000000000000000000000000000000000000000000000000000002',
    )
    expect(request.yParity).toBe(0)
    expect(request.v).toBe(27)
  })

  test('behavior: legacy round-trips', () => {
    const request = TransactionEnvelope.toTransactionRequest(legacy)
    expect(request).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "gas": 21000n,
        "gasPrice": 10n,
        "nonce": 0n,
        "to": "0x0000000000000000000000000000000000000000",
        "type": "legacy",
        "value": 1n,
      }
    `)
  })
})
