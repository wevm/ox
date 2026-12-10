// Node-API binding of `wasm/src/leansphincs.c`.
//
// `build.ts` compiles the C once per vector width (`variant.c`), and this file
// picks the widest one the CPU runs: 8 Keccak lanes with AVX-512, 4 with
// AVX2, else 2 (SSE2 on x86-64, NEON on arm64, where the SHA3 extension's
// EOR3, RAX1, XAR and BCAX instructions are used when present).
#include <node_api.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#if defined(__aarch64__) && defined(__linux__)
#include <sys/auxv.h>
#endif
#if defined(__aarch64__) && defined(__APPLE__)
#include <sys/sysctl.h>
#endif

typedef int (*keygen_fn)(const uint8_t *, uint32_t, uint8_t *);
typedef int (*sign_fn)(const uint8_t *, uint32_t, const uint8_t *, uint8_t *);
typedef int (*verify_fn)(const uint8_t *, const uint8_t *, const uint8_t *);
typedef uint32_t (*size_fn)(uint32_t);

#define DECLARE(prefix)                                                       \
    int prefix##_keygen(const uint8_t *, uint32_t, uint8_t *);                \
    int prefix##_sign(const uint8_t *, uint32_t, const uint8_t *, uint8_t *); \
    int prefix##_verify(const uint8_t *, const uint8_t *, const uint8_t *);   \
    uint32_t prefix##_signing_key_size(uint32_t);

DECLARE(ls_base)
#if defined(__x86_64__)
DECLARE(ls_avx2)
DECLARE(ls_avx512)
#endif
#if defined(__aarch64__)
DECLARE(ls_sha3)
#endif

typedef struct {
    const char *name;
    keygen_fn keygen;
    sign_fn sign;
    verify_fn verify;
    size_fn size;
} variant;

