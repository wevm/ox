import { FrameProof } from 'ox'
import { describe, expect, test } from 'vp/test'
import * as z_TransactionRequest from '../TransactionRequest.js'
import * as z from 'zod/mini'

const address = '0x0000000000000000000000000000000000000000'
const storageKey = `0x${'11'.repeat(32)}` as const
const r = `0x${'22'.repeat(32)}` as const
const s = `0x${'33'.repeat(32)}` as const

describe('TransactionRequest', () => {
  test('decodes and encodes transaction requests', () => {
    expect(
      z.decode(z_TransactionRequest.TransactionRequest, {
        accessList: [{ address, storageKeys: [storageKey] }],
        authorizationList: [
          { address, chainId: '0x1', nonce: '0x2', r, s, yParity: '0x1' },
        ],
        blobVersionedHashes: [storageKey],
        blobs: ['0xdeadbeef'],
        chainId: '0x1',
        data: '0xdeadbeef',
        input: '0xdeadbeef',
        from: address,
        gas: '0x5208',
        gasPrice: '0x3b9aca00',
        maxFeePerBlobGas: '0x4',
        maxFeePerGas: '0x5',
        maxPriorityFeePerGas: '0x6',
        nonce: '0x7',
        to: null,
        type: '0x2',
        value: '0x8',
        r,
        s,
        yParity: '0x1',
        v: '0x1b',
      }),
    ).toMatchInlineSnapshot(`
      {
        "accessList": [
          {
            "address": "0x0000000000000000000000000000000000000000",
            "storageKeys": [
              "0x1111111111111111111111111111111111111111111111111111111111111111",
            ],
          },
        ],
        "authorizationList": [
          {
            "address": "0x0000000000000000000000000000000000000000",
            "chainId": 1,
            "nonce": 2n,
            "r": "0x2222222222222222222222222222222222222222222222222222222222222222",
            "s": "0x3333333333333333333333333333333333333333333333333333333333333333",
            "yParity": 1,
          },
        ],
        "blobVersionedHashes": [
          "0x1111111111111111111111111111111111111111111111111111111111111111",
        ],
        "blobs": [
          "0xdeadbeef",
        ],
        "chainId": 1,
        "data": "0xdeadbeef",
        "from": "0x0000000000000000000000000000000000000000",
        "gas": 21000n,
        "gasPrice": 1000000000n,
        "input": "0xdeadbeef",
        "maxFeePerBlobGas": 4n,
        "maxFeePerGas": 5n,
        "maxPriorityFeePerGas": 6n,
        "nonce": 7n,
        "r": "0x2222222222222222222222222222222222222222222222222222222222222222",
        "s": "0x3333333333333333333333333333333333333333333333333333333333333333",
        "to": null,
        "type": "eip1559",
        "v": 27,
        "value": 8n,
        "yParity": 1,
      }
    `)
    expect(
      z.encode(z_TransactionRequest.TransactionRequest, {
        accessList: [{ address, storageKeys: [storageKey] }],
        authorizationList: [
          { address, chainId: 1, nonce: 2n, r, s, yParity: 1 },
        ],
        blobVersionedHashes: [storageKey],
        blobs: ['0xdeadbeef'],
        chainId: 1,
        data: '0xdeadbeef',
        input: '0xdeadbeef',
        from: address,
        gas: 21000n,
        gasPrice: 1000000000n,
        maxFeePerBlobGas: 4n,
        maxFeePerGas: 5n,
        maxPriorityFeePerGas: 6n,
        nonce: 7n,
        to: null,
        type: 'eip1559',
        value: 8n,
        r,
        s,
        yParity: 1,
        v: 27,
      }),
    ).toMatchInlineSnapshot(`
      {
        "accessList": [
          {
            "address": "0x0000000000000000000000000000000000000000",
            "storageKeys": [
              "0x1111111111111111111111111111111111111111111111111111111111111111",
            ],
          },
        ],
        "authorizationList": [
          {
            "address": "0x0000000000000000000000000000000000000000",
            "chainId": "0x1",
            "nonce": "0x2",
            "r": "0x2222222222222222222222222222222222222222222222222222222222222222",
            "s": "0x3333333333333333333333333333333333333333333333333333333333333333",
            "yParity": "0x1",
          },
        ],
        "blobVersionedHashes": [
          "0x1111111111111111111111111111111111111111111111111111111111111111",
        ],
        "blobs": [
          "0xdeadbeef",
        ],
        "chainId": "0x1",
        "data": "0xdeadbeef",
        "from": "0x0000000000000000000000000000000000000000",
        "gas": "0x5208",
        "gasPrice": "0x3b9aca00",
        "input": "0xdeadbeef",
        "maxFeePerBlobGas": "0x4",
        "maxFeePerGas": "0x5",
        "maxPriorityFeePerGas": "0x6",
        "nonce": "0x7",
        "r": "0x2222222222222222222222222222222222222222222222222222222222222222",
        "s": "0x3333333333333333333333333333333333333333333333333333333333333333",
        "to": null,
        "type": "0x2",
        "v": "0x1b",
        "value": "0x8",
        "yParity": "0x1",
      }
    `)
  })

  test('TransactionRequestToRpc accepts numberish encode inputs', () => {
    const decoded = {
      chainId: 1,
      from: address,
      gas: 21000n,
      maxFeePerGas: 5n,
      maxPriorityFeePerGas: 6n,
      nonce: 7n,
      to: null,
      type: 'eip1559',
      value: 8n,
    } as const
    const expected = z.encode(z_TransactionRequest.TransactionRequest, decoded)

    expect(
      z.encode(z_TransactionRequest.TransactionRequestToRpc, {
        ...decoded,
        gas: 21000,
        maxFeePerGas: 5,
        value: 8,
      }),
    ).toEqual(expected)
    expect(
      z.encode(z_TransactionRequest.TransactionRequestToRpc, {
        ...decoded,
        gas: '0x5208',
        nonce: '0x7',
      }),
    ).toEqual(expected)
  })

  test('preserves unknown transaction types', () => {
    expect(z.decode(z_TransactionRequest.TransactionRequest, { type: '0x99' }))
      .toMatchInlineSnapshot(`
      {
        "type": "0x99",
      }
    `)
    expect(
      z.encode(z_TransactionRequest.TransactionRequest, { type: 'custom' }),
    ).toMatchInlineSnapshot(`
      {
        "type": "custom",
      }
    `)
  })

  test('rejects invalid quantities and nested values', () => {
    expect(
      z.safeDecode(z_TransactionRequest.TransactionRequest, {
        gas: '0x',
      }).success,
    ).toBe(false)
    expect(
      z.safeDecode(z_TransactionRequest.TransactionRequest, {
        accessList: [{ address, storageKeys: ['0x1'] }],
      }).success,
    ).toBe(false)
    expect(
      z.safeDecode(z_TransactionRequest.TransactionRequest, {
        authorizationList: [
          { address, chainId: '0x1', nonce: '0x2', r, s, yParity: '0x100' },
        ],
      }).success,
    ).toBe(false)
  })
})

