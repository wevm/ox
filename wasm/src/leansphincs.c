#include "keccak_f1600.h"
#include "ox_rt.h"

// leanSPHINCS as `formal/Scheme/Spec.lean` of ethereum/lean-sphincs defines
// it: SLH-DSA (FIPS 205) on Keccak-256 and SHAKE256 with N = 20, WOTS+C, FORS
// of 17 trees of height 10, a hypertree of heights 5, 5 and 20, and hypertree
// pruning of the top tree. Each function names the Spec definition it
// computes; `test/vectors/lean-sphincs` holds vectors from the compiled Spec.
//
// Hot loops hash `LANES` independent inputs of one length at once: the leaves
// of a tree, the nodes of a level, or candidate counters. `LANES` is 2 under
// WASM SIMD, and the native build compiles this file again for wider vectors.
//
// Keys cross the boundary as a signing key (see `SK_*` below), which holds the
// seed and the kept part of the top tree. Every stack buffer that holds a
// secret is wiped before an export returns.

#ifndef LANES
#if defined(__wasm_simd128__)
#define LANES 2
#else
#define LANES 1
#endif
#endif

#ifndef LS
#define LS(name) leansphincs_##name
#endif

#define N 20
#define V 40
#define T 375
#define K 17
#define A 10
#define MSG_LEN 40
#define SEED_SIZE 32
#define PRF_SIZE 32
#define TOP_HEIGHT 20
#define RATE 136
// The bytes of P ‖ address, where `th` and `secrets` read their input.
#define HEAD (N + 22)
#define WOTS_SIZE (4 + V * N)
#define FORS_SIZE (K * (A + 1) * N)
#define SIG_SIZE (N + FORS_SIZE + 2 * (WOTS_SIZE + 5 * N) + WOTS_SIZE + TOP_HEIGHT * N)

_Static_assert(SIG_SIZE == 6772, "leanSPHINCS signature size");

// Spec `SecretKey`, serialized: S, P, prf, root, b, the kept levels of the top
// tree (leaves first) and the surrogates.
#define SK_S 0
#define SK_P 32
#define SK_PRF 52
#define SK_ROOT 84
#define SK_B 104
#define SK_KEPT 105

// Address types.
enum {
    CHAIN = 0,
    WOTS_PK = 1,
    TREE = 2,
    FORS_TREE = 3,
    FORS_ROOTS = 4,
    WOTS_PRF = 5,
    FORS_PRF = 6,
    ENCODING = 7,
    SURROGATE = 8,
    KEYS = 9,
};

// `FRAME`: 0x00, len(CONTEXT), CONTEXT.
static const uint8_t frame[20] = {0x00, 0x12, 'l', 'e', 'a', 'n', 'S',
                                   'P',  'H',  'I', 'N', 'C', 'S', ':',
                                   '1',  '6',  '0', '-', 'v', '1'};

static const uint8_t tag[11] = {'l', 'e', 'a', 'n', 'S', 'P',
                                'H', 'I', 'N', 'C', 'S'};

static void copy(uint8_t *out, const uint8_t *in, uint32_t len) {
    for (uint32_t i = 0; i < len; i++) out[i] = in[i];
}

static void wipe(void *ptr, uint32_t len) {
    volatile uint8_t *p = (volatile uint8_t *)ptr;
    for (uint32_t i = 0; i < len; i++) p[i] = 0;
}

static void be32(uint8_t *out, uint32_t x) {
    out[0] = (uint8_t)(x >> 24);
    out[1] = (uint8_t)(x >> 16);
    out[2] = (uint8_t)(x >> 8);
    out[3] = (uint8_t)x;
}

// `adrs`: layer (1 byte), tree (8), type (1), key pair, word2, word3 (4 each).
static void adrs(uint8_t out[22], uint32_t layer, uint64_t tree, uint32_t typ,
                 uint32_t keypair, uint32_t word2, uint32_t word3) {
    out[0] = (uint8_t)layer;
    for (int i = 0; i < 8; i++) out[1 + i] = (uint8_t)(tree >> (56 - 8 * i));
    out[9] = (uint8_t)typ;
    be32(out + 10, keypair);
    be32(out + 14, word2);
    be32(out + 18, word3);
}

