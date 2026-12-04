import { p256 } from '@noble/curves/nist.js'
import * as Registration from '../../webauthn/Registration.js'
import * as Cbor from '../Cbor.js'
import * as CoseKey from '../CoseKey.js'
import type * as Errors from '../Errors.js'
import * as Hex from '../Hex.js'
import * as PublicKey from '../PublicKey.js'

/**
 * Parses an ASN.1 signature into a r and s value (32-byte padded hex).
 *
 * @internal
 */
export function parseAsn1Signature(bytes: Uint8Array) {
  const sig = p256.Signature.fromBytes(bytes, 'der')
  const n = p256.Point.CURVE().n
  const s = sig.hasHighS() ? n - sig.s : sig.s
  return {
    r: Hex.fromNumber(sig.r, { size: 32 }),
    s: Hex.fromNumber(s, { size: 32 }),
  }
}

/**
 * SPKI prefix for an uncompressed P-256 public key (91-byte total SPKI):
 * `SEQUENCE { SEQUENCE { OID ecPublicKey, OID secp256r1 }, BIT STRING }`.
 * The 26-byte prefix is followed by `0x04 || X(32) || Y(32)`.
 *
 * @internal
 */
const spkiP256Prefix = /*#__PURE__*/ new Uint8Array([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
  0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
])

/**
 * Parses a P-256 uncompressed public key from a SubjectPublicKeyInfo (SPKI)
 * DER blob. WebAuthn `getPublicKey()` returns SPKI bytes per the spec, and for
 * P-256 with `alg=-7` the structure is fixed 91 bytes. The trailing 65 bytes
 * are exactly the SEC1 uncompressed point `0x04 || X(32) || Y(32)`.
 *
 * @internal
 */
function spkiToRawP256(spki: Uint8Array): Uint8Array {
  if (spki.length !== 91) throw new Registration.CreateFailedError()
  for (let i = 0; i < spkiP256Prefix.length; i++)
    if (spki[i] !== spkiP256Prefix[i]!)
      throw new Registration.CreateFailedError()
  if (spki[spkiP256Prefix.length] !== 0x04)
    throw new Registration.CreateFailedError()
  return spki.subarray(spkiP256Prefix.length)
}

/**
 * Parses the credential's P-256 public key. Reads `getPublicKey()` first, and
 * falls back to the COSE key in the attestation object's authenticator data,
 * which every authenticator returns, when `getPublicKey()` is unavailable,
 * returns `null` or an SPKI encoding other than the fixed P-256 layout, or
 * denies access (the 1Password Firefox add-on).
 *
 * @internal
 */
export async function parseCredentialPublicKey(
  response: AuthenticatorAttestationResponse,
  /** Pre-cloned attestationObject to use in the fallback path, avoiding
   *  cross-origin access on the proxy response object. */
  attestationObject?: ArrayBuffer | ArrayBufferLike,
): Promise<PublicKey.PublicKey> {
  try {
    const publicKeyBuffer = response.getPublicKey()
    if (!publicKeyBuffer) throw new Registration.CreateFailedError()
    return PublicKey.from(spkiToRawP256(new Uint8Array(publicKeyBuffer)))
  } catch (error) {
    const data = attestationObject ?? response.attestationObject
    if (!data) throw error
    return fromAttestationObject(new Uint8Array(data))
  }
}

/**
 * Reads the P-256 public key from the COSE key in an attestation object's
 * authenticator data: `rpIdHash (32) · flags (1) · signCount (4) · AAGUID (16)
 * · credentialIdLength (2) · credentialId · COSE key`, which extension data may
 * follow.
 *
 * @internal
 */
function fromAttestationObject(attestationObject: Uint8Array) {
  const { authData } = Cbor.decode<{ authData?: unknown }>(attestationObject)
  if (!(authData instanceof Uint8Array) || authData.length < 55)
    throw new Registration.CreateFailedError()
  // Attested credential data (AT) flag.
  if (!(authData[32]! & 0x40)) throw new Registration.CreateFailedError()
  const credentialIdLength = (authData[53]! << 8) | authData[54]!
  return CoseKey.toPublicKey(authData.subarray(55 + credentialIdLength))
}

export declare namespace parseCredentialPublicKey {
  type ErrorType =
    | Registration.CreateFailedError
    | Cbor.decode.ErrorType
    | CoseKey.toPublicKey.ErrorType
    | Errors.GlobalErrorType
}