describe('frame requests', () => {
  test.each([
    z_TransactionRequest.TransactionRequest,
    z_TransactionRequest.TransactionRequestToRpc,
  ])('preserves gas omission and zero through the request codec', (schema) => {
    const decoded = z.decode(schema, {
      type: '0x6',
      frames: [{ mode: '0x2' }, { mode: '0x2', stateGas: '0x0' }],
    })
    expect(decoded).toEqual({
      type: 'eip8141',
      frames: [
        { mode: 2, flags: 0, data: '0x', value: 0n },
        { mode: 2, flags: 0, data: '0x', value: 0n, stateGas: 0n },
      ],
    })
    expect(z.encode(schema, decoded)).toEqual({
      type: '0x6',
      frames: [
        { mode: '0x2', flags: '0x0', data: '0x', value: '0x0' },
        {
          mode: '0x2',
          flags: '0x0',
          data: '0x',
          value: '0x0',
          stateGas: '0x0',
        },
      ],
    })
  })
  test('moves leading proof frames into proofs, preserving an omitted gas budget', () => {
    const proof = FrameProof.from({
      key: `0x${'11'.repeat(32)}`,
      verifier: '0x2222222222222222222222222222222222222222',
    })
    const { executionGas: _, ...proofRpc } = FrameProof.toRpc(proof)
    const rpc = { type: '0x6', frames: [proofRpc, { mode: '0x2' }] } as const

    const decoded = z.decode(z_TransactionRequest.TransactionRequest, rpc)

    expect(decoded.proofs).toEqual([proof])
    expect(decoded.frames).toEqual([
      { mode: 2, flags: 0, data: '0x', value: 0n },
    ])
    expect(z.encode(z_TransactionRequest.TransactionRequest, decoded)).toEqual({
      ...rpc,
      frames: [
        proofRpc,
        { mode: '0x2', flags: '0x0', data: '0x', value: '0x0' },
      ],
    })
    expect(
      z.safeDecode(z_TransactionRequest.TransactionRequest, {
        type: '0x6',
        frames: [{ mode: '0x2' }, proofRpc],
      }).success,
    ).toBe(false)
  })
  test('keeps a leanSPHINCS claim over the 40-byte signature hash', () => {
    const proof = FrameProof.from({
      key: `0x${'11'.repeat(40)}`,
      verifier: 'leanSphincs',
    })
    const rpc = {
      type: '0x6',
      frames: [FrameProof.toRpc(proof), { mode: '0x2' }],
    } as const
    expect(
      z.decode(z_TransactionRequest.TransactionRequest, rpc).proofs,
    ).toEqual([proof])
  })
  test('encodes numberish frame limits', () => {
    expect(
      z.encode(z_TransactionRequest.TransactionRequestToRpc, {
        frames: [{ mode: 'sender', executionGas: 50000, stateGas: '0x0' }],
      }),
    ).toEqual({
      frames: [
        {
          mode: '0x2',
          flags: '0x0',
          data: '0x',
          value: '0x0',
          executionGas: '0xc350',
          stateGas: '0x0',
        },
      ],
    })
  })
  test.each([
    { mode: '0x3' },
    { mode: '0x2', executionGas: '0x00' },
    { mode: '0x2', stateGas: null },
    {},
  ])('rejects malformed frame request %j', (frame) => {
    expect(
      z.safeParse(z_TransactionRequest.TransactionRequest, { frames: [frame] })
        .success,
    ).toBe(false)
  })
})