// One Keccak sponge (rate 136) over `len` input bytes with domain byte `pad`
// (0x01 for Keccak-256, 0x1f for SHAKE256), squeezed to `outlen` bytes.
static void sponge(const uint8_t *in, uint32_t len, uint8_t pad, uint8_t *out,
                   uint32_t outlen) {
    uint64_t s[25] = {0};
    uint8_t block[RATE];
    for (; len >= RATE; len -= RATE, in += RATE) {
        for (int j = 0; j < RATE / 8; j++) s[j] ^= load64_le(in + 8 * j);
        keccak_f1600(s);
    }
    for (int j = 0; j < RATE; j++) block[j] = 0;
    copy(block, in, len);
    block[len] ^= pad;
    block[RATE - 1] ^= 0x80;
    for (int j = 0; j < RATE / 8; j++) s[j] ^= load64_le(block + 8 * j);
    for (;;) {
        keccak_f1600(s);
        uint32_t take = outlen < RATE ? outlen : RATE;
        for (int j = 0; j < RATE / 8; j++) store64_le(block + 8 * j, s[j]);
        copy(out, block, take);
        out += take;
        outlen -= take;
        if (outlen == 0) break;
    }
    wipe(s, sizeof s);
    wipe(block, sizeof block);
}

// `LANES` Keccak-f[1600] permutations, one per vector element.
typedef uint64_t vec __attribute__((vector_size(8 * LANES)));

// `wipe` for a lane state, one vector store per word.
static void wipe_state(vec s[25]) {
    volatile vec *p = (volatile vec *)s;
    for (int i = 0; i < 25; i++) p[i] = (vec){0};
}

#define ROL(x, r) (((x) << (r)) | ((x) >> (64 - (r))))

// Unrolled theta, rho, pi, chi and iota.
static void keccak_lanes(vec *s) {
    for (int r = 0; r < 24; r++) {
        vec c0 = s[0] ^ s[5] ^ s[10] ^ s[15] ^ s[20];
        vec c1 = s[1] ^ s[6] ^ s[11] ^ s[16] ^ s[21];
        vec c2 = s[2] ^ s[7] ^ s[12] ^ s[17] ^ s[22];
        vec c3 = s[3] ^ s[8] ^ s[13] ^ s[18] ^ s[23];
        vec c4 = s[4] ^ s[9] ^ s[14] ^ s[19] ^ s[24];
        vec d0 = c4 ^ ROL(c1, 1);
        vec d1 = c0 ^ ROL(c2, 1);
        vec d2 = c1 ^ ROL(c3, 1);
        vec d3 = c2 ^ ROL(c4, 1);
        vec d4 = c3 ^ ROL(c0, 1);
        vec b0 = (s[0] ^ d0);
        vec b1 = ROL(s[6] ^ d1, 44);
        vec b2 = ROL(s[12] ^ d2, 43);
        vec b3 = ROL(s[18] ^ d3, 21);
        vec b4 = ROL(s[24] ^ d4, 14);
        vec b5 = ROL(s[3] ^ d3, 28);
        vec b6 = ROL(s[9] ^ d4, 20);
        vec b7 = ROL(s[10] ^ d0, 3);
        vec b8 = ROL(s[16] ^ d1, 45);
        vec b9 = ROL(s[22] ^ d2, 61);
        vec b10 = ROL(s[1] ^ d1, 1);
        vec b11 = ROL(s[7] ^ d2, 6);
        vec b12 = ROL(s[13] ^ d3, 25);
        vec b13 = ROL(s[19] ^ d4, 8);
        vec b14 = ROL(s[20] ^ d0, 18);
        vec b15 = ROL(s[4] ^ d4, 27);
        vec b16 = ROL(s[5] ^ d0, 36);
        vec b17 = ROL(s[11] ^ d1, 10);
        vec b18 = ROL(s[17] ^ d2, 15);
        vec b19 = ROL(s[23] ^ d3, 56);
        vec b20 = ROL(s[2] ^ d2, 62);
        vec b21 = ROL(s[8] ^ d3, 55);
        vec b22 = ROL(s[14] ^ d4, 39);
        vec b23 = ROL(s[15] ^ d0, 41);
        vec b24 = ROL(s[21] ^ d1, 2);
        s[0] = b0 ^ (~b1 & b2);
        s[1] = b1 ^ (~b2 & b3);
        s[2] = b2 ^ (~b3 & b4);
        s[3] = b3 ^ (~b4 & b0);
        s[4] = b4 ^ (~b0 & b1);
        s[5] = b5 ^ (~b6 & b7);
        s[6] = b6 ^ (~b7 & b8);
        s[7] = b7 ^ (~b8 & b9);
        s[8] = b8 ^ (~b9 & b5);
        s[9] = b9 ^ (~b5 & b6);
        s[10] = b10 ^ (~b11 & b12);
        s[11] = b11 ^ (~b12 & b13);
        s[12] = b12 ^ (~b13 & b14);
        s[13] = b13 ^ (~b14 & b10);
        s[14] = b14 ^ (~b10 & b11);
        s[15] = b15 ^ (~b16 & b17);
        s[16] = b16 ^ (~b17 & b18);
        s[17] = b17 ^ (~b18 & b19);
        s[18] = b18 ^ (~b19 & b15);
        s[19] = b19 ^ (~b15 & b16);
        s[20] = b20 ^ (~b21 & b22);
        s[21] = b21 ^ (~b22 & b23);
        s[22] = b22 ^ (~b23 & b24);
        s[23] = b23 ^ (~b24 & b20);
        s[24] = b24 ^ (~b20 & b21);
        s[0] ^= (vec){0} + RC[r];
    }
}


