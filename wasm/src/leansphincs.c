#include "keccak_f1600.h"
#include "ox_rt.h"

// leanSPHINCS as EIP-8504 pins it: EthLib's `Cryptography/Sphincs` module at
// `c4474ed`. That is SLH-DSA (FIPS 205) on Keccak-256, with WOTS+C and a
// hypertree of heights 8, 8 and 10.
//
// Each function names the EthLib definition it computes. The algorithm is the
// one `proofs/lean/OxProofs/LeanSphincs/Ox.lean` models, which differs from
// EthLib's only in evaluation order. It builds each Merkle tree once, level by
// level, and reads its root and the paths from those levels. EthLib recomputes
// a subtree for every node it needs. `OxProofs/LeanSphincs/Proofs.lean` proves
// that the two compute the same keys and signatures.
//
// The private key crosses the boundary as `SK.seed`. Every buffer that holds it
// or a secret derived from it, which means `SK.prf`, the chain starts, the FORS
// secrets and the sponge, is wiped before an export returns.

#define N 16
#define CHAINS 64
#define TARGET_SUM 128
#define FORS_TREES 24
#define FORS_HEIGHT 10
#define FORS_LEAVES (1u << FORS_HEIGHT)
#define MAX_HEIGHT 10
#define MAX_LEAVES (1u << MAX_HEIGHT)
#define SEED_SIZE 32
#define PAYLOAD_SIZE 32
#define PUBLIC_KEY_SIZE (2 * N)
#define LAYER_SIZE(height) (4 + CHAINS * N + (height) * N)
#define SIGNATURE_SIZE                                                         \
    (N + FORS_TREES * (FORS_HEIGHT + 1) * N + LAYER_SIZE(8) + LAYER_SIZE(8) + \
     LAYER_SIZE(10))

_Static_assert(SIGNATURE_SIZE == 7740, "leanSPHINCS signature size");

// `AdrsType.code`.
enum {
    TYPE_WOTS_HASH = 0,
    TYPE_WOTS_PK = 1,
    TYPE_TREE = 2,
    TYPE_FORS_TREE = 3,
    TYPE_FORS_ROOTS = 4,
    TYPE_WOTS_PRF = 5,
    TYPE_FORS_PRF = 6,
    TYPE_WOTS_ENC = 7,
};

static const uint32_t layer_height[3] = {8, 8, 10};
static const uint32_t layer_below[3] = {0, 8, 16};

// `SEED_TAG`, the scheme's name in ASCII.
static const uint8_t seed_tag[11] = {'l', 'e', 'a', 'n', 'S', 'P',
                                     'H', 'I', 'N', 'C', 'S'};

// `OtsKey`: a one-time key, by layer (0 at the bottom), tree and leaf.
typedef struct {
    uint32_t layer;
    uint32_t tree;
    uint32_t leaf;
} ots_key;

// The public seed and `SK.seed`, from which `PRF` derives every secret.
typedef struct {
    const uint8_t *pk_seed;
    const uint8_t *sk_seed;
} context;

static void be32(uint8_t *out, uint32_t value) {
    out[0] = (uint8_t)(value >> 24);
    out[1] = (uint8_t)(value >> 16);
    out[2] = (uint8_t)(value >> 8);
    out[3] = (uint8_t)value;
}

static uint32_t read_be32(const uint8_t *in) {
    return ((uint32_t)in[0] << 24) | ((uint32_t)in[1] << 16) |
           ((uint32_t)in[2] << 8) | (uint32_t)in[3];
}

// The sponge's state and block buffer. They hold secrets while a secret is
// hashed, so they live in static memory and every export wipes them before it
// returns (`wipe`), rather than on a stack that the next call reuses.
static uint64_t sponge[25];
static uint8_t block[136];

static void wipe(void) {
    ox_zero((uint8_t *)sponge, sizeof(sponge));
    ox_zero(block, sizeof(block));
}

