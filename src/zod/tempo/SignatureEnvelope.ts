/* eslint-disable jsdoc-js/require-jsdoc, jsdoc-js/require-description, jsdoc-js/require-example */
import * as core_SignatureEnvelope from '../../tempo/SignatureEnvelope.js'
import * as core_Hex from '../../core/Hex.js'
import * as core_AccountConfig from '../../tempo/AccountConfig.js'
import * as core_WebauthnData from '../../tempo/internal/webauthnData.js'
import * as z_Address from '../Address.js'
import * as z_Hex from '../Hex.js'
import * as z_AccountConfig from './AccountConfig.js'
import * as z from 'zod/mini'

/** Signature envelope key type schema. */
export const Type = z.union([
  /* @__PURE__ */ z.literal('secp256k1'),
  /* @__PURE__ */ z.literal('p256'),
  /* @__PURE__ */ z.literal('webAuthn'),
  /* @__PURE__ */ z.literal('slhDsa128'),
  /* @__PURE__ */ z.literal('slhDsa256'),
])

/** Keychain signature version schema. */
export const KeychainVersion = z.union([
  /* @__PURE__ */ z.literal('v1'),
  /* @__PURE__ */ z.literal('v2'),
])

/** Uncompressed public key schema. */
export const PublicKey = z.object({
  prefix: /* @__PURE__ */ z
    .number()
    .check(
      /* @__PURE__ */ z.refine(
        (value) => value === 4,
        'expected uncompressed prefix',
      ),
    ),
  x: z_Hex.Hex32,
  y: z_Hex.Hex32,
})

const RecoveredSignature = z.object({
  r: z_Hex.Hex32,
  s: z_Hex.Hex32,
  yParity: /* @__PURE__ */ z
    .number()
    .check(
      /* @__PURE__ */ z.refine(
        (value) => value === 0 || value === 1,
        'expected yParity',
      ),
    ),
})

const Signature = z.object({
  r: z_Hex.Hex32,
  s: z_Hex.Hex32,
})

/** RPC secp256k1 signature envelope schema. */
export const Secp256k1Rpc = /* @__PURE__ */ z
  .object({
    r: z_Hex.Hex,
    s: z_Hex.Hex,
    type: /* @__PURE__ */ z.literal('secp256k1'),
    v: /* @__PURE__ */ z.optional(z_Hex.Hex),
    yParity: /* @__PURE__ */ z.optional(z_Hex.Hex),
  })
  .check(
    z.refine((value) => {
      try {
        toYParity(value.v, value.yParity)
        return true
      } catch {
        return false
      }
    }, 'expected yParity or supported v'),
  )

/** RPC P256 signature envelope schema. */
export const P256Rpc = z.object({
  preHash: /* @__PURE__ */ z.boolean(),
  pubKeyX: z_Hex.Hex,
  pubKeyY: z_Hex.Hex,
  r: z_Hex.Hex,
  s: z_Hex.Hex,
  type: /* @__PURE__ */ z.literal('p256'),
})

/** RPC WebAuthn signature envelope schema. */
export const WebAuthnRpc = z.object({
  pubKeyX: z_Hex.Hex,
  pubKeyY: z_Hex.Hex,
  r: z_Hex.Hex,
  s: z_Hex.Hex,
  type: /* @__PURE__ */ z.literal('webAuthn'),
  // 2048-byte WebAuthn signature limit minus the 128-byte signature and public key.
  webauthnData: /* @__PURE__ */ z_Hex.Hex.check(
    /* @__PURE__ */ z.refine(
      (value) => core_Hex.size(value) <= 1920,
      'expected at most 1920 bytes',
    ),
  ),
})

const SlhDsa128Signature = /* @__PURE__ */ z_Hex.Hex.check(
  /* @__PURE__ */ z.refine(
    (value) => core_Hex.size(value) === 7856,
    'expected 7856 bytes',
  ),
)