// `sponge` over `LANES` inputs of one length, at most one block each.
static void sponge_lanes(const uint8_t *const in[LANES], uint32_t len,
                         uint8_t pad, uint8_t *const out[LANES],
                         uint32_t outlen) {
    vec s[25] = {0};
    uint8_t block[RATE];
    for (int k = 0; k < LANES; k++) {
        for (int j = 0; j < RATE; j++) block[j] = 0;
        copy(block, in[k], len);
        block[len] ^= pad;
        block[RATE - 1] ^= 0x80;
        for (int j = 0; j < RATE / 8; j++) s[j][k] = load64_le(block + 8 * j);
    }
    keccak_lanes(s);
    for (int k = 0; k < LANES; k++) {
        for (uint32_t j = 0; j < (outlen + 7) / 8; j++)
            store64_le(block + 8 * j, s[j][k]);
        copy(out[k], block, outlen);
    }
    wipe_state(s);
    wipe(block, sizeof block);
}

// `th`: Keccak-256 of P ‖ address ‖ x, cut to N bytes. `x` can be a secret
// chain value, so `buf` is wiped.
static void th(const uint8_t *P, const uint8_t address[22], const uint8_t *x,
               uint32_t len, uint8_t out[N]) {
    uint8_t buf[HEAD + V * N];
    uint8_t digest[32];
    copy(buf, P, N);
    copy(buf + N, address, 22);
    copy(buf + HEAD, x, len);
    sponge(buf, HEAD + len, 0x01, digest, 32);
    copy(out, digest, N);
    wipe(buf, HEAD + len);
    wipe(digest, sizeof digest);
}

// `secrets`: `count` secrets from SHAKE256 of P ‖ address ‖ S.
static void secrets(const uint8_t *P, const uint8_t *S, uint32_t count,
                    const uint8_t address[22], uint8_t *out) {
    uint8_t buf[HEAD + SEED_SIZE];
    copy(buf, P, N);
    copy(buf + N, address, 22);
    copy(buf + HEAD, S, SEED_SIZE);
    sponge(buf, sizeof buf, 0x1f, out, count * N);
    wipe(buf, sizeof buf);
}

