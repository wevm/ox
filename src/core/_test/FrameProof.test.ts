import { Frame, FrameProof } from 'ox'
import { describe, expect, test } from 'vitest'

const key = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
const paddedKey = `0x${'00'.repeat(12)}${key.slice(2)}` as const
const publicKey = `0x${'11'.repeat(40)}` as const

describe('from', () => {
  test('defaults a protocol verifier claim to the signature hash and a placeholder proof', () => {
    const proof = FrameProof.from({ key, verifier: 'secp256k1' })
    expect({
      ...proof,
      proof: `${proof.proof.slice(0, 10)}…`,
    }).toMatchInlineSnapshot(`
      {
        "executionGas": 3100n,
        "key": "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
        "proof": "0x00000000…",
        "verifier": "0x00000000000000000000000000000000000081a1",
      }
    `)
    expect(proof.proof).toBe(`0x${'00'.repeat(65)}`)
  })

  test('claims the 40-byte signature hash with a leanSPHINCS public key', () => {
    const proof = FrameProof.from({ key: publicKey, verifier: 'leanSphincs' })
    expect({
      ...proof,
      proof: `${proof.proof.slice(0, 10)}…`,
    }).toMatchInlineSnapshot(`
      {
        "executionGas": 23600n,
        "key": "0x11111111111111111111111111111111111111111111111111111111111111111111111111111111",
        "proof": "0x00000000…",
        "verifier": "0x00000000000000000000000000000000000081a3",
        "wide": true,
      }
    `)
    expect((proof.proof.length - 2) / 2).toBe(6772)
    expect(
      FrameProof.from({ key: publicKey, verifier: 'leanSphincs', wide: false }),
    ).not.toHaveProperty('wide')
  })

  test('accepts a verifier address and leaves contract verifier gas to the node', () => {
    expect(
      FrameProof.from({
        key,
        message: '0xab',
        proof: '0xc0ffee',
        verifier: '0x1111111111111111111111111111111111111111',
      }),
    ).toEqual({
      key: paddedKey,
      message: `0x${'00'.repeat(31)}ab`,
      proof: '0xc0ffee',
      verifier: '0x1111111111111111111111111111111111111111',
    })
    expect(
      FrameProof.from({
        key: publicKey,
        verifier: '0x00000000000000000000000000000000000081A3',
      }),
    ).toMatchObject({
      executionGas: 23_600n,
      verifier: FrameProof.verifiers.leanSphincs,
      wide: true,
    })
  })

  test('keeps keys and messages longer than 32 bytes', () => {
    const message = `0x${'ab'.repeat(64)}` as const
    expect(FrameProof.from({ key: publicKey, message, verifier: key })).toEqual(
      { key: publicKey, message, proof: '0x', verifier: key },
    )
  })
})

describe('assert', () => {
  const proof = {
    key: paddedKey,
    proof: '0x',
    verifier: '0x00000000000000000000000000000000000000aa',
  } as const

  test.each([
    [{ key: key }, 'key must be a non-zero value of 32 to 64 bytes.'],
    [
      { key: `0x${'00'.repeat(40)}` },
      'key must be a non-zero value of 32 to 64 bytes.',
    ],
    [
      { key: `0x${'11'.repeat(65)}` },
      'key must be a non-zero value of 32 to 64 bytes.',
    ],
    [{ message: `0x${'00'.repeat(32)}` }, 'is the signature hash'],
    [{ message: `0x${'00'.repeat(40)}` }, 'is the signature hash'],
    [{ message: '0xab' }, 'message must contain 32 to 64 bytes.'],
    [
      { message: `0x${'ab'.repeat(65)}` },
      'message must contain 32 to 64 bytes.',
    ],
    [
      { message: `0x${'ab'.repeat(32)}`, wide: true },
      'wide applies only to an omitted message.',
    ],
    [{ executionGas: 2n ** 64n }, 'executionGas must be an unsigned 64-bit'],
    [{ proof: '0xabc' }, 'proof must contain whole bytes.'],
  ] as const)('rejects invalid proof %#', (fields, details) => {
    expect(() => FrameProof.assert({ ...proof, ...fields })).toThrow(details)
    expect(FrameProof.validate({ ...proof, ...fields })).toBe(false)
  })

  test('accepts zero messages that do not stand for the signature hash', () => {
    for (const size of [33, 39, 41, 64])
      expect(
        FrameProof.validate({
          ...proof,
          message: `0x${'00'.repeat(size)}`,
        }),
      ).toBe(true)
  })

  test('accepts an empty contract verifier proof', () => {
    expect(FrameProof.validate(proof)).toBe(true)
  })
})

