import { describe, expect, test } from 'vp/test'
import * as core_AuthorizationTempo from '../../../tempo/AuthorizationTempo.js'
import * as core_SignatureEnvelope from '../../../tempo/SignatureEnvelope.js'
import * as z_AuthorizationTempo from '../AuthorizationTempo.js'
import * as z from 'zod/mini'

const signedRpc = {
  address: '0xbe95c3f554e9fc85ec51be69a3d807a0d55bcf2c',
  chainId: '0x1',
  nonce: '0x2a',
  signature: {
    r: '0x635dc2033e60185bb36709c29c75d64ea51dfbd91c32ef4be198e4ceb169fb4d',
    s: '0x50c2667ac4c771072746acfdcf1f1483336dcca8bd2df47cd83175dbe60f0540',
    type: 'secp256k1',
    yParity: '0x0',
  },
} as const

describe('AuthorizationTempo', () => {
  test('decodes a signed authorization', () => {
    expect(z.decode(z_AuthorizationTempo.Signed, signedRpc)).toEqual(
      core_AuthorizationTempo.fromRpc(signedRpc),
    )
  })

  test('decodes an unsigned authorization', () => {
    const unsigned = {
      address: '0xbe95c3f554e9fc85ec51be69a3d807a0d55bcf2c',
      chainId: '0x1',
      nonce: '0x2a',
    } as const
    expect(z.decode(z_AuthorizationTempo.Unsigned, unsigned)).toEqual({
      address: '0xbe95c3f554e9fc85ec51be69a3d807a0d55bcf2c',
      chainId: 1,
      nonce: 42n,
    })
  })

  test('decodes a signed authorization list', () => {
    expect(z.decode(z_AuthorizationTempo.ListSigned, [signedRpc])).toEqual([
      core_AuthorizationTempo.fromRpc(signedRpc),
    ])
  })

  test('UnsignedToRpc accepts numberish encode inputs', () => {
    const decoded = {
      address: '0xbe95c3f554e9fc85ec51be69a3d807a0d55bcf2c',
      chainId: 1,
      nonce: 42n,
    } as const
    const expected = z.encode(z_AuthorizationTempo.Unsigned, decoded)

    expect(
      z.encode(z_AuthorizationTempo.UnsignedToRpc, {
        ...decoded,
        chainId: 1,
        nonce: 42,
      }),
    ).toEqual(expected)
    expect(
      z.encode(z_AuthorizationTempo.UnsignedToRpc, {
        ...decoded,
        chainId: '0x1',
        nonce: '0x2a',
      }),
    ).toEqual(expected)
  })

  test('rejects an invalid authorization', () => {
    expect(
      z.safeDecode(z_AuthorizationTempo.Signed, { chainId: '0x1' } as never)
        .success,
    ).toBe(false)
  })

  test('rejects SLH-DSA signatures in EIP-7702 authorizations', () => {
    const slh128Sig = {
      publicKey: ('0x' + '11'.repeat(32)) as `0x${string}`,
      signature: ('0x' + '22'.repeat(7856)) as `0x${string}`,
      type: 'slhDsa128' as const,
    }
    const slh256Sig = {
      publicKey: ('0x' + '33'.repeat(64)) as `0x${string}`,
      signature: ('0x' + '44'.repeat(29792)) as `0x${string}`,
      type: 'slhDsa256' as const,
    }
    for (const signature of [slh128Sig, slh256Sig]) {
      const rpcAuth = {
        address: signedRpc.address,
        chainId: signedRpc.chainId,
        nonce: signedRpc.nonce,
        signature: core_SignatureEnvelope.toRpc(signature),
      }
      const domainAuth = {
        address: signedRpc.address,
        chainId: 1,
        nonce: 42n,
        signature,
      }
      expect(z.safeDecode(z_AuthorizationTempo.Signed, rpcAuth).success).toBe(
        false,
      )
      expect(
        z.safeEncode(z_AuthorizationTempo.Signed, domainAuth).success,
      ).toBe(false)
      expect(
        z.safeEncode(z_AuthorizationTempo.SignedToRpc, domainAuth).success,
      ).toBe(false)
      expect(z.safeParse(z_AuthorizationTempo.Rpc, rpcAuth).success).toBe(false)
      expect(z.safeParse(z_AuthorizationTempo.Domain, domainAuth).success).toBe(
        false,
      )
    }
  })
})