// `merkle`: fills the levels above `height` leaves, leaves first, each level
// right after the one below. A node at height z, index i hashes under
// `adrs(layer, tree, typ, keypair, z, (c << (height - z)) + i)`: `treeNode`
// for TREE (keypair and c 0) and `forsNode` for FORS_TREE.
static void merkle(const uint8_t *P, uint32_t layer, uint64_t tree,
                   uint32_t typ, uint32_t keypair, uint32_t c, uint32_t height,
                   uint8_t *levels) {
    uint8_t buf[LANES][HEAD + 2 * N];
    uint8_t spare[N];
    const uint8_t *in[LANES];
    uint8_t *out[LANES];
    uint8_t *low = levels;
    for (uint32_t z = 1; z <= height; z++) {
        uint32_t width = 1u << (height - z);
        uint8_t *high = low + 2 * width * N;
        for (uint32_t i = 0; i < width; i += LANES) {
            for (uint32_t k = 0; k < LANES; k++) {
                uint32_t j = i + k < width ? i + k : i;
                copy(buf[k], P, N);
                adrs(buf[k] + N, layer, tree, typ, keypair, z,
                     (c << (height - z)) + j);
                copy(buf[k] + HEAD, low + 2 * j * N, 2 * N);
                in[k] = buf[k];
                out[k] = i + k < width ? high + (i + k) * N : spare;
            }
            sponge_lanes(in, HEAD + 2 * N, 0x01, out, N);
        }
        low = high;
    }
}

// `wotsPk` of the leaves first, ..., first + LANES - 1 of (layer, tree).
static void wots_pk_lanes(const uint8_t *P, const uint8_t *S, uint32_t layer,
                          uint64_t tree, uint32_t first, uint8_t *out) {
    uint8_t ends[LANES][HEAD + V * N];
    uint8_t buf[LANES][HEAD + N];
    uint8_t digest[LANES][32];
    const uint8_t *in[LANES];
    uint8_t *outs[LANES];
    for (uint32_t k = 0; k < LANES; k++) {
        uint8_t address[22];
        adrs(address, layer, tree, WOTS_PRF, first + k, 0, 0);
        secrets(P, S, V, address, ends[k] + HEAD);
        copy(ends[k], P, N);
        adrs(ends[k] + N, layer, tree, WOTS_PK, first + k, 0, 0);
        copy(buf[k], P, N);
        in[k] = buf[k];
        outs[k] = buf[k] + HEAD;
    }
    for (uint32_t i = 0; i < V; i++) {
        for (uint32_t k = 0; k < LANES; k++) copy(buf[k] + HEAD, ends[k] + HEAD + i * N, N);
        for (uint32_t j = 0; j < 15; j++) {
            for (uint32_t k = 0; k < LANES; k++)
                adrs(buf[k] + N, layer, tree, CHAIN, first + k, i, j);
            sponge_lanes(in, HEAD + N, 0x01, outs, N);
        }
        for (uint32_t k = 0; k < LANES; k++) copy(ends[k] + HEAD + i * N, buf[k] + HEAD, N);
    }
    // P ‖ address ‖ ends is 842 bytes: six full blocks, then the rest.
    vec s[25] = {0};
    uint8_t block[RATE];
    for (uint32_t off = 0; off <= sizeof ends[0]; off += RATE) {
        uint32_t len = sizeof ends[0] - off;
        for (uint32_t k = 0; k < LANES; k++) {
            if (len >= RATE) {
                for (int j = 0; j < RATE / 8; j++)
                    s[j][k] ^= load64_le(ends[k] + off + 8 * j);
            } else {
                for (int j = 0; j < RATE; j++) block[j] = 0;
                copy(block, ends[k] + off, len);
                block[len] ^= 0x01;
                block[RATE - 1] ^= 0x80;
                for (int j = 0; j < RATE / 8; j++) s[j][k] ^= load64_le(block + 8 * j);
            }
        }
        keccak_lanes(s);
    }
    for (uint32_t k = 0; k < LANES; k++) {
        for (int j = 0; j < 4; j++) store64_le(digest[k] + 8 * j, s[j][k]);
        copy(out + k * N, digest[k], N);
    }
    wipe_state(s);
    wipe(block, sizeof block);
    wipe(digest, sizeof digest);
    wipe(ends, sizeof ends);
    wipe(buf, sizeof buf);
}

// The levels of the tree of `wotsPk` leaves at (layer, tree), of `height`.
static void wots_tree(const uint8_t *P, const uint8_t *S, uint32_t layer,
                      uint64_t tree, uint32_t height, uint8_t *levels) {
    for (uint32_t j = 0; j < (1u << height); j += LANES)
        wots_pk_lanes(P, S, layer, tree, j, levels + j * N);
    merkle(P, layer, tree, TREE, 0, 0, height, levels);
}