describe('tuple', () => {
  test('encodes the claim lengths, key, message, and proof', () => {
    const proof = FrameProof.from({
      key,
      message: '0xab',
      executionGas: 7_000n,
      proof: '0xc0ffee',
      verifier: '0x00000000000000000000000000000000000000aa',
    })
    const tuple = FrameProof.toTuple(proof)
    expect(tuple).toEqual([
      '0x03',
      '0x',
      '0x00000000000000000000000000000000000000aa',
      ['0x1b58', '0x'],
      '0x',
      `0x2020${paddedKey.slice(2)}${'00'.repeat(31)}abc0ffee`,
    ])
    expect(FrameProof.fromTuple(tuple)).toEqual(proof)
  })

  test('encodes a wide signature hash claim as 40 zero bytes', () => {
    const proof = FrameProof.from({
      key: publicKey,
      proof: '0x',
      verifier: 'leanSphincs',
    })
    const tuple = FrameProof.toTuple(proof)
    expect(tuple[5]).toBe(`0x2828${publicKey.slice(2)}${'00'.repeat(40)}`)
    expect(FrameProof.fromTuple(tuple)).toEqual({
      ...proof,
      executionGas: 23_600n,
    })
  })

  test.each([
    [32, {}],
    [40, { wide: true }],
    [33, { message: `0x${'00'.repeat(33)}` }],
    [41, { message: `0x${'00'.repeat(41)}` }],
  ] as const)('decodes a zero message of %i bytes', (size, fields) => {
    expect(
      FrameProof.fromTuple([
        '0x03',
        '0x',
        FrameProof.verifiers.secp256k1,
        ['0x', '0x'],
        '0x',
        `0x20${size.toString(16)}${paddedKey.slice(2)}${'00'.repeat(size)}`,
      ]),
    ).toEqual({
      executionGas: 0n,
      key: paddedKey,
      proof: '0x',
      verifier: FrameProof.verifiers.secp256k1,
      ...fields,
    })
  })

  const data = `0x2020${paddedKey.slice(2)}${'00'.repeat(32)}` as const
  const target = FrameProof.verifiers.secp256k1
  test.each([
    [['0x02', '0x', target, ['0x', '0x'], '0x', data], 'mode 3'],
    [['0x03', '0x01', target, ['0x', '0x'], '0x', data], 'cannot set flags'],
    [['0x03', '0x08', target, ['0x', '0x'], '0x', data], 'cannot set flags'],
    [['0x03', '0x', target, ['0x', '0x01'], '0x', data], 'state gas'],
    [['0x03', '0x', target, ['0x', '0x'], '0x01', data], 'transfer value'],
    [['0x03', '0x', '0x', ['0x', '0x'], '0x', data], 'target a verifier'],
    [
      ['0x03', '0x', target, ['0x', '0x'], '0x', '0x2020'],
      'must start with a claim',
    ],
    [
      ['0x03', '0x', target, ['0x', '0x'], '0x', data.slice(0, -2)],
      'must start with a claim',
    ],
    [
      ['0x03', '0x', target, ['0x', '0x'], '0x', `0x1f20${data.slice(8)}`],
      'must start with a claim',
    ],
    [
      [
        '0x03',
        '0x',
        target,
        ['0x', '0x'],
        '0x',
        `0x2041${data.slice(6)}${'00'.repeat(33)}`,
      ],
      'must start with a claim',
    ],
    // The devnet-0 layout, key || message, has no length bytes.
    [
      [
        '0x03',
        '0x',
        target,
        ['0x', '0x'],
        '0x',
        `${paddedKey}${'00'.repeat(32)}`,
      ],
      'must start with a claim',
    ],
    [
      ['0x03', '0x', target, ['0x', '0x'], '0x', `0x2020${'00'.repeat(64)}`],
      'non-zero',
    ],
    [['0x0003', '0x', target, ['0x', '0x'], '0x', data], 'minimal'],
  ] as const)('rejects invalid proof frame %#', (tuple, details) => {
    expect(() => FrameProof.fromTuple(tuple as Frame.Tuple)).toThrow(details)
  })
})

describe('rpc', () => {
  test('round-trips through the RPC proof frame', () => {
    const proof = FrameProof.from({ key, verifier: 'secp256k1' })
    const rpc = FrameProof.toRpc(proof)
    expect({
      ...rpc,
      data: `${rpc.data.slice(0, 10)}…`,
    }).toMatchInlineSnapshot(`
      {
        "data": "0x20200000…",
        "executionGas": "0xc1c",
        "flags": "0x0",
        "mode": "0x3",
        "stateGas": "0x0",
        "target": "0x00000000000000000000000000000000000081a1",
        "value": "0x0",
      }
    `)
    expect(FrameProof.fromRpc(rpc)).toEqual(proof)
    const lean = FrameProof.from({ key: publicKey, verifier: 'leanSphincs' })
    expect(FrameProof.fromRpc(FrameProof.toRpc(lean))).toEqual(lean)
  })

  test('keeps an omitted request gas budget omitted', () => {
    const { executionGas: _, ...rpc } = FrameProof.toRpc(
      FrameProof.from({ key, verifier: 'secp256k1' }),
    )
    expect(FrameProof.fromRpc(rpc)).not.toHaveProperty('executionGas')
  })

  test('rejects other frames', () => {
    expect(() =>
      FrameProof.fromRpc(Frame.toRpc({ mode: 'verify' })),
    ).toThrowErrorMatchingInlineSnapshot(
      `[FrameProof.InvalidError: Invalid frame proof.

Details: Expected a proof frame (mode 3).]`,
    )
  })
})