// The first `out_len` bytes of Keccak-256 over `head ‖ body`, with Keccak's
// 0x01 padding. `out` may overlap `body`.
static void keccak256(const uint8_t *head, uint32_t head_len,
                      const uint8_t *body, uint32_t body_len, uint8_t *out,
                      uint32_t out_len) {
    uint64_t *A = sponge;
    uint32_t fill = 0;
    for (int i = 0; i < 25; i++) A[i] = 0;
    for (int part = 0; part < 2; part++) {
        const uint8_t *in = part == 0 ? head : body;
        uint32_t len = part == 0 ? head_len : body_len;
        while (len > 0) {
            uint32_t take = 136 - fill < len ? 136 - fill : len;
            for (uint32_t i = 0; i < take; i++) block[fill + i] = in[i];
            fill += take;
            in += take;
            len -= take;
            if (fill == 136) {
                for (int j = 0; j < 17; j++) A[j] ^= load64_le(block + 8 * j);
                keccak_f1600(A);
                fill = 0;
            }
        }
    }
    for (uint32_t i = fill; i < 136; i++) block[i] = 0;
    block[fill] ^= 0x01;
    block[135] ^= 0x80;
    for (int j = 0; j < 17; j++) A[j] ^= load64_le(block + 8 * j);
    keccak_f1600(A);
    for (uint32_t j = 0; j < out_len / 8; j++) store64_le(out + 8 * j, A[j]);
}

// `adrs`: FIPS 205's 32-byte address, every word big-endian.
static void adrs(uint8_t out[32], uint32_t type, uint32_t layer, uint32_t tree,
                 uint32_t key_pair, uint32_t word2, uint32_t word3) {
    be32(out, layer);
    be32(out + 4, 0);
    be32(out + 8, 0);
    be32(out + 12, tree);
    be32(out + 16, type);
    be32(out + 20, key_pair);
    be32(out + 24, word2);
    be32(out + 28, word3);
}

// `keyAdrs`.
static void key_adrs(uint8_t out[32], uint32_t type, const ots_key *key,
                     uint32_t word2, uint32_t word3) {
    adrs(out, type, key->layer, key->tree, key->leaf, word2, word3);
}

// `th`: `Trunc_16(H(PK.seed ‖ ADRS ‖ M))`.
static void th(const uint8_t *pk_seed, const uint8_t address[32],
               const uint8_t *payload, uint32_t len, uint8_t out[N]) {
    uint8_t head[N + 32];
    for (int i = 0; i < N; i++) head[i] = pk_seed[i];
    for (int i = 0; i < 32; i++) head[N + i] = address[i];
    keccak256(head, sizeof(head), payload, len, out, N);
}

// `th` of two 16-byte values, `l ‖ r`.
static void th2(const uint8_t *pk_seed, const uint8_t address[32],
                const uint8_t *l, const uint8_t *r, uint8_t out[N]) {
    uint8_t payload[2 * N];
    for (int i = 0; i < N; i++) payload[i] = l[i];
    for (int i = 0; i < N; i++) payload[N + i] = r[i];
    th(pk_seed, address, payload, sizeof(payload), out);
}

// `prf`: `Th(PK.seed, ADRS, SK.seed)`.
static void prf(const context *ctx, const uint8_t address[32], uint8_t out[N]) {
    th(ctx->pk_seed, address, ctx->sk_seed, SEED_SIZE, out);
}

// `OtsKey.ofIndex`.
static ots_key of_index(uint32_t layer, uint32_t idx) {
    uint32_t below = layer_below[layer];
    uint32_t height = layer_height[layer];
    ots_key key = {layer, idx >> (below + height),
                   (idx >> below) & ((1u << height) - 1)};
    return key;
}

// `chain`: `steps` steps from position `start`, each addressed by the
// position it leaves.
static void chain(const uint8_t *pk_seed, const ots_key *key, uint32_t i,
                  uint32_t start, uint32_t steps, uint8_t value[N]) {
    uint8_t address[32];
    for (uint32_t s = 0; s < steps; s++) {
        key_adrs(address, TYPE_WOTS_HASH, key, i, start + s);
        th(pk_seed, address, value, N, value);
    }
}

// `chainStarts`: the secret start of each chain.
static void chain_starts(const context *ctx, const ots_key *key,
                         uint8_t out[CHAINS * N]) {
    uint8_t address[32];
    for (uint32_t i = 0; i < CHAINS; i++) {
        key_adrs(address, TYPE_WOTS_PRF, key, i, 0);
        prf(ctx, address, out + i * N);
    }
}