// The sum of `digits`: the first V nibbles of the hash.
static uint32_t digit_sum(const uint8_t *h) {
    uint32_t sum = 0;
    for (int i = 0; i < V / 2; i++) sum += (h[i] >> 4) + (h[i] & 15);
    return sum;
}

// `wotsSign` of M at (layer, tree, leaf) into `out`: 0 when no counter works.
static int wots_sign(const uint8_t *P, const uint8_t *S, uint32_t layer,
                     uint64_t tree, uint32_t leaf, const uint8_t M[N],
                     uint8_t out[WOTS_SIZE]) {
    // `wotsCounter`, LANES counters at a time.
    uint8_t buf[LANES][HEAD + N + 4];
    uint8_t h[LANES][32];
    const uint8_t *in[LANES];
    uint8_t *outs[LANES];
    for (uint32_t k = 0; k < LANES; k++) {
        copy(buf[k], P, N);
        adrs(buf[k] + N, layer, tree, ENCODING, leaf, 0, 0);
        copy(buf[k] + HEAD, M, N);
        in[k] = buf[k];
        outs[k] = h[k];
    }
    uint64_t c = 0;
    int found = -1;
    for (; c < (1ull << 32) && found < 0; c += LANES) {
        for (uint32_t k = 0; k < LANES; k++) be32(buf[k] + HEAD + N, (uint32_t)(c + k));
        sponge_lanes(in, HEAD + N + 4, 0x01, outs, 32);
        for (uint32_t k = 0; k < LANES && found < 0; k++)
            if (c + k < (1ull << 32) && digit_sum(h[k]) == T) found = (int)k;
    }
    if (found < 0) return 0;
    const uint8_t *x = h[found];
    be32(out, (uint32_t)(c - LANES + (uint32_t)found));
    uint8_t address[22];
    adrs(address, layer, tree, WOTS_PRF, leaf, 0, 0);
    secrets(P, S, V, address, out + 4);
    for (uint32_t i = 0; i < V; i++) {
        uint32_t steps = (x[i / 2] >> (i % 2 ? 0 : 4)) & 15;
        for (uint32_t j = 0; j < steps; j++) {
            adrs(address, layer, tree, CHAIN, leaf, i, j);
            th(P, address, out + 4 + i * N, N, out + 4 + i * N);
        }
    }
    return 1;
}

// `wotsPkFromSig`: 0 when the digits do not sum to T.
static int wots_pk_from_sig(const uint8_t *P, uint32_t layer, uint64_t tree,
                            uint32_t leaf, const uint8_t M[N],
                            const uint8_t *sig, uint8_t out[N]) {
    uint8_t buf[HEAD + N + 4];
    uint8_t x[32];
    uint8_t ends[V * N];
    uint8_t address[22];
    copy(buf, P, N);
    adrs(buf + N, layer, tree, ENCODING, leaf, 0, 0);
    copy(buf + HEAD, M, N);
    copy(buf + HEAD + N, sig, 4);
    sponge(buf, sizeof buf, 0x01, x, 32);
    if (digit_sum(x) != T) return 0;
    copy(ends, sig + 4, V * N);
    for (uint32_t i = 0; i < V; i++) {
        uint32_t start = (x[i / 2] >> (i % 2 ? 0 : 4)) & 15;
        for (uint32_t j = start; j < 15; j++) {
            adrs(address, layer, tree, CHAIN, leaf, i, j);
            th(P, address, ends + i * N, N, ends + i * N);
        }
    }
    adrs(address, layer, tree, WOTS_PK, leaf, 0, 0);
    th(P, address, ends, V * N, out);
    return 1;
}

// `climb` with the node addresses of `merkle`.
static void climb(const uint8_t *P, uint32_t layer, uint64_t tree,
                  uint32_t typ, uint32_t keypair, uint32_t c, uint32_t height,
                  uint8_t value[N], uint32_t index, const uint8_t *path) {
    uint8_t pair[2 * N];
    uint8_t address[22];
    for (uint32_t z = 0; z < height; z++) {
        if ((index >> z) & 1) {
            copy(pair, path + z * N, N);
            copy(pair + N, value, N);
        } else {
            copy(pair, value, N);
            copy(pair + N, path + z * N, N);
        }
        adrs(address, layer, tree, typ, keypair, z + 1,
             (c << (height - z - 1)) + (index >> (z + 1)));
        th(P, address, pair, 2 * N, value);
    }
}