#define VARIANT(name, prefix)                                                 \
    {name, prefix##_keygen, prefix##_sign, prefix##_verify,                   \
     prefix##_signing_key_size}

// The widest variant this CPU runs. Each environment that loads the binding
// passes it to its own functions as callback data, so no load writes state
// that another environment's calls read.
static const variant *pick(void) {
#if defined(__x86_64__)
    static const variant avx512 = VARIANT("avx512", ls_avx512);
    static const variant avx2 = VARIANT("avx2", ls_avx2);
    static const variant sse2 = VARIANT("sse2", ls_base);
    __builtin_cpu_init();
    if (__builtin_cpu_supports("avx512f") && __builtin_cpu_supports("avx512vl"))
        return &avx512;
    if (__builtin_cpu_supports("avx2")) return &avx2;
    return &sse2;
#elif defined(__aarch64__)
    static const variant sha3 = VARIANT("neon-sha3", ls_sha3);
    static const variant neon = VARIANT("neon", ls_base);
#if defined(__linux__)
    if (getauxval(AT_HWCAP) & HWCAP_SHA3) return &sha3;
#elif defined(__APPLE__)
    int supported = 0;
    size_t len = sizeof supported;
    if (sysctlbyname("hw.optional.armv8_2_sha3", &supported, &len, NULL, 0) ==
            0 &&
        supported)
        return &sha3;
#endif
    return &neon;
#else
    static const variant scalar = VARIANT("scalar", ls_base);
    return &scalar;
#endif
}

static int bytes(napi_env env, napi_value value, uint8_t **data, size_t *len) {
    bool is;
    if (napi_is_typedarray(env, value, &is) != napi_ok || !is) return 0;
    napi_typedarray_type type;
    napi_value buffer;
    size_t offset;
    if (napi_get_typedarray_info(env, value, &type, len, (void **)data, &buffer,
                                 &offset) != napi_ok)
        return 0;
    return type == napi_uint8_array;
}

static napi_value fail(napi_env env, const char *message) {
    napi_throw_range_error(env, NULL, message);
    return NULL;
}

static napi_value output(napi_env env, size_t len, uint8_t **data) {
    napi_value buffer, array;
    if (napi_create_arraybuffer(env, len, (void **)data, &buffer) != napi_ok ||
        napi_create_typedarray(env, napi_uint8_array, len, buffer, 0, &array) !=
            napi_ok)
        return NULL;
    return array;
}

// keygen(seed: Uint8Array, b: number): Uint8Array
static napi_value keygen(napi_env env, napi_callback_info info) {
    size_t argc = 2;
    napi_value argv[2];
    const variant *impl;
    napi_get_cb_info(env, info, &argc, argv, NULL, (void **)&impl);
    uint8_t *seed;
    size_t len;
    double height;
    if (argc < 2 || !bytes(env, argv[0], &seed, &len) || len != 32)
        return fail(env, "leanSPHINCS private key must be 32 bytes");
    // An integer from 0 to 18: `napi_get_value_uint32` would truncate 10.5
    // and wrap 2^32 + 10 to 10.
    if (napi_get_value_double(env, argv[1], &height) != napi_ok ||
        !(height >= 0 && height <= 18) || height != (uint32_t)height)
        return fail(env, "leanSPHINCS b must be from 0 to 18");
    uint32_t b = (uint32_t)height;
    uint8_t *out;
    napi_value result = output(env, impl->size(b), &out);
    if (result) impl->keygen(seed, b, out);
    return result;
}

// sign(payload: Uint8Array, signingKey: Uint8Array): Uint8Array | null
static napi_value sign(napi_env env, napi_callback_info info) {
    size_t argc = 2;
    napi_value argv[2];
    const variant *impl;
    napi_get_cb_info(env, info, &argc, argv, NULL, (void **)&impl);
    uint8_t *m, *sk;
    size_t m_len, sk_len;
    if (argc < 2 || !bytes(env, argv[0], &m, &m_len) || m_len != 36)
        return fail(env, "leanSPHINCS payload must be 36 bytes");
    if (!bytes(env, argv[1], &sk, &sk_len) || sk_len < 101 || sk[100] > 18 ||
        sk_len != impl->size(sk[100]))
        return fail(env, "leanSPHINCS signing key is malformed");
    uint8_t *out;
    napi_value result = output(env, 5646, &out);
    if (!result) return NULL;
    // The C checks the key again on the bytes it reads, which another thread
    // can change after the check above when they live in shared memory.
    int status = impl->sign(sk, (uint32_t)sk_len, m, out);
    if (status < 0) return fail(env, "leanSPHINCS signing key is malformed");
    if (status == 0) napi_get_null(env, &result);
    return result;
}

// verify(signature: Uint8Array, payload: Uint8Array, publicKey: Uint8Array): boolean
static napi_value verify(napi_env env, napi_callback_info info) {
    size_t argc = 3;
    napi_value argv[3];
    const variant *impl;
    napi_get_cb_info(env, info, &argc, argv, NULL, (void **)&impl);
    uint8_t *sig, *m, *pk;
    size_t sig_len, m_len, pk_len;
    int ok = argc == 3 && bytes(env, argv[0], &sig, &sig_len) &&
             bytes(env, argv[1], &m, &m_len) &&
             bytes(env, argv[2], &pk, &pk_len) && sig_len == 5646 &&
             m_len == 36 && pk_len == 36 && impl->verify(pk, m, sig);
    napi_value result;
    napi_get_boolean(env, ok, &result);
    return result;
}

NAPI_MODULE_INIT() {
    void *impl = (void *)pick();
    napi_value fn, name;
    napi_create_function(env, "keygen", NAPI_AUTO_LENGTH, keygen, impl, &fn);
    napi_set_named_property(env, exports, "keygen", fn);
    napi_create_function(env, "sign", NAPI_AUTO_LENGTH, sign, impl, &fn);
    napi_set_named_property(env, exports, "sign", fn);
    napi_create_function(env, "verify", NAPI_AUTO_LENGTH, verify, impl, &fn);
    napi_set_named_property(env, exports, "verify", fn);
    napi_create_string_utf8(env, ((const variant *)impl)->name,
                            NAPI_AUTO_LENGTH, &name);
    napi_set_named_property(env, exports, "variant", name);
    return exports;
}
