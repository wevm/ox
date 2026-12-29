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

test('preserves post-quantum envelope and RPC types', () => {
  const slh128 = SignatureEnvelope.from({
    publicKey: '0x01',
    signature: '0x02',
    type: 'slhDsa128',
  })

  expectTypeOf(slh128).toMatchTypeOf<SignatureEnvelope.SlhDsa128>()
  expectTypeOf(
    SignatureEnvelope.toRpc(slh128),
  ).toEqualTypeOf<SignatureEnvelope.SlhDsa128Rpc>()
  expectTypeOf<
    SignatureEnvelope.GetType<typeof slh128>
  >().toEqualTypeOf<'slhDsa128'>()

  const ml65 = SignatureEnvelope.from({
    publicKey: '0x01',
    signature: '0x02',
    type: 'mlDsa65',
  })

  expectTypeOf(ml65).toMatchTypeOf<SignatureEnvelope.MlDsa65>()
  expectTypeOf(
    SignatureEnvelope.toRpc(ml65),
  ).toEqualTypeOf<SignatureEnvelope.MlDsa65Rpc>()
  expectTypeOf<
    SignatureEnvelope.GetType<typeof ml65>
  >().toEqualTypeOf<'mlDsa65'>()
  // Without a type, the shape is either post-quantum envelope; sizes decide at runtime.
  expectTypeOf<
    SignatureEnvelope.GetType<{ publicKey: '0x01'; signature: '0x02' }>
  >().toEqualTypeOf<'mlDsa65' | 'slhDsa128'>()
})

test('normalization preserves the envelope kind', () => {
  expectTypeOf(
    SignatureEnvelope.toLowS(envelope),
  ).toMatchTypeOf<SignatureEnvelope.Configurable>()
  expectTypeOf(
    SignatureEnvelope.toLowS(primitive),
  ).toMatchTypeOf<SignatureEnvelope.Secp256k1>()
})