// Writes the authentication path of `leaf` from `levels` of `height`.
static void write_path(const uint8_t *levels, uint32_t height, uint32_t leaf,
                       uint8_t *out) {
    for (uint32_t z = 0; z < height; z++) {
        copy(out + z * N, levels + ((leaf >> z) ^ 1) * N, N);
        levels += (1u << (height - z)) * N;
    }
}

// The size of the signing key of profile `b`.
static uint32_t sk_size(uint32_t b) {
    return SK_KEPT + ((2u << b) - 1) * N + (TOP_HEIGHT - b) * N;
}

// The hypertree index from bytes 22 to 26 of a digest.
static uint32_t hypertree_index(const uint8_t d[32]) {
    return (((uint32_t)(d[22] & 1) << 24) | ((uint32_t)d[23] << 16) |
            ((uint32_t)d[24] << 8) | d[25]) << 5 | (d[26] & 31);
}

// The hypertree index and the K FORS indices of the digest `d`.
static void split(const uint8_t d[32], uint32_t *index, uint32_t indices[K]) {
    *index = hypertree_index(d);
    for (uint32_t c = 0; c < K; c++) {
        uint32_t bit = A * c;
        uint32_t w = ((uint32_t)d[bit / 8] << 16) | ((uint32_t)d[bit / 8 + 1] << 8) |
                     (bit / 8 + 2 < 22 ? d[bit / 8 + 2] : 0);
        indices[c] = (w >> (24 - A - bit % 8)) & ((1u << A) - 1);
    }
}

// `digest`: the hypertree index and the K FORS indices.
static void digest(const uint8_t R[N], const uint8_t *P, const uint8_t *root,
                   const uint8_t *m, uint32_t *index, uint32_t indices[K]) {
    uint8_t buf[3 * N + sizeof frame + MSG_LEN];
    uint8_t d[32];
    copy(buf, R, N);
    copy(buf + N, P, N);
    copy(buf + 2 * N, root, N);
    copy(buf + 3 * N, frame, sizeof frame);
    copy(buf + 3 * N + sizeof frame, m, MSG_LEN);
    sponge(buf, sizeof buf, 0x01, d, 32);
    split(d, index, indices);
}

/**
 * `keygen`: writes the signing key of `seed` that keeps the first `2^b` leaves
 * of the top tree. The public key is P (`sk + 32`) ‖ root (`sk + 84`). `seed`
 * is read once, into `sk`, so a caller that changes it mid-call still gets a
 * consistent key.
 */
__attribute__((export_name("leansphincs_keygen"))) int LS(keygen)(
    const uint8_t *in, uint32_t b, uint8_t *sk) {
    if (b > TOP_HEIGHT) return 0;
    copy(sk + SK_S, in, SEED_SIZE);
    const uint8_t *seed = sk + SK_S;
    uint8_t buf[HEAD + SEED_SIZE];
    uint8_t o[N + PRF_SIZE];
    copy(buf, tag, sizeof tag);
    for (int i = 0; i < 8; i++) buf[11 + i] = 0;
    buf[N - 1] = (uint8_t)b;
    adrs(buf + N, 0, 0, KEYS, 0, 0, 0);
    copy(buf + HEAD, seed, SEED_SIZE);
    sponge(buf, sizeof buf, 0x1f, o, N + PRF_SIZE);
    copy(sk + SK_P, o, N + PRF_SIZE);
    sk[SK_B] = (uint8_t)b;
    const uint8_t *P = sk + SK_P;
    uint8_t *kept = sk + SK_KEPT;
    if (b < LANES) {
        for (uint32_t j = 0; j < (1u << b); j++) {
            uint8_t pk[LANES * N];
            wots_pk_lanes(P, seed, 2, 0, j, pk);
            copy(kept + j * N, pk, N);
        }
        merkle(P, 2, 0, TREE, 0, 0, b, kept);
    } else {
        wots_tree(P, seed, 2, 0, b, kept);
    }
    uint8_t *surrogates = kept + ((2u << b) - 1) * N;
    uint8_t address[22];
    uint8_t root[N];
    adrs(address, 2, 0, SURROGATE, 0, 0, 0);
    if (b < TOP_HEIGHT) secrets(P, seed, TOP_HEIGHT - b, address, surrogates);
    copy(root, surrogates - N, N);
    for (uint32_t j = 0; j < TOP_HEIGHT - b; j++) {
        uint8_t pair[2 * N];
        copy(pair, root, N);
        copy(pair + N, surrogates + j * N, N);
        adrs(address, 2, 0, TREE, 0, b + j + 1, 0);
        th(P, address, pair, 2 * N, root);
    }
    copy(sk + SK_ROOT, root, N);
    wipe(buf, sizeof buf);
    wipe(o, sizeof o);
    return 1;
}

