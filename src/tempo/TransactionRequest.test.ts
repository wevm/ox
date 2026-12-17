import {
  AccountConfig,
  type AccountSimulation,
  TransactionRequest,
} from 'ox/tempo'
import { describe, expect, test } from 'vitest'

const accountSimulationRpc = {
  approvals: [
    {
      keyType: 'webAuthn',
      keyData: '0x0005',
      owner: '0x1111111111111111111111111111111111111111',
    },
  ],
  config:
    '0xf852a011111111111111111111111111111111111111111111111111111111111111118002eed694111111111111111111111111111111111111111101d694bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb01',
} as const satisfies AccountSimulation.Rpc

const accountSimulation = {
  approvals: [
    {
      keyType: 'webAuthn',
      keyData: '0x0005',
      owner: '0x1111111111111111111111111111111111111111',
    },
  ],
  config: AccountConfig.from({
    owners: [
      {
        owner: '0x1111111111111111111111111111111111111111',
        weight: 1,
      },
      {
        owner: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        weight: 1,
      },
    ],
    salt: `0x${'11'.repeat(32)}`,
    threshold: 2,
  }),
} as const satisfies AccountSimulation.Spec

describe('fromRpc', () => {
  test('default', () => {
    const request = TransactionRequest.fromRpc({
      calls: [
        {
          data: '0xdeadbeef',
          to: '0xcafebabecafebabecafebabecafebabecafebabe',
        },
      ],
      feeToken: '0x20c0000000000000000000000000000000000000',
      type: '0x76',
    })
    expect(request).toMatchInlineSnapshot(`
      {
        "calls": [
          {
            "data": "0xdeadbeef",
            "to": "0xcafebabecafebabecafebabecafebabecafebabe",
          },
        ],
        "feeToken": "0x20c0000000000000000000000000000000000000",
        "type": "tempo",
      }
    `)
  })

  test('behavior: calls with value', () => {
    const request = TransactionRequest.fromRpc({
      calls: [
        {
          data: '0xdeadbeef',
          to: '0xcafebabecafebabecafebabecafebabecafebabe',
          value: '0x2386f26fc10000',
        },
      ],
      type: '0x76',
    })
    expect(request.calls).toMatchInlineSnapshot(`
      [
        {
          "data": "0xdeadbeef",
          "to": "0xcafebabecafebabecafebabecafebabecafebabe",
          "value": 10000000000000000n,
        },
      ]
    `)
  })

  test('behavior: validBefore + validAfter', () => {
    const request = TransactionRequest.fromRpc({
      calls: [],
      validBefore: '0x64',
      validAfter: '0x32',
      type: '0x76',
    })
    expect(request.validBefore).toBe(100)
    expect(request.validAfter).toBe(50)
  })

  test('behavior: nonceKey', () => {
    const request = TransactionRequest.fromRpc({
      calls: [],
      nonceKey: '0xff',
      type: '0x76',
    })
    expect(request.nonceKey).toBe(255n)
  })

  test('behavior: configurableAccount key type decodes as configurable', () => {
    const request = TransactionRequest.fromRpc({
      keyType: 'configurableAccount',
      type: '0x76',
    })
    expect(request.keyType).toMatchInlineSnapshot(`"configurable"`)
  })

  test('behavior: slhDsa128s key type decodes as slhDsa128', () => {
    const request = TransactionRequest.fromRpc({
      keyType: 'slhDsa128s',
      type: '0x76',
    })
    expect(request.keyType).toBe('slhDsa128')
  })

  test('behavior: account simulation', () => {
    const request = TransactionRequest.fromRpc({
      from: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      configurableAccountSimulation: accountSimulationRpc,
      type: '0x76',
    })

    expect(request.accountSimulation).toMatchInlineSnapshot(`
      {
        "approvals": [
          {
            "keyData": "0x0005",
            "keyType": "webAuthn",
            "owner": "0x1111111111111111111111111111111111111111",
          },
        ],
        "config": {
          "owners": [
            {
              "owner": "0x1111111111111111111111111111111111111111",
              "weight": 1,
            },
            {
              "owner": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
              "weight": 1,
            },
          ],
          "salt": "0x1111111111111111111111111111111111111111111111111111111111111111",
          "threshold": 2,
          "version": 0n,
        },
      }
    `)
  })

  test('behavior: empty', () => {
    const request = TransactionRequest.fromRpc({})
    expect(request).toMatchInlineSnapshot('{}')
  })
})