// `otsLeafHash`.
static void ots_leaf_hash(const uint8_t *pk_seed, const ots_key *key,
                          const uint8_t ends[CHAINS * N], uint8_t out[N]) {
    uint8_t address[32];
    key_adrs(address, TYPE_WOTS_PK, key, 0, 0);
    th(pk_seed, address, ends, CHAINS * N, out);
}

// `otsPublicLeaf`: every chain run to its end, then hashed.
static void ots_public_leaf(const context *ctx, const ots_key *key,
                            uint8_t out[N]) {
    uint8_t values[CHAINS * N];
    chain_starts(ctx, key, values);
    for (uint32_t i = 0; i < CHAINS; i++)
        chain(ctx->pk_seed, key, i, 0, 3, values + i * N);
    ots_leaf_hash(ctx->pk_seed, key, values, out);
    ox_zero(values, sizeof(values));
}

// `encode`: the digits of `Th(PK.seed, ADRS_enc, msg ‖ BE32(c))`, if they
// sum to `TARGET_SUM`.
static int encode(const uint8_t *pk_seed, const ots_key *key,
                  const uint8_t message[N], uint32_t counter,
                  uint8_t digits[CHAINS]) {
    uint8_t address[32];
    uint8_t payload[N + 4];
    uint8_t d[N];
    uint32_t sum = 0;
    key_adrs(address, TYPE_WOTS_ENC, key, 0, 0);
    for (int i = 0; i < N; i++) payload[i] = message[i];
    be32(payload + N, counter);
    th(pk_seed, address, payload, sizeof(payload), d);
    for (uint32_t i = 0; i < CHAINS; i++) {
        digits[i] = (d[i >> 2] >> (6 - 2 * (i & 3))) & 3;
        sum += digits[i];
    }
    return sum == TARGET_SUM;
}

// `otsSign`: the least counter whose encoding is a codeword, then each chain
// run to its digit. Writes `BE32(counter) ‖ chain values`.
static int ots_sign(const context *ctx, const ots_key *key,
                    const uint8_t message[N], uint8_t *out) {
    uint8_t digits[CHAINS];
    uint32_t counter = 0;
    while (!encode(ctx->pk_seed, key, message, counter, digits)) {
        if (counter == 0xffffffffu) return 0;
        counter++;
    }
    be32(out, counter);
    chain_starts(ctx, key, out + 4);
    for (uint32_t i = 0; i < CHAINS; i++)
        chain(ctx->pk_seed, key, i, 0, digits[i], out + 4 + i * N);
    return 1;
}

// The node hash of a tree: hypertree tree `tree` of layer `layer`, or FORS
// tree `kappa` of the one-time key `key`.
typedef struct {
    const uint8_t *pk_seed;
    int fors;
    uint32_t layer;
    uint32_t tree;
    const ots_key *key;
    uint32_t kappa;
} node_hasher;

// `forsTreeIndex`.
static uint32_t fors_tree_index(uint32_t kappa, uint32_t z, uint32_t j) {
    return (kappa << (FORS_HEIGHT - z)) + j;
}

// `nodeHash` or `forsNodeHash` of node `j` at height `z`.
static void hash_node(const node_hasher *h, uint32_t z, uint32_t j,
                      const uint8_t *l, const uint8_t *r, uint8_t out[N]) {
    uint8_t address[32];
    if (h->fors)
        key_adrs(address, TYPE_FORS_TREE, h->key, z,
                 fors_tree_index(h->kappa, z, j));
    else
        adrs(address, TYPE_TREE, h->layer, h->tree, 0, z, j);
    th2(h->pk_seed, address, l, r, out);
}

// Every level of a tree of height `height`, from the leaves up. Level 0 sits
// at the start of `levels` and holds `2^height` nodes, which the caller has
// filled. Level `z` follows level `z - 1`.
static void build_levels(const node_hasher *h, uint32_t height,
                         uint8_t *levels) {
    uint8_t *below = levels;
    for (uint32_t z = 1; z <= height; z++) {
        uint32_t width = 1u << (height - z);
        uint8_t *level = below + 2 * width * N;
        for (uint32_t j = 0; j < width; j++)
            hash_node(h, z, j, below + 2 * j * N, below + (2 * j + 1) * N,
                      level + j * N);
        below = level;
    }
}