/**
 * `sign`: writes the signature of the `MSG_LEN`-byte message `payload` under
 * the `sk_len`-byte signing key `sk`. Returns 0 when a search of the signer
 * runs out, and -1 when `sk_len` is not the size of the profile in `sk`.
 *
 * The profile byte and the message are each read once, so a caller that
 * changes them mid-call cannot move a read outside `sk`.
 */
__attribute__((export_name("leansphincs_sign"))) int LS(sign)(
    const uint8_t *sk, uint32_t sk_len, const uint8_t *payload, uint8_t *sig) {
    const uint8_t *S = sk + SK_S;
    const uint8_t *P = sk + SK_P;
    const uint8_t *root = sk + SK_ROOT;
    if (sk_len <= SK_B) return -1;
    uint32_t b = *(const volatile uint8_t *)(sk + SK_B);
    if (b > TOP_HEIGHT || sk_len != sk_size(b)) return -1;
    uint8_t m[MSG_LEN];
    copy(m, payload, MSG_LEN);

    // `randomizer`, LANES candidates at a time.
    uint8_t buf[LANES][3 * N + sizeof frame + MSG_LEN];
    uint8_t d[LANES][32];
    const uint8_t *in[LANES];
    uint8_t *outs[LANES];
    {
        uint8_t first[PRF_SIZE + N + sizeof frame + MSG_LEN];
        copy(first, sk + SK_PRF, PRF_SIZE);
        copy(first + PRF_SIZE, P, N);
        copy(first + PRF_SIZE + N, frame, sizeof frame);
        copy(first + PRF_SIZE + N + sizeof frame, m, MSG_LEN);
        sponge(first, sizeof first, 0x01, d[0], 32);
        wipe(first, sizeof first);
    }
    uint8_t R0[N];
    copy(R0, d[0], N);
    for (uint32_t k = 0; k < LANES; k++) {
        copy(buf[k] + N, P, N);
        copy(buf[k] + 2 * N, root, N);
        copy(buf[k] + 3 * N, frame, sizeof frame);
        copy(buf[k] + 3 * N + sizeof frame, m, MSG_LEN);
        in[k] = buf[k];
        outs[k] = d[k];
    }
    int found = -1;
    for (uint64_t i = 0; i < (1ull << 32) && found < 0; i += LANES) {
        for (uint32_t k = 0; k < LANES; k++) {
            // R0 + i + k modulo 2^160, big-endian.
            uint64_t carry = i + k;
            for (int t = N - 1; t >= 0; t--) {
                carry += R0[t];
                buf[k][t] = (uint8_t)carry;
                carry >>= 8;
            }
        }
        sponge_lanes(in, sizeof buf[0], 0x01, outs, 32);
        for (uint32_t k = 0; k < LANES && found < 0; k++)
            if (i + k < (1ull << 32) && (hypertree_index(d[k]) >> 10) < (1u << b))
                found = (int)k;
    }
    if (found < 0) return 0;
    // The accepted candidate's digest, so the top leaf is the one checked.
    uint32_t index, indices[K];
    copy(sig, buf[found], N);
    split(d[found], &index, indices);

    // `forsSign` under the bottom leaf `(tree, leaf)`.
    uint64_t tree = index >> 5;
    uint32_t leaf = index & 31;
    uint8_t levels[((2u << A) - 1) * N];
    uint8_t roots[K * N];
    uint8_t *out = sig + N;
    uint8_t address[22];
    for (uint32_t c = 0; c < K; c++) {
        adrs(address, 0, tree, FORS_PRF, leaf, 0, c << A);
        secrets(P, S, 1u << A, address, levels);
        copy(out, levels + indices[c] * N, N);
        for (uint32_t j = 0; j < (1u << A); j += LANES) {
            uint8_t lbuf[LANES][HEAD + N];
            for (uint32_t k = 0; k < LANES; k++) {
                copy(lbuf[k], P, N);
                adrs(lbuf[k] + N, 0, tree, FORS_TREE, leaf, 0, (c << A) + j + k);
                copy(lbuf[k] + HEAD, levels + (j + k) * N, N);
                in[k] = lbuf[k];
                outs[k] = levels + (j + k) * N;
            }
            sponge_lanes(in, HEAD + N, 0x01, outs, N);
            wipe(lbuf, sizeof lbuf);
        }
        merkle(P, 0, tree, FORS_TREE, leaf, c, A, levels);
        write_path(levels, A, indices[c], out + N);
        copy(roots + c * N, levels + ((2u << A) - 2) * N, N);
        out += (A + 1) * N;
    }
    uint8_t M[N];
    adrs(address, 0, tree, FORS_ROOTS, leaf, 0, 0);
    th(P, address, roots, K * N, M);
    wipe(levels, sizeof levels);

    // `signLayer` of the two lower layers, which rebuild their trees.
    for (uint32_t layer = 0; layer < 2; layer++) {
        uint32_t e = index >> (5 * layer);
        tree = e >> 5;
        leaf = e & 31;
        if (!wots_sign(P, S, layer, tree, leaf, M, out)) return 0;
        wots_tree(P, S, layer, tree, 5, levels);
        write_path(levels, 5, leaf, out + WOTS_SIZE);
        copy(M, levels + 62 * N, N);
        out += WOTS_SIZE + 5 * N;
    }

    // The top layer reads the kept levels and the surrogates.
    leaf = index >> 10;
    if (!wots_sign(P, S, 2, 0, leaf, M, out)) return 0;
    write_path(sk + SK_KEPT, b, leaf, out + WOTS_SIZE);
    copy(out + WOTS_SIZE + b * N, sk + SK_KEPT + ((2u << b) - 1) * N,
         (TOP_HEIGHT - b) * N);
    wipe(levels, sizeof levels);
    return 1;
}