describe('toRpc', () => {
  test('default', () => {
    const request = TransactionRequest.toRpc({
      calls: [
        {
          data: '0xdeadbeef',
          to: '0xcafebabecafebabecafebabecafebabecafebabe',
        },
      ],
      feeToken: '0x20c0000000000000000000000000000000000000',
    })
    expect(request).toMatchInlineSnapshot(`
      {
        "calls": [
          {
            "data": "0xdeadbeef",
            "to": "0xcafebabecafebabecafebabecafebabecafebabe",
            "value": "0x",
          },
        ],
        "feeToken": "0x20c0000000000000000000000000000000000000",
        "type": "0x76",
      }
    `)
  })

  test('behavior: to/data/value folded into calls', () => {
    const request = TransactionRequest.toRpc({
      to: '0xcafebabecafebabecafebabecafebabecafebabe',
      data: '0xdeadbeef',
      value: 1000n,
      feeToken: '0x20c0000000000000000000000000000000000000',
    })
    expect(request).toMatchInlineSnapshot(`
      {
        "calls": [
          {
            "data": "0xdeadbeef",
            "to": "0xcafebabecafebabecafebabecafebabecafebabe",
            "value": "0x3e8",
          },
        ],
        "feeToken": "0x20c0000000000000000000000000000000000000",
        "type": "0x76",
      }
    `)
  })

  test('behavior: account simulation', () => {
    const request = TransactionRequest.toRpc({
      accountSimulation,
      from: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    })

    expect(request).toMatchInlineSnapshot(`
      {
        "configurableAccountSimulation": {
          "approvals": [
            {
              "keyData": "0x0005",
              "keyType": "webAuthn",
              "owner": "0x1111111111111111111111111111111111111111",
            },
          ],
          "config": "0xf852a011111111111111111111111111111111111111111111111111111111111111118002eed694111111111111111111111111111111111111111101d694bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb01",
        },
        "from": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "type": "0x76",
      }
    `)
  })

  test('behavior: slhDsa128 key type encodes as slhDsa128s', () => {
    const request = TransactionRequest.toRpc({
      keyType: 'slhDsa128',
    })
    expect(request.keyType).toBe('slhDsa128s')
  })

  test('error: nonceKey with the reserved subblock prefix', () => {
    expect(() =>
      TransactionRequest.toRpc({
        calls: [
          {
            data: '0xdeadbeef',
            to: '0xcafebabecafebabecafebabecafebabecafebabe',
          },
        ],
        nonceKey: 0x5bn << 248n,
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [NonceKey.ReservedPrefixError: Nonce key 0x5b00000000000000000000000000000000000000000000000000000000000000 uses the subblock prefix (0x5b) that Tempo reserves.

      Tempo rejects these transactions before they reach a block. Use \`NonceKey.from\` to derive a key from a seed.]
    `)
  })
})

describe('roundtrip', () => {
  test('toRpc -> fromRpc', () => {
    const original: TransactionRequest.TransactionRequest = {
      calls: [
        {
          data: '0xdeadbeef',
          to: '0xcafebabecafebabecafebabecafebabecafebabe',
          value: 10000000000000000n,
        },
        {
          data: '0x',
          to: '0x1234567890123456789012345678901234567890',
        },
      ],
      feeToken: '0x20c0000000000000000000000000000000000001',
      validBefore: 100,
      validAfter: 50,
      nonceKey: 255n,
      gas: 100000n,
      maxFeePerGas: 1000000000n,
      keyAuthorizationSimulation: accountSimulation,
      accountSimulation,
    }

    const rpc = TransactionRequest.toRpc(original)
    const converted = TransactionRequest.fromRpc(rpc)

    expect(converted.calls).toEqual(
      original.calls!.map((call) => ({
        to: call.to,
        data: call.data ?? '0x',
        value: call.value,
      })),
    )
    expect(converted.feeToken).toEqual(
      '0x20c0000000000000000000000000000000000001',
    )
    expect(converted.validBefore).toBe(original.validBefore)
    expect(converted.validAfter).toBe(original.validAfter)
    expect(converted.nonceKey).toBe(original.nonceKey)
    expect(converted.gas).toBe(original.gas)
    expect(converted.maxFeePerGas).toBe(original.maxFeePerGas)
    expect(converted.keyAuthorizationSimulation).toEqual(
      original.keyAuthorizationSimulation,
    )
    expect(converted.accountSimulation).toEqual(original.accountSimulation)
    expect(converted.type).toBe('tempo')
  })

  test('fromRpc -> toRpc', () => {
    const original: TransactionRequest.Rpc = {
      calls: [
        {
          data: '0xdeadbeef',
          to: '0xcafebabecafebabecafebabecafebabecafebabe',
          value: '0x2386f26fc10000',
        },
      ],
      feeToken: '0x20c0000000000000000000000000000000000000',
      validBefore: '0x64',
      validAfter: '0x32',
      nonceKey: '0xff',
      gas: '0x186a0',
      keyAuthorizationSimulation: accountSimulationRpc,
      configurableAccountSimulation: accountSimulationRpc,
      type: '0x76',
    }

    const request = TransactionRequest.fromRpc(original)
    const rpc = TransactionRequest.toRpc(request)

    expect(rpc.calls).toEqual(original.calls)
    expect(rpc.feeToken).toBe(original.feeToken)
    expect(rpc.validBefore).toBe(original.validBefore)
    expect(rpc.validAfter).toBe(original.validAfter)
    expect(rpc.nonceKey).toBe(original.nonceKey)
    expect(rpc.gas).toBe(original.gas)
    expect(rpc.keyAuthorizationSimulation).toEqual(
      original.keyAuthorizationSimulation,
    )
    expect(rpc.configurableAccountSimulation).toEqual(
      original.configurableAccountSimulation,
    )
    expect(rpc.type).toBe('0x76')
  })
})
