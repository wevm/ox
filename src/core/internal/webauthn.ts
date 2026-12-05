import { p256 } from '@noble/curves/p256'
import * as Registration from '../../webauthn/Registration.js'
import * as Cbor from '../Cbor.js'
import * as CoseKey from '../CoseKey.js'
import type * as Errors from '../Errors.js'
import * as Hex from '../Hex.js'
import * as PublicKey from '../PublicKey.js'

/**
 * Parses an ASN.1 signature into a r and s value.
 *
 * @internal
 */
export function parseAsn1Signature(bytes: Uint8Array) {
  const sig = p256.Signature.fromDER(bytes).normalizeS()
  return { r: sig.r, s: sig.s }
}

/**
 * Parses the credential's P-256 public key. Reads `getPublicKey()` first, and
 * falls back to the COSE key in the attestation object's authenticator data,
 * which every authenticator returns, when `getPublicKey()` is unavailable,
 * returns `null` or a key the platform cannot import, or denies access (the
 * 1Password Firefox add-on).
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

    // Converting `publicKeyBuffer` throws when credential is created by 1Password Firefox Add-on
    const publicKeyBytes = new Uint8Array(publicKeyBuffer)
    const cryptoKey = await crypto.subtle.importKey(
      'spki',
      new Uint8Array(publicKeyBytes),
      {
        name: 'ECDSA',
        namedCurve: 'P-256',
        hash: 'SHA-256',
      },
      true,
      ['verify'],
    )
    const publicKey = new Uint8Array(
      await crypto.subtle.exportKey('raw', cryptoKey),
    )
    return PublicKey.from(publicKey)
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
  return CoseKey.toPublicKey(
    Hex.fromBytes(authData.subarray(55 + credentialIdLength)),
  )
}

export declare namespace parseCredentialPublicKey {
  type ErrorType =
    | Registration.CreateFailedError
    | Cbor.decode.ErrorType
    | CoseKey.toPublicKey.ErrorType
    | Errors.GlobalErrorType
}
