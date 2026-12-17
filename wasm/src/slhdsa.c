#include "ox_rt.h"
#include "sha2_api.h"
#include "sha3_api.h"
#include "slh_dsa.h"

// SLH-DSA (FIPS 205) over slhdsa-c, for the SHA2-128s, SHAKE-128s, SHA2-256s,
// and SHAKE-256s parameter sets. Every export takes the parameter set as its
// first argument, so one artifact serves every slot. Randomness for hedged
// signing is supplied by the caller (a null `random` selects the deterministic
// variant), so the artifact needs no entropy import.
//
// Pure SLH-DSA (Algorithm 22 and 24) passes the context through to slhdsa-c.
// HashSLH-DSA (Algorithm 23 and 25) is formatted here rather than through
// upstream's `slh_prehash.c`, which selects the hash by name and so needs
// `strcmp` and `stdio.h`:
//
//   M' = 0x01 || |ctx| || ctx || OID(PH) || PH(M)
//
// and M' is then signed or verified with the `_internal` functions.

#define SET_SHA2_128S 0
#define SET_SHAKE_256S 1
#define SET_SHAKE_128S 2
#define SET_SHA2_256S 3

#define PREHASH_NONE 0
#define PREHASH_SHA256 1
#define PREHASH_SHA512 2
#define PREHASH_SHAKE128 3
#define PREHASH_SHAKE256 4

// 2 bytes of header, at most 255 of context, an 11-byte OID, and at most 64
// bytes of digest.
#define PREHASH_MAX (2 + 255 + 11 + 64)

static const slh_param_t *param(uint32_t set) {
    if (set == SET_SHA2_128S) return &slh_dsa_sha2_128s;
    if (set == SET_SHAKE_256S) return &slh_dsa_shake_256s;
    if (set == SET_SHAKE_128S) return &slh_dsa_shake_128s;
    if (set == SET_SHA2_256S) return &slh_dsa_sha2_256s;
    return 0;
}

// Formats M' for HashSLH-DSA into `out` and returns its size, or 0 when the
// prehash is unknown or the context too long.
static uint32_t format_prehash(uint8_t *out, const uint8_t *message,
                               uint32_t message_size, const uint8_t *context,
                               uint32_t context_size, uint32_t prehash) {
    // DER-encoded NIST hash algorithm OIDs: 2.16.840.1.101.3.4.2.{1,3,11,12}.
    static const uint8_t oid[11] = {0x06, 0x09, 0x60, 0x86, 0x48, 0x01,
                                    0x65, 0x03, 0x04, 0x02, 0x00};
    uint32_t size;

    if (context_size > 255) return 0;
    out[0] = 1;
    out[1] = (uint8_t)context_size;
    for (uint32_t i = 0; i < context_size; i++) out[2 + i] = context[i];
    size = 2 + context_size;
    for (uint32_t i = 0; i < 10; i++) out[size + i] = oid[i];

    switch (prehash) {
    case PREHASH_SHA256:
        out[size + 10] = 0x01;
        sha2_256(out + size + 11, message, message_size);
        return size + 11 + 32;
    case PREHASH_SHA512:
        out[size + 10] = 0x03;
        sha2_512(out + size + 11, message, message_size);
        return size + 11 + 64;
    case PREHASH_SHAKE128:
        out[size + 10] = 0x0B;
        shake128(out + size + 11, 32, message, message_size);
        return size + 11 + 32;
    case PREHASH_SHAKE256:
        out[size + 10] = 0x0C;
        shake256(out + size + 11, 64, message, message_size);
        return size + 11 + 64;
    default:
        return 0;
    }
}

// Algorithm 18 (slh_keygen_internal) from a 3n-byte seed laid out as
// SK.seed || SK.prf || PK.seed. Writes the 4n-byte secret key and the
// 2n-byte public key.
__attribute__((export_name("slhdsa_keygen")))
int ox_slhdsa_keygen(uint32_t set, const uint8_t *seed, uint8_t *secret_key,
                     uint8_t *public_key) {
    const slh_param_t *prm = param(set);
    if (!prm) return 0;
    const size_t n = slh_pk_sz(prm) / 2;
    return slh_keygen_internal(secret_key, public_key, seed, seed + n,
                               seed + 2 * n, prm) == 0;
}

__attribute__((export_name("slhdsa_sign")))
int ox_slhdsa_sign(uint32_t set, const uint8_t *secret_key,
                   const uint8_t *message, uint32_t message_size,
                   const uint8_t *context, uint32_t context_size,
                   uint32_t prehash, const uint8_t *random,
                   uint8_t *signature) {
    const slh_param_t *prm = param(set);
    uint8_t formatted[PREHASH_MAX];
    size_t signature_size;

    if (!prm || context_size > 255) return 0;
    if (prehash == PREHASH_NONE) {
        signature_size = slh_sign(signature, message, message_size, context,
                                  context_size, secret_key, random, prm);
    } else {
        uint32_t size = format_prehash(formatted, message, message_size,
                                       context, context_size, prehash);
        if (size == 0) return 0;
        signature_size =
            slh_sign_internal(signature, formatted, size, secret_key, random,
                              prm);
    }
    return signature_size == slh_sig_sz(prm);
}

__attribute__((export_name("slhdsa_verify")))
int ox_slhdsa_verify(uint32_t set, const uint8_t *signature,
                     uint32_t signature_size, const uint8_t *message,
                     uint32_t message_size, const uint8_t *context,
                     uint32_t context_size, uint32_t prehash,
                     const uint8_t *public_key) {
    const slh_param_t *prm = param(set);
    uint8_t formatted[PREHASH_MAX];

    if (!prm || context_size > 255) return 0;
    if (prehash == PREHASH_NONE)
        return slh_verify(message, message_size, signature, signature_size,
                          context, context_size, public_key, prm);
    uint32_t size = format_prehash(formatted, message, message_size, context,
                                   context_size, prehash);
    if (size == 0) return 0;
    return slh_verify_internal(formatted, size, signature, signature_size,
                               public_key, prm);
}
