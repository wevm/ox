import { expectTypeOf, test } from 'vp/test'
import type * as Hex from '../core/Hex.js'
import * as SignatureEnvelope from './SignatureEnvelope.js'

const primitive = SignatureEnvelope.from({ r: '0x01', s: '0x02', yParity: 0 })
const envelope = SignatureEnvelope.from({
  account: '0x2222222222222222222222222222222222222222',
  config: {
    threshold: 1,
    version: 0n,
    owners: [
      { owner: '0x1111111111111111111111111111111111111111', weight: 1 },
    ],
  },
  signatures: [primitive],
})

test('preserves primitive and configurable RPC types', () => {
  expectTypeOf(
    SignatureEnvelope.toRpc(primitive),
  ).toEqualTypeOf<SignatureEnvelope.Secp256k1Rpc>()
  expectTypeOf(SignatureEnvelope.toRpc(envelope)).toEqualTypeOf<Hex.Hex>()
  expectTypeOf<
    SignatureEnvelope.GetType<typeof envelope>
  >().toEqualTypeOf<'configurable'>()
  expectTypeOf(envelope).toMatchTypeOf<SignatureEnvelope.Configurable>()
})

test('requires config and primitive approvals', () => {
  // @ts-expect-error Every configurable signature carries its current config.
  SignatureEnvelope.from({ account: envelope.account, signatures: [primitive] })
  // @ts-expect-error Configurable owners cannot recursively approve with configurable signatures.
  SignatureEnvelope.from({ ...envelope, signatures: [envelope] })
  // @ts-expect-error Configurable RPC signatures are hex-encoded RLP.
  const rpc: SignatureEnvelope.ConfigurableRpc = {
    account: envelope.account,
    signatures: [],
  }
  expectTypeOf(rpc).toEqualTypeOf<Hex.Hex>()
})

test('preserves SLH-DSA envelope and RPC types', () => {
  const slh128 = SignatureEnvelope.from({
    publicKey: '0x01',
    signature: '0x02',
    type: 'slhDsa128',
  })
  const slh256 = SignatureEnvelope.from({
    publicKey: '0x03',
    signature: '0x04',
    type: 'slhDsa256',
  })

  expectTypeOf(slh128).toMatchTypeOf<SignatureEnvelope.SlhDsa128>()
  expectTypeOf(slh256).toMatchTypeOf<SignatureEnvelope.SlhDsa256>()
  expectTypeOf(
    SignatureEnvelope.toRpc(slh128),
  ).toEqualTypeOf<SignatureEnvelope.SlhDsa128Rpc>()
  expectTypeOf(
    SignatureEnvelope.toRpc(slh256),
  ).toEqualTypeOf<SignatureEnvelope.SlhDsa256Rpc>()
  expectTypeOf<
    SignatureEnvelope.GetType<typeof slh128>
  >().toEqualTypeOf<'slhDsa128'>()
  expectTypeOf<
    SignatureEnvelope.GetType<typeof slh256>
  >().toEqualTypeOf<'slhDsa256'>()
})