const SlhDsa256PublicKey = /* @__PURE__ */ z_Hex.Hex.check(
  /* @__PURE__ */ z.refine(
    (value) => core_Hex.size(value) === 64,
    'expected 64 bytes',
  ),
)

const SlhDsa256Signature = /* @__PURE__ */ z_Hex.Hex.check(
  /* @__PURE__ */ z.refine(
    (value) => core_Hex.size(value) === 29792,
    'expected 29792 bytes',
  ),
)

/** RPC SLH-DSA-128s signature envelope schema. The node tags it `slhDsa128s`. */
export const SlhDsa128Rpc = z.object({
  publicKey: z_Hex.Hex32,
  signature: SlhDsa128Signature,
  type: /* @__PURE__ */ z.literal('slhDsa128s'),
})

/** RPC SLH-DSA-256s signature envelope schema. */
export const SlhDsa256Rpc = z.object({
  publicKey: SlhDsa256PublicKey,
  signature: SlhDsa256Signature,
  type: /* @__PURE__ */ z.literal('slhDsa256'),
})

/** RPC primitive signature envelope schema. */
export const PrimitiveRpc = z.union([
  Secp256k1Rpc,
  P256Rpc,
  WebAuthnRpc,
  SlhDsa128Rpc,
  SlhDsa256Rpc,
])

/** RPC keychain signature envelope schema. */
export const KeychainRpc = /* @__PURE__ */ z
  .object({
    keyId: /* @__PURE__ */ z.optional(z_Address.Address),
    // `signature` is recursive; type the getter concretely to break the cycle.
    signature: /* @__PURE__ */ z.lazy(
      (): z.ZodMiniType<core_SignatureEnvelope.SignatureEnvelopeRpc> =>
        Rpc as never,
    ),
    type: /* @__PURE__ */ z.literal('keychain'),
    userAddress: z_Address.Address,
    version: /* @__PURE__ */ z.optional(KeychainVersion),
  })
  .check(
    z.refine((value) => {
      try {
        core_SignatureEnvelope.fromRpc(value)
        return true
      } catch {
        return false
      }
    }, 'configurable access keys require keychain V2'),
  )

/** RPC configurable account signature envelope schema. */
export const ConfigurableRpc = /* @__PURE__ */ z_Hex.Hex.check(
  z.refine((value) => {
    try {
      core_SignatureEnvelope.fromRpc(value)
      return true
    } catch {
      return false
    }
  }, 'expected valid configurable account signature'),
)

/** RPC signature envelope schema. */
export const Rpc = z.union([
  Secp256k1Rpc,
  P256Rpc,
  WebAuthnRpc,
  SlhDsa128Rpc,
  SlhDsa256Rpc,
  KeychainRpc,
  ConfigurableRpc,
])

/** secp256k1 signature envelope schema. */
export const Secp256k1 = z.object({
  signature: RecoveredSignature,
  type: /* @__PURE__ */ z.literal('secp256k1'),
})

/** P256 signature envelope schema. */
export const P256 = z.object({
  prehash: /* @__PURE__ */ z.boolean(),
  publicKey: PublicKey,
  signature: Signature,
  type: /* @__PURE__ */ z.literal('p256'),
})

/** WebAuthn signature envelope schema. */
export const WebAuthn = z.object({
  metadata: /* @__PURE__ */ z.object({
    authenticatorData: z_Hex.Hex,
    clientDataJSON: /* @__PURE__ */ z.string(),
  }),
  publicKey: PublicKey,
  signature: Signature,
  type: /* @__PURE__ */ z.literal('webAuthn'),
})

/** SLH-DSA-128s signature envelope schema. */
export const SlhDsa128 = z.object({
  publicKey: z_Hex.Hex32,
  signature: SlhDsa128Signature,
  type: /* @__PURE__ */ z.literal('slhDsa128'),
})