// The node at height `z` and index `j` of the levels of a tree.
static const uint8_t *level_node(const uint8_t *levels, uint32_t height,
                                 uint32_t z, uint32_t j) {
    uint32_t offset = 0;
    for (uint32_t k = 0; k < z; k++) offset += 1u << (height - k);
    return levels + (offset + j) * N;
}

// `Merkle.path`: the siblings of leaf `e`, from the leaf up.
static void write_path(const uint8_t *levels, uint32_t height, uint32_t e,
                       uint8_t *out) {
    for (uint32_t z = 0; z < height; z++) {
        const uint8_t *node = level_node(levels, height, z, (e >> z) ^ 1);
        for (int i = 0; i < N; i++) out[z * N + i] = node[i];
    }
}

// `Merkle.climb` from leaf `e`.
static void climb(const node_hasher *h, uint32_t e, uint8_t current[N],
                  const uint8_t *siblings, uint32_t height) {
    uint32_t j = e;
    for (uint32_t z = 0; z < height; z++) {
        const uint8_t *sibling = siblings + z * N;
        if ((j & 1) == 0)
            hash_node(h, z + 1, j >> 1, current, sibling, current);
        else
            hash_node(h, z + 1, j >> 1, sibling, current, current);
        j >>= 1;
    }
}

// The levels of tree `tree` of layer `layer`, built from its one-time leaves.
static void hypertree_levels(const context *ctx, uint32_t layer, uint32_t tree,
                             uint8_t *levels) {
    uint32_t height = layer_height[layer];
    node_hasher h = {ctx->pk_seed, 0, layer, tree, 0, 0};
    for (uint32_t leaf = 0; leaf < (1u << height); leaf++) {
        ots_key key = {layer, tree, leaf};
        ots_public_leaf(ctx, &key, levels + leaf * N);
    }
    build_levels(&h, height, levels);
}

// `forsLeafHash`.
static void fors_leaf_hash(const uint8_t *pk_seed, const ots_key *key,
                           uint32_t kappa, uint32_t s, const uint8_t *secret,
                           uint8_t out[N]) {
    uint8_t address[32];
    key_adrs(address, TYPE_FORS_TREE, key, 0, fors_tree_index(kappa, 0, s));
    th(pk_seed, address, secret, N, out);
}

// `forsSecret`.
static void fors_secret(const context *ctx, const ots_key *key, uint32_t kappa,
                        uint32_t s, uint8_t out[N]) {
    uint8_t address[32];
    key_adrs(address, TYPE_FORS_PRF, key, 0, fors_tree_index(kappa, 0, s));
    prf(ctx, address, out);
}

// `forsPkFromRoots`.
static void fors_pk_from_roots(const uint8_t *pk_seed, const ots_key *key,
                               const uint8_t roots[FORS_TREES * N],
                               uint8_t out[N]) {
    uint8_t address[32];
    key_adrs(address, TYPE_FORS_ROOTS, key, 0, 0);
    th(pk_seed, address, roots, FORS_TREES * N, out);
}

// `hMsg`, then `digestIndex` and `digestLeaves`: two Keccak-256 calls over
// `R ‖ PK.seed ‖ PK.root ‖ M ‖ BE32(i)`, of which 34 bytes are read.
static void digest(const uint8_t randomizer[N], const uint8_t pk_seed[N],
                   const uint8_t root[N], const uint8_t message[PAYLOAD_SIZE],
                   uint32_t *idx, uint32_t leaves[FORS_TREES]) {
    uint8_t z[3 * N + PAYLOAD_SIZE];
    uint8_t counter[4];
    uint8_t d[64];
    for (int i = 0; i < N; i++) z[i] = randomizer[i];
    for (int i = 0; i < N; i++) z[N + i] = pk_seed[i];
    for (int i = 0; i < N; i++) z[2 * N + i] = root[i];
    for (int i = 0; i < PAYLOAD_SIZE; i++) z[3 * N + i] = message[i];
    for (uint32_t call = 0; call < 2; call++) {
        be32(counter, call);
        keccak256(z, sizeof(z), counter, sizeof(counter), d + 32 * call, 32);
    }
    for (uint32_t kappa = 0; kappa < FORS_TREES; kappa++) {
        uint32_t value = 0;
        for (uint32_t j = 0; j < FORS_HEIGHT; j++) {
            uint32_t p = FORS_HEIGHT * kappa + j;
            value = 2 * value + ((d[p >> 3] >> (7 - (p & 7))) & 1);
        }
        leaves[kappa] = value;
    }
    uint32_t tree =
        (((uint32_t)d[30] << 16) | ((uint32_t)d[31] << 8) | d[32]) &
        ((1u << 18) - 1);
    *idx = (tree << 8) + d[33];
}