/** `verify`. */
__attribute__((export_name("leansphincs_verify"))) int LS(verify)(
    const uint8_t *pk, const uint8_t *m, const uint8_t *sig) {
    const uint8_t *P = pk;
    const uint8_t *root = pk + N;
    uint32_t index, indices[K];
    digest(sig, P, root, m, &index, indices);
    uint64_t tree = index >> 5;
    uint32_t leaf = index & 31;
    uint8_t roots[K * N];
    uint8_t address[22];
    const uint8_t *in = sig + N;
    for (uint32_t c = 0; c < K; c++) {
        adrs(address, 0, tree, FORS_TREE, leaf, 0, (c << A) + indices[c]);
        th(P, address, in, N, roots + c * N);
        climb(P, 0, tree, FORS_TREE, leaf, c, A, roots + c * N, indices[c], in + N);
        in += (A + 1) * N;
    }
    uint8_t M[N];
    adrs(address, 0, tree, FORS_ROOTS, leaf, 0, 0);
    th(P, address, roots, K * N, M);
    static const uint32_t heights[3] = {5, 5, TOP_HEIGHT};
    for (uint32_t layer = 0; layer < 3; layer++) {
        uint32_t e = index >> (5 * layer);
        tree = e >> heights[layer];
        leaf = e & ((1u << heights[layer]) - 1);
        if (!wots_pk_from_sig(P, layer, tree, leaf, M, in, M)) return 0;
        climb(P, layer, tree, TREE, 0, 0, heights[layer], M, leaf, in + WOTS_SIZE);
        in += WOTS_SIZE + heights[layer] * N;
    }
    uint8_t diff = 0;
    for (int i = 0; i < N; i++) diff |= M[i] ^ root[i];
    return diff == 0;
}

/** The size of the signing key that keeps `2^b` leaves of the top tree. */
__attribute__((export_name("leansphincs_signing_key_size"))) uint32_t LS(
    signing_key_size)(uint32_t b) {
    return sk_size(b);
}