/** SLH-DSA-256s signature envelope schema. */
export const SlhDsa256 = z.object({
  publicKey: SlhDsa256PublicKey,
  signature: SlhDsa256Signature,
  type: /* @__PURE__ */ z.literal('slhDsa256'),
})

/** Primitive signature envelope schema. */
export const Primitive = z.union([
  Secp256k1,
  P256,
  WebAuthn,
  SlhDsa128,
  SlhDsa256,
])

/** Keychain signature envelope schema. */
export const Keychain = /* @__PURE__ */ z
  .object({
    // `inner` is recursive; type the getter concretely to break the cycle.
    inner: /* @__PURE__ */ z.lazy(
      (): z.ZodMiniType<core_SignatureEnvelope.SignatureEnvelope> =>
        Domain as never,
    ),
    keyId: /* @__PURE__ */ z.optional(z_Address.Address),
    type: /* @__PURE__ */ z.literal('keychain'),
    userAddress: z_Address.Address,
    version: /* @__PURE__ */ z.optional(KeychainVersion),
  })
  .check(
    z.refine(
      (value) => core_SignatureEnvelope.validate(value),
      'configurable access keys require keychain V2',
    ),
  )

/** Configurable account signature envelope schema. */
export const Configurable = /* @__PURE__ */ z
  .object({
    account: z_Address.Address,
    config: z_AccountConfig.Config,
    signatures: /* @__PURE__ */ z.readonly(
      /* @__PURE__ */ z
        .array(Primitive)
        .check(
          /* @__PURE__ */ z.minLength(1),
          /* @__PURE__ */ z.maxLength(core_AccountConfig.maxSignatures),
        ),
    ),
    type: /* @__PURE__ */ z.literal('configurable'),
  })
  // Keep invalid recursive approvals inside Zod's issue path.
  .check(
    z.refine(
      (value) => core_SignatureEnvelope.validate(value),
      'expected valid configurable account signature',
    ),
  )

/** Decoded signature envelope schema. */
export const Domain = z.union([
  Secp256k1,
  P256,
  WebAuthn,
  SlhDsa128,
  SlhDsa256,
  Keychain,
  Configurable,
])

/** Codec decoding an RPC signature envelope into a signature envelope. */
export const SignatureEnvelope = z.codec(Rpc, Domain, {
  decode: (value) => fromRpc(value as never) as never,
  encode: (value) => toRpc(value as never) as never,
})

/** Hex-encoded serialized signature envelope schema. */
export const Serialized = z_Hex.Hex

/** Recursively decodes an RPC signature envelope into a signature envelope. */
function fromRpc(
  value: core_SignatureEnvelope.SignatureEnvelopeRpc,
): core_SignatureEnvelope.SignatureEnvelope {
  if (typeof value === 'string') return core_SignatureEnvelope.fromRpc(value)
  if (value.type === 'secp256k1') {
    const secp256k1 = value as core_SignatureEnvelope.Secp256k1Rpc
    return {
      signature: {
        r: core_Hex.padLeft(secp256k1.r, 32),
        s: core_Hex.padLeft(secp256k1.s, 32),
        yParity: toYParity(secp256k1.v, secp256k1.yParity),
      },
      type: 'secp256k1',
    }
  }

  if (value.type === 'p256') {
    const p256 = value as core_SignatureEnvelope.P256Rpc
    return {
      prehash: p256.preHash,
      publicKey: {
        prefix: 4,
        x: core_Hex.padLeft(p256.pubKeyX, 32),
        y: core_Hex.padLeft(p256.pubKeyY, 32),
      },
      signature: {
        r: core_Hex.padLeft(p256.r, 32),
        s: core_Hex.padLeft(p256.s, 32),
      },
      type: 'p256',
    }
  }

  if (value.type === 'webAuthn') {
    const webAuthn = value as core_SignatureEnvelope.WebAuthnRpc
    return {
      metadata: parseWebauthnData(webAuthn.webauthnData),
      publicKey: {
        prefix: 4,
        x: core_Hex.padLeft(webAuthn.pubKeyX, 32),
        y: core_Hex.padLeft(webAuthn.pubKeyY, 32),
      },
      signature: {
        r: core_Hex.padLeft(webAuthn.r, 32),
        s: core_Hex.padLeft(webAuthn.s, 32),
      },
      type: 'webAuthn',
    }
  }

  if (value.type === 'slhDsa128s' || value.type === 'slhDsa256')
    return core_SignatureEnvelope.fromRpc(value)

  const keychain = value as core_SignatureEnvelope.KeychainRpc
  return {
    inner: fromRpc(keychain.signature),
    type: 'keychain',
    userAddress: keychain.userAddress,
    ...(keychain.keyId ? { keyId: keychain.keyId } : {}),
    ...(keychain.version ? { version: keychain.version } : {}),
  }
}