// `expandKey`: `PK.seed` and `SK.prf` from `SK.seed`.
static void expand_key(const uint8_t seed[SEED_SIZE], uint8_t pk_seed[N],
                       uint8_t sk_prf[32]) {
    uint8_t input[sizeof(seed_tag) + SEED_SIZE + 1];
    for (uint32_t i = 0; i < sizeof(seed_tag); i++) input[i] = seed_tag[i];
    for (int i = 0; i < SEED_SIZE; i++) input[sizeof(seed_tag) + i] = seed[i];
    input[sizeof(input) - 1] = 0;
    keccak256(input, sizeof(input), 0, 0, pk_seed, N);
    input[sizeof(input) - 1] = 1;
    keccak256(input, sizeof(input), 0, 0, sk_prf, 32);
    ox_zero(input, sizeof(input));
}

// The levels of the largest tree: `2^11 - 1` nodes.
#define LEVELS_SIZE ((2 * MAX_LEAVES - 1) * N)

/** `keyGen`: writes `PK.seed ‖ PK.root`. */
__attribute__((export_name("leansphincs_get_public_key")))
void ox_leansphincs_get_public_key(const uint8_t *seed, uint8_t *public_key) {
    uint8_t pk_seed[N];
    uint8_t sk_prf[32];
    uint8_t levels[LEVELS_SIZE];
    context ctx = {pk_seed, seed};
    expand_key(seed, pk_seed, sk_prf);
    ox_zero(sk_prf, sizeof(sk_prf));
    hypertree_levels(&ctx, 2, 0, levels);
    for (int i = 0; i < N; i++) public_key[i] = pk_seed[i];
    const uint8_t *root = level_node(levels, 10, 10, 0);
    for (int i = 0; i < N; i++) public_key[N + i] = root[i];
    wipe();
}

/**
 * `sign` and `encodeSignature`. Returns 0 when a one-time key finds no
 * codeword in `2^32` counters, which EthLib's `sign_error` allows.
 */
