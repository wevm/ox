import { Frame, FrameProof } from 'ox'
import { describe, expect, test } from 'vitest'

const key = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
const paddedKey = `0x${'00'.repeat(12)}${key.slice(2)}` as const

describe('from', () => {
  test('defaults a protocol verifier claim to the signature hash and a placeholder proof', () => {
    const proof = FrameProof.from({ key, verifier: 'secp256k1' })
    expect({
      ...proof,
      proof: `${proof.proof.slice(0, 10)}…`,
    }).toMatchInlineSnapshot(`
      {
        "commit": false,
        "executionGas": 3100n,
        "key": "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
        "proof": "0x00000000…",
        "verifier": "0x00000000000000000000000000000000000081a1",
      }
    `)
    expect(proof.proof).toBe(`0x${'00'.repeat(65)}`)
  })

  test.each([
    ['secp256k1', 3_100n, 65],
    ['p256', 7_000n, 128],
    ['leanSphincs', 13_300n, 7740],
  ] as const)('sizes the %s placeholder and gas', (verifier, gas, size) => {
    const proof = FrameProof.from({ key, verifier })
    expect(proof.executionGas).toBe(gas)
    expect((proof.proof.length - 2) / 2).toBe(size)
  })

  test('accepts a verifier address and leaves contract verifier gas to the node', () => {
    expect(
      FrameProof.from({
        commit: true,
        key,
        message: '0xab',
        proof: '0xc0ffee',
        verifier: '0x1111111111111111111111111111111111111111',
      }),
    ).toEqual({
      commit: true,
      key: paddedKey,
      message: `0x${'00'.repeat(31)}ab`,
      proof: '0xc0ffee',
      verifier: '0x1111111111111111111111111111111111111111',
    })
    expect(
      FrameProof.from({
        key,
        verifier: '0x00000000000000000000000000000000000081A3',
      }),
    ).toMatchObject({
      executionGas: 13_300n,
      verifier: FrameProof.verifiers.leanSphincs,
    })
  })

  test('rejects a committed proof over the signature hash', () => {
    expect(() =>
      FrameProof.from({ commit: true, key, verifier: 'secp256k1' }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[FrameProof.InvalidError: Invalid frame proof.

Details: A committed proof requires an explicit message.]`,
    )
  })
})

describe('assert', () => {
  const proof = {
    key: paddedKey,
    proof: '0x',
    verifier: FrameProof.verifiers.p256,
  } as const

  test.each([
    [{ key: key }, 'key must be a non-zero 32-byte value.'],
    [{ key: `0x${'00'.repeat(32)}` }, 'key must be a non-zero 32-byte value.'],
    [
      { message: `0x${'00'.repeat(32)}` },
      'message must be a non-zero 32-byte value',
    ],
    [{ message: '0xab' }, 'message must be a non-zero 32-byte value'],
    [{ executionGas: 2n ** 64n }, 'executionGas must be an unsigned 64-bit'],
    [{ proof: '0xabc' }, 'proof must contain whole bytes.'],
  ] as const)('rejects invalid proof %#', (fields, details) => {
    expect(() => FrameProof.assert({ ...proof, ...fields })).toThrow(details)
    expect(FrameProof.validate({ ...proof, ...fields })).toBe(false)
  })

  test('accepts an empty contract verifier proof', () => {
    expect(FrameProof.validate(proof)).toBe(true)
  })
})

describe('tuple', () => {
  test('encodes the proof frame wire shape', () => {
    const proof = FrameProof.from({
      commit: true,
      key,
      message: '0xab',
      proof: '0xc0ffee',
      verifier: 'p256',
    })
    const tuple = FrameProof.toTuple(proof)
    expect(tuple).toEqual([
      '0x03',
      '0x08',
      FrameProof.verifiers.p256,
      ['0x1b58', '0x'],
      '0x',
      `${paddedKey}${'00'.repeat(31)}abc0ffee`,
    ])
    expect(FrameProof.fromTuple(tuple)).toEqual(proof)
  })

  test('decodes a zero message as the signature hash and an empty proof', () => {
    expect(
      FrameProof.fromTuple([
        '0x03',
        '0x',
        FrameProof.verifiers.secp256k1,
        ['0x', '0x'],
        '0x',
        `${paddedKey}${'00'.repeat(32)}`,
      ]),
    ).toEqual({
      commit: false,
      executionGas: 0n,
      key: paddedKey,
      proof: '0x',
      verifier: FrameProof.verifiers.secp256k1,
    })
  })

  const data = `${paddedKey}${'00'.repeat(32)}` as const
  const target = FrameProof.verifiers.secp256k1
  test.each([
    [['0x02', '0x', target, ['0x', '0x'], '0x', data], 'mode 3'],
    [['0x03', '0x01', target, ['0x', '0x'], '0x', data], 'commitProof flag'],
    [['0x03', '0x', target, ['0x', '0x01'], '0x', data], 'state gas'],
    [['0x03', '0x', target, ['0x', '0x'], '0x01', data], 'transfer value'],
    [['0x03', '0x', '0x', ['0x', '0x'], '0x', data], 'target a verifier'],
    [['0x03', '0x', target, ['0x', '0x'], '0x', '0x01'], '32-byte key'],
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
        "data": "0x00000000…",
        "executionGas": "0xc1c",
        "flags": "0x0",
        "mode": "0x3",
        "stateGas": "0x0",
        "target": "0x00000000000000000000000000000000000081a1",
        "value": "0x0",
      }
    `)
    expect(FrameProof.fromRpc(rpc)).toEqual(proof)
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