/** Recursively encodes a signature envelope into an RPC signature envelope. */
function toRpc(
  value: core_SignatureEnvelope.SignatureEnvelope,
): core_SignatureEnvelope.SignatureEnvelopeRpc {
  if (value.type === 'secp256k1') {
    const secp256k1 = value as core_SignatureEnvelope.Secp256k1
    return {
      r: secp256k1.signature.r,
      s: secp256k1.signature.s,
      type: 'secp256k1',
      yParity: secp256k1.signature.yParity === 0 ? '0x0' : '0x1',
    }
  }

  if (value.type === 'p256') {
    const p256 = value as core_SignatureEnvelope.P256
    return {
      preHash: p256.prehash,
      pubKeyX: p256.publicKey.x,
      pubKeyY: p256.publicKey.y as core_Hex.Hex,
      r: p256.signature.r,
      s: p256.signature.s,
      type: 'p256',
    }
  }

  if (value.type === 'webAuthn') {
    const webAuthn = value as core_SignatureEnvelope.WebAuthn
    return {
      pubKeyX: webAuthn.publicKey.x,
      pubKeyY: webAuthn.publicKey.y as core_Hex.Hex,
      r: webAuthn.signature.r,
      s: webAuthn.signature.s,
      type: 'webAuthn',
      webauthnData: core_Hex.concat(
        webAuthn.metadata.authenticatorData,
        core_Hex.fromString(webAuthn.metadata.clientDataJSON),
      ),
    }
  }

  if (value.type === 'slhDsa128' || value.type === 'slhDsa256')
    return core_SignatureEnvelope.toRpc(value)

  if (value.type === 'configurable')
    return core_SignatureEnvelope.toRpc(
      value as core_SignatureEnvelope.Configurable,
    )

  const keychain = value as core_SignatureEnvelope.Keychain
  return {
    signature: toRpc(keychain.inner),
    type: 'keychain',
    userAddress: keychain.userAddress,
    ...(keychain.keyId ? { keyId: keychain.keyId } : {}),
    ...(keychain.version ? { version: keychain.version } : {}),
  }
}

/** Computes a `yParity` value from RPC `v`/`yParity` fields. */
function toYParity(
  v: core_Hex.Hex | undefined,
  yParity: core_Hex.Hex | undefined,
) {
  if (yParity) return Number(yParity) as 0 | 1
  const v_ = v && v !== '0x' ? BigInt(v) : undefined
  if (v_ === 0n || v_ === 27n) return 0
  if (v_ === 1n || v_ === 28n) return 1
  if (typeof v_ === 'bigint' && v_ >= 35n) return v_ % 2n === 0n ? 1 : 0
  throw new Error('Unable to derive yParity: expected yParity or supported v')
}

/** Parses concatenated WebAuthn metadata into its component parts. */
function parseWebauthnData(webauthnData: core_Hex.Hex) {
  const metadata = core_WebauthnData.split(webauthnData)
  if (!metadata)
    throw new Error(
      'Unable to parse WebAuthn metadata: could not extract valid authenticatorData and clientDataJSON',
    )
  return metadata
}