__attribute__((export_name("leansphincs_sign")))
int ox_leansphincs_sign(const uint8_t *seed, const uint8_t *message,
                        uint8_t *signature) {
    uint8_t pk_seed[N];
    uint8_t sk_prf[32];
    uint8_t top[LEVELS_SIZE];
    uint8_t levels[LEVELS_SIZE];
    uint8_t roots[FORS_TREES * N];
    uint8_t layer_message[N];
    uint32_t idx;
    uint32_t leaves[FORS_TREES];
    context ctx = {pk_seed, seed};
    uint8_t *out = signature;
    int ok = 1;

    expand_key(seed, pk_seed, sk_prf);
    hypertree_levels(&ctx, 2, 0, top);
    const uint8_t *root = level_node(top, 10, 10, 0);

    // `prfMsg`: `Trunc_16(H(SK.prf ‖ PK.seed ‖ M'))` with
    // `M' = 0x00 ‖ len(ctx) ‖ ctx ‖ M` and the scheme's name as `ctx`.
    {
        uint8_t head[32 + N + 2 + sizeof(seed_tag)];
        for (int i = 0; i < 32; i++) head[i] = sk_prf[i];
        for (int i = 0; i < N; i++) head[32 + i] = pk_seed[i];
        head[32 + N] = 0;
        head[32 + N + 1] = sizeof(seed_tag);
        for (uint32_t i = 0; i < sizeof(seed_tag); i++)
            head[32 + N + 2 + i] = seed_tag[i];
        keccak256(head, sizeof(head), message, PAYLOAD_SIZE, out, N);
        ox_zero(head, sizeof(head));
        ox_zero(sk_prf, sizeof(sk_prf));
    }
    digest(out, pk_seed, root, message, &idx, leaves);
    out += N;

    // FORS: each tree once, its root for the public key and its path for the
    // opening.
    ots_key fors_key = of_index(0, idx);
    for (uint32_t kappa = 0; kappa < FORS_TREES; kappa++) {
        node_hasher h = {pk_seed, 1, 0, 0, &fors_key, kappa};
        uint8_t secret[N];
        for (uint32_t s = 0; s < FORS_LEAVES; s++) {
            fors_secret(&ctx, &fors_key, kappa, s, secret);
            fors_leaf_hash(pk_seed, &fors_key, kappa, s, secret,
                           levels + s * N);
        }
        build_levels(&h, FORS_HEIGHT, levels);
        const uint8_t *tree_root =
            level_node(levels, FORS_HEIGHT, FORS_HEIGHT, 0);
        for (int i = 0; i < N; i++) roots[kappa * N + i] = tree_root[i];
        fors_secret(&ctx, &fors_key, kappa, leaves[kappa], out);
        write_path(levels, FORS_HEIGHT, leaves[kappa], out + N);
        out += (FORS_HEIGHT + 1) * N;
        ox_zero(secret, sizeof(secret));
    }
    fors_pk_from_roots(pk_seed, &fors_key, roots, layer_message);

    // Each layer signs what the layer below gives: the FORS public key, then
    // the root of the tree it signed in.
    for (uint32_t layer = 0; layer < 3 && ok; layer++) {
        ots_key key = of_index(layer, idx);
        uint32_t height = layer_height[layer];
        const uint8_t *tree = top;
        if (layer != 2) {
            hypertree_levels(&ctx, layer, key.tree, levels);
            tree = levels;
        }
        ok = ots_sign(&ctx, &key, layer_message, out);
        out += 4 + CHAINS * N;
        write_path(tree, height, key.leaf, out);
        out += height * N;
        const uint8_t *tree_root = level_node(tree, height, height, 0);
        for (int i = 0; i < N; i++) layer_message[i] = tree_root[i];
    }
    wipe();
    return ok;
}

/** `decodeSignature` and `verify`. The caller checks every length. */
__attribute__((export_name("leansphincs_verify")))
int ox_leansphincs_verify(const uint8_t *public_key, const uint8_t *message,
                          const uint8_t *signature) {
    const uint8_t *pk_seed = public_key;
    const uint8_t *root = public_key + N;
    const uint8_t *in = signature;
    uint8_t roots[FORS_TREES * N];
    uint8_t current[N];
    uint32_t idx;
    uint32_t leaves[FORS_TREES];

    digest(in, pk_seed, root, message, &idx, leaves);
    in += N;

    ots_key fors_key = of_index(0, idx);
    for (uint32_t kappa = 0; kappa < FORS_TREES; kappa++) {
        node_hasher h = {pk_seed, 1, 0, 0, &fors_key, kappa};
        uint8_t *tree_root = roots + kappa * N;
        fors_leaf_hash(pk_seed, &fors_key, kappa, leaves[kappa], in,
                       tree_root);
        climb(&h, leaves[kappa], tree_root, in + N, FORS_HEIGHT);
        in += (FORS_HEIGHT + 1) * N;
    }
    fors_pk_from_roots(pk_seed, &fors_key, roots, current);

    for (uint32_t layer = 0; layer < 3; layer++) {
        ots_key key = of_index(layer, idx);
        uint32_t height = layer_height[layer];
        node_hasher h = {pk_seed, 0, layer, key.tree, 0, 0};
        uint8_t digits[CHAINS];
        uint8_t ends[CHAINS * N];
        // `otsLeaf`: a counter whose encoding is no codeword fails.
        if (!encode(pk_seed, &key, current, read_be32(in), digits)) return 0;
        in += 4;
        for (uint32_t i = 0; i < CHAINS; i++) {
            for (int b = 0; b < N; b++) ends[i * N + b] = in[i * N + b];
            chain(pk_seed, &key, i, digits[i], 3 - digits[i], ends + i * N);
        }
        in += CHAINS * N;
        ots_leaf_hash(pk_seed, &key, ends, current);
        climb(&h, key.leaf, current, in, height);
        in += height * N;
    }

    int diff = 0;
    for (int i = 0; i < N; i++) diff |= current[i] ^ root[i];
    return diff == 0;
}
