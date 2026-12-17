import { describe, expect, test } from 'vp/test'
import * as core_TransactionRequest from '../../../tempo/TransactionRequest.js'
import * as z_TransactionRequest from '../TransactionRequest.js'
import * as z from 'zod/mini'

const rpc = {
  calls: [
    {
      data: '0xdeadbeef',
      to: '0xcafebabecafebabecafebabecafebabecafebabe',
      value: '0x9b6e64a8ec60000',
    },
  ],
  chainId: '0x1',
  feeToken: '0x20c0000000000000000000000000000000000000',
  from: '0x814e5e0e31016b9a7f138c76b7e7b2bb5c1ab6a6',
  maxFeePerGas: '0x2',
  type: '0x76',
} as const

describe('TransactionRequest', () => {
  test('decodes an rpc tempo transaction request', () => {
    const decoded = z.decode(z_TransactionRequest.TransactionRequest, rpc)
    expect(decoded).toMatchObject({
      chainId: 1,
      feeToken: '0x20c0000000000000000000000000000000000000',
      from: '0x814e5e0e31016b9a7f138c76b7e7b2bb5c1ab6a6',
      maxFeePerGas: 2n,
      type: 'tempo',
    })
    expect(decoded.calls).toEqual([
      {
        data: '0xdeadbeef',
        to: '0xcafebabecafebabecafebabecafebabecafebabe',
        value: 700000000000000000n,
      },
    ])
  })

  test('round-trips via encode', () => {
    const decoded = z.decode(z_TransactionRequest.TransactionRequest, rpc)
    expect(z.encode(z_TransactionRequest.TransactionRequest, decoded)).toEqual(
      core_TransactionRequest.toRpc(decoded),
    )
  })

  test('capabilities and key hints round-trip', () => {
    const hints = {
      capabilities: { balanceDiffs: true },
      keyData: '0x0578',
      keyId: '0xcccccccccccccccccccccccccccccccccccccccc',
      keyType: 'webAuthn',
    } as const

    const decoded = z.decode(z_TransactionRequest.TransactionRequest, {
      ...rpc,
      ...hints,
    })
    expect(decoded).toMatchObject(hints)

    const encoded = z.encode(z_TransactionRequest.TransactionRequest, decoded)
    expect(encoded).toMatchObject(hints)
    expect(encoded).toEqual(core_TransactionRequest.toRpc(decoded))
  })

  test('account simulation round-trips', () => {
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
    } as const

    const decoded = z.decode(z_TransactionRequest.TransactionRequest, {
      ...rpc,
      keyAuthorizationSimulation: accountSimulationRpc,
      configurableAccountSimulation: accountSimulationRpc,
    })
    expect(decoded).toEqual(
      core_TransactionRequest.fromRpc({
        ...rpc,
        keyAuthorizationSimulation: accountSimulationRpc,
        configurableAccountSimulation: accountSimulationRpc,
      }),
    )
    expect(decoded.accountSimulation).toEqual(
      decoded.keyAuthorizationSimulation,
    )

    const encoded = z.encode(z_TransactionRequest.TransactionRequest, decoded)
    expect(encoded.keyAuthorizationSimulation).toStrictEqual(
      accountSimulationRpc,
    )
    expect(encoded.configurableAccountSimulation).toStrictEqual(
      accountSimulationRpc,
    )
    expect(encoded).toEqual(core_TransactionRequest.toRpc(decoded))
  })

  test('configurable key type maps to the configurableAccount RPC key type', () => {
    const decoded = z.decode(z_TransactionRequest.TransactionRequest, {
      ...rpc,
      keyType: 'configurableAccount',
    })
    expect(decoded.keyType).toBe('configurable')
    expect(decoded).toEqual(
      core_TransactionRequest.fromRpc({
        ...rpc,
        keyType: 'configurableAccount',
      }),
    )

    const encoded = z.encode(z_TransactionRequest.TransactionRequest, decoded)
    expect(encoded.keyType).toBe('configurableAccount')
    expect(encoded).toEqual(core_TransactionRequest.toRpc(decoded))
  })

  test('slhDsa128 key type maps to the slhDsa128s RPC key type', () => {
    const decoded = z.decode(z_TransactionRequest.TransactionRequest, {
      ...rpc,
      keyType: 'slhDsa128s',
    })
    expect(decoded.keyType).toBe('slhDsa128')
    expect(decoded).toEqual(
      core_TransactionRequest.fromRpc({
        ...rpc,
        keyType: 'slhDsa128s',
      }),
    )

    const encoded = z.encode(z_TransactionRequest.TransactionRequest, decoded)
    expect(encoded.keyType).toBe('slhDsa128s')
    expect(encoded).toEqual(core_TransactionRequest.toRpc(decoded))
    expect(
      z.safeDecode(z_TransactionRequest.TransactionRequest, {
        ...rpc,
        keyType: 'slhDsa128',
      } as never).success,
    ).toBe(false)
  })

  test('mlDsa65 key type round trips', () => {
    const decoded = z.decode(z_TransactionRequest.TransactionRequest, {
      ...rpc,
      keyType: 'mlDsa65',
    })
    expect(decoded.keyType).toMatchInlineSnapshot(`"mlDsa65"`)
    expect(
      z.encode(z_TransactionRequest.TransactionRequest, decoded).keyType,
    ).toMatchInlineSnapshot(`"mlDsa65"`)
  })

  test('feeToken is withheld until the fee payer signs (TIP-76)', () => {
    const decoded = z.decode(z_TransactionRequest.TransactionRequest, rpc)
    const pending = z.encode(z_TransactionRequest.TransactionRequest, {
      ...decoded,
      feePayer: true,
    })
    expect(pending.feeToken).toBeUndefined()
    expect(pending.feePayer).toBe(true)
  })

  test('rejects an invalid request', () => {
    expect(
      z.safeDecode(z_TransactionRequest.TransactionRequest, {
        chainId: 1,
      } as never).success,
    ).toBe(false)
  })
})

describe('TransactionRequestToRpc', () => {
  test('accepts numberish encode inputs', () => {
    const decoded = z.decode(z_TransactionRequest.TransactionRequest, rpc)
    const strict = z.encode(z_TransactionRequest.TransactionRequest, decoded)

    // numberish: bigint quantities as `number`/hex, calls value as `number`
    expect(
      z.encode(z_TransactionRequest.TransactionRequestToRpc, {
        ...decoded,
        maxFeePerGas: 2,
        calls: [
          {
            data: '0xdeadbeef',
            to: '0xcafebabecafebabecafebabecafebabecafebabe',
            value: 700000000000000000n,
          },
        ],
      }),
    ).toEqual(strict)

    expect(
      z.encode(z_TransactionRequest.TransactionRequestToRpc, {
        ...decoded,
        maxFeePerGas: '0x2',
      }),
    ).toEqual(strict)
  })
})
