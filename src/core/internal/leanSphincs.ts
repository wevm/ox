import { swap32IfBE } from '@noble/hashes/utils'
import * as Errors from '../Errors.js'

/**
 * leanSPHINCS as `formal/Scheme/Spec.lean` of ethereum/lean-sphincs defines
 * it: SLH-DSA (FIPS 205) on Keccak-256 and SHAKE256 with `N = 20`, WOTS+C,
 * FORS of 17 trees of height 10, a hypertree of heights 5, 5 and 20, and
 * hypertree pruning of the top tree. Each function names the Spec definition
 * it computes; `test/vectors/lean-sphincs` holds vectors from the compiled
 * Spec.
 *
 * A signing key is the Spec's `SecretKey`, serialized: `S` (32 bytes), `P`
 * (20), `prf` (32), `root` (20), `b` (1), the kept levels of the top tree,
 * leaves first, and the `20 - b` surrogates.
 *
 * The functions at the bottom defer to {@link overrides} when `ox/wasm` or
 * `ox/node` installed an implementation, with this one as the default.
 */

/**
 * leanSPHINCS primitives. Private keys cross this boundary as the 32-byte seed
 * `S`, and signers take a signing key: the seed with the kept part of the top
 * tree, as `getSigningKey` serializes it. Payloads are 40 bytes, and the
 * caller checks every length before calling.
 *
 * @internal
 */
export type Primitives = {
  /**
   * Builds the signing key of a 32-byte seed that keeps the first `2^b`
   * leaves of the top tree, `b` from 0 to 20: 10 for the `standard` profile
   * and 20 for `automated`. Its bytes 32 to 52 and 84 to 104 are the public
   * key `P ‖ root`.
   */
  getSigningKey: (privateKey: Uint8Array, options: { b: number }) => Uint8Array
  /** Signs a 40-byte payload with a signing key, deterministically. */
  sign: (payload: Uint8Array, signingKey: Uint8Array) => Uint8Array
  /** Verifies a signature of a 40-byte payload. */
  verify: (
    signature: Uint8Array,
    payload: Uint8Array,
    publicKey: Uint8Array,
  ) => boolean
}

/**
 * The implementation `ox/wasm` or `ox/node` installed, if any.
 *
 * @internal
 */
export const overrides: { LeanSphincs?: Primitives | undefined } = {}

/** `N`: the bytes of a hash value. */
const n = 20
/** The bytes of `P ‖ adrs`, where `th` and `secrets` read `x`. */
const head = n + 22
/** `V`: chains per one-time key. */
const v = 40
/** `T`: the digit sum of a codeword. */
const t = 375
/** `K`: FORS trees. */
const k = 17
/** `A`: the height of a FORS tree. */
const a = 10
/** The height of the top tree. */
const topHeight = 20
/** The bytes of a WOTS+C signature: counter and chain values. */
const wotsSize = 4 + v * n
/** The Keccak rate in bytes. */
const rate = 136
/** The searches of the signer stop after this many attempts. */
const attempts = 2 ** 32

/** `SIG`: the bytes of a signature. */
export const signatureSize = 6772

/** Offsets in a signing key. */
const sk = { b: 104, kept: 105, p: 32, prf: 52, root: 84, s: 0 } as const

/** Address types. */
const types = {
  chain: 0,
  encoding: 7,
  forsPrf: 6,
  forsRoots: 4,
  forsTree: 3,
  keys: 9,
  surrogate: 8,
  tree: 2,
  wotsPk: 1,
  wotsPrf: 5,
} as const

/** `TAG`. */
const tag = /*#__PURE__*/ new TextEncoder().encode('leanSPHINCS')

/** `FRAME`: `0x00 ‖ len(CONTEXT) ‖ CONTEXT`. */
const frame = /*#__PURE__*/ new TextEncoder().encode(
  '\x00\x12leanSPHINCS:160-v1',
)

/**
 * The public parameter, the seed and scratch space: `buf` holds `P ‖ address
 * ‖ x` for `th` and `secrets`, `ends` holds `P ‖ address ‖ chain ends`.
 */
type Context = {
  buf: Uint8Array
  digest: Uint8Array
  ends: Uint8Array
  P: Uint8Array
  S: Uint8Array
  state: Uint8Array
  words: Uint32Array
}

function context(P: Uint8Array, S: Uint8Array): Context {
  const buf = new Uint8Array(head + v * n)
  buf.set(P)
  const ends = new Uint8Array(head + v * n)
  ends.set(P)
  const words = new Uint32Array(50)
  return {
    buf,
    digest: new Uint8Array(32),
    ends,
    P,
    S,
    state: new Uint8Array(words.buffer),
    words,
  }
}

/** Keccak-f[1600] round constants, low and high halves interleaved. */
const roundConstants = /*#__PURE__*/ new Uint32Array([
  0x00000001, 0x00000000, 0x00008082, 0x00000000, 0x0000808a, 0x80000000,
  0x80008000, 0x80000000, 0x0000808b, 0x00000000, 0x80000001, 0x00000000,
  0x80008081, 0x80000000, 0x00008009, 0x80000000, 0x0000008a, 0x00000000,
  0x00000088, 0x00000000, 0x80008009, 0x00000000, 0x8000000a, 0x00000000,
  0x8000808b, 0x00000000, 0x0000008b, 0x80000000, 0x00008089, 0x80000000,
  0x00008003, 0x80000000, 0x00008002, 0x80000000, 0x00000080, 0x80000000,
  0x0000800a, 0x00000000, 0x8000000a, 0x80000000, 0x80008081, 0x80000000,
  0x00008080, 0x80000000, 0x80000001, 0x00000000, 0x80008008, 0x80000000,
])

/**
 * Keccak-f[1600] on 25 lanes, each as its low then high 32 bits.
 *
 * @internal
 */
function keccakF1600(s: Uint32Array): void {
  let l0 = s[0]!,
    h0 = s[1]!
  let l1 = s[2]!,
    h1 = s[3]!
  let l2 = s[4]!,
    h2 = s[5]!
  let l3 = s[6]!,
    h3 = s[7]!
  let l4 = s[8]!,
    h4 = s[9]!
  let l5 = s[10]!,
    h5 = s[11]!
  let l6 = s[12]!,
    h6 = s[13]!
  let l7 = s[14]!,
    h7 = s[15]!
  let l8 = s[16]!,
    h8 = s[17]!
  let l9 = s[18]!,
    h9 = s[19]!
  let l10 = s[20]!,
    h10 = s[21]!
  let l11 = s[22]!,
    h11 = s[23]!
  let l12 = s[24]!,
    h12 = s[25]!
  let l13 = s[26]!,
    h13 = s[27]!
  let l14 = s[28]!,
    h14 = s[29]!
  let l15 = s[30]!,
    h15 = s[31]!
  let l16 = s[32]!,
    h16 = s[33]!
  let l17 = s[34]!,
    h17 = s[35]!
  let l18 = s[36]!,
    h18 = s[37]!
  let l19 = s[38]!,
    h19 = s[39]!
  let l20 = s[40]!,
    h20 = s[41]!
  let l21 = s[42]!,
    h21 = s[43]!
  let l22 = s[44]!,
    h22 = s[45]!
  let l23 = s[46]!,
    h23 = s[47]!
  let l24 = s[48]!,
    h24 = s[49]!
  for (let r = 0; r < 48; r += 2) {
    const cl0 = l0 ^ l5 ^ l10 ^ l15 ^ l20
    const ch0 = h0 ^ h5 ^ h10 ^ h15 ^ h20
    const cl1 = l1 ^ l6 ^ l11 ^ l16 ^ l21
    const ch1 = h1 ^ h6 ^ h11 ^ h16 ^ h21
    const cl2 = l2 ^ l7 ^ l12 ^ l17 ^ l22
    const ch2 = h2 ^ h7 ^ h12 ^ h17 ^ h22
    const cl3 = l3 ^ l8 ^ l13 ^ l18 ^ l23
    const ch3 = h3 ^ h8 ^ h13 ^ h18 ^ h23
    const cl4 = l4 ^ l9 ^ l14 ^ l19 ^ l24
    const ch4 = h4 ^ h9 ^ h14 ^ h19 ^ h24
    const dl0 = cl4 ^ ((cl1 << 1) | (ch1 >>> 31))
    const dh0 = ch4 ^ ((ch1 << 1) | (cl1 >>> 31))
    const dl1 = cl0 ^ ((cl2 << 1) | (ch2 >>> 31))
    const dh1 = ch0 ^ ((ch2 << 1) | (cl2 >>> 31))
    const dl2 = cl1 ^ ((cl3 << 1) | (ch3 >>> 31))
    const dh2 = ch1 ^ ((ch3 << 1) | (cl3 >>> 31))
    const dl3 = cl2 ^ ((cl4 << 1) | (ch4 >>> 31))
    const dh3 = ch2 ^ ((ch4 << 1) | (cl4 >>> 31))
    const dl4 = cl3 ^ ((cl0 << 1) | (ch0 >>> 31))
    const dh4 = ch3 ^ ((ch0 << 1) | (cl0 >>> 31))
    const al0 = l0 ^ dl0,
      ah0 = h0 ^ dh0
    const bl0 = al0,
      bh0 = ah0
    const al1 = l6 ^ dl1,
      ah1 = h6 ^ dh1
    const bl1 = (ah1 << 12) | (al1 >>> 20)
    const bh1 = (al1 << 12) | (ah1 >>> 20)
    const al2 = l12 ^ dl2,
      ah2 = h12 ^ dh2
    const bl2 = (ah2 << 11) | (al2 >>> 21)
    const bh2 = (al2 << 11) | (ah2 >>> 21)
    const al3 = l18 ^ dl3,
      ah3 = h18 ^ dh3
    const bl3 = (al3 << 21) | (ah3 >>> 11)
    const bh3 = (ah3 << 21) | (al3 >>> 11)
    const al4 = l24 ^ dl4,
      ah4 = h24 ^ dh4
    const bl4 = (al4 << 14) | (ah4 >>> 18)
    const bh4 = (ah4 << 14) | (al4 >>> 18)
    const al5 = l3 ^ dl3,
      ah5 = h3 ^ dh3
    const bl5 = (al5 << 28) | (ah5 >>> 4)
    const bh5 = (ah5 << 28) | (al5 >>> 4)
    const al6 = l9 ^ dl4,
      ah6 = h9 ^ dh4
    const bl6 = (al6 << 20) | (ah6 >>> 12)
    const bh6 = (ah6 << 20) | (al6 >>> 12)
    const al7 = l10 ^ dl0,
      ah7 = h10 ^ dh0
    const bl7 = (al7 << 3) | (ah7 >>> 29)
    const bh7 = (ah7 << 3) | (al7 >>> 29)
    const al8 = l16 ^ dl1,
      ah8 = h16 ^ dh1
    const bl8 = (ah8 << 13) | (al8 >>> 19)
    const bh8 = (al8 << 13) | (ah8 >>> 19)
    const al9 = l22 ^ dl2,
      ah9 = h22 ^ dh2
    const bl9 = (ah9 << 29) | (al9 >>> 3)
    const bh9 = (al9 << 29) | (ah9 >>> 3)
    const al10 = l1 ^ dl1,
      ah10 = h1 ^ dh1
    const bl10 = (al10 << 1) | (ah10 >>> 31)
    const bh10 = (ah10 << 1) | (al10 >>> 31)
    const al11 = l7 ^ dl2,
      ah11 = h7 ^ dh2
    const bl11 = (al11 << 6) | (ah11 >>> 26)
    const bh11 = (ah11 << 6) | (al11 >>> 26)
    const al12 = l13 ^ dl3,
      ah12 = h13 ^ dh3
    const bl12 = (al12 << 25) | (ah12 >>> 7)
    const bh12 = (ah12 << 25) | (al12 >>> 7)
    const al13 = l19 ^ dl4,
      ah13 = h19 ^ dh4
    const bl13 = (al13 << 8) | (ah13 >>> 24)
    const bh13 = (ah13 << 8) | (al13 >>> 24)
    const al14 = l20 ^ dl0,
      ah14 = h20 ^ dh0
    const bl14 = (al14 << 18) | (ah14 >>> 14)
    const bh14 = (ah14 << 18) | (al14 >>> 14)
    const al15 = l4 ^ dl4,
      ah15 = h4 ^ dh4
    const bl15 = (al15 << 27) | (ah15 >>> 5)
    const bh15 = (ah15 << 27) | (al15 >>> 5)
    const al16 = l5 ^ dl0,
      ah16 = h5 ^ dh0
    const bl16 = (ah16 << 4) | (al16 >>> 28)
    const bh16 = (al16 << 4) | (ah16 >>> 28)
    const al17 = l11 ^ dl1,
      ah17 = h11 ^ dh1
    const bl17 = (al17 << 10) | (ah17 >>> 22)
    const bh17 = (ah17 << 10) | (al17 >>> 22)
    const al18 = l17 ^ dl2,
      ah18 = h17 ^ dh2
    const bl18 = (al18 << 15) | (ah18 >>> 17)
    const bh18 = (ah18 << 15) | (al18 >>> 17)
    const al19 = l23 ^ dl3,
      ah19 = h23 ^ dh3
    const bl19 = (ah19 << 24) | (al19 >>> 8)
    const bh19 = (al19 << 24) | (ah19 >>> 8)
    const al20 = l2 ^ dl2,
      ah20 = h2 ^ dh2
    const bl20 = (ah20 << 30) | (al20 >>> 2)
    const bh20 = (al20 << 30) | (ah20 >>> 2)
    const al21 = l8 ^ dl3,
      ah21 = h8 ^ dh3
    const bl21 = (ah21 << 23) | (al21 >>> 9)
    const bh21 = (al21 << 23) | (ah21 >>> 9)
    const al22 = l14 ^ dl4,
      ah22 = h14 ^ dh4
    const bl22 = (ah22 << 7) | (al22 >>> 25)
    const bh22 = (al22 << 7) | (ah22 >>> 25)
    const al23 = l15 ^ dl0,
      ah23 = h15 ^ dh0
    const bl23 = (ah23 << 9) | (al23 >>> 23)
    const bh23 = (al23 << 9) | (ah23 >>> 23)
    const al24 = l21 ^ dl1,
      ah24 = h21 ^ dh1
    const bl24 = (al24 << 2) | (ah24 >>> 30)
    const bh24 = (ah24 << 2) | (al24 >>> 30)
    l0 = bl0 ^ (~bl1 & bl2)
    h0 = bh0 ^ (~bh1 & bh2)
    l1 = bl1 ^ (~bl2 & bl3)
    h1 = bh1 ^ (~bh2 & bh3)
    l2 = bl2 ^ (~bl3 & bl4)
    h2 = bh2 ^ (~bh3 & bh4)
    l3 = bl3 ^ (~bl4 & bl0)
    h3 = bh3 ^ (~bh4 & bh0)
    l4 = bl4 ^ (~bl0 & bl1)
    h4 = bh4 ^ (~bh0 & bh1)
    l5 = bl5 ^ (~bl6 & bl7)
    h5 = bh5 ^ (~bh6 & bh7)
    l6 = bl6 ^ (~bl7 & bl8)
    h6 = bh6 ^ (~bh7 & bh8)
    l7 = bl7 ^ (~bl8 & bl9)
    h7 = bh7 ^ (~bh8 & bh9)
    l8 = bl8 ^ (~bl9 & bl5)
    h8 = bh8 ^ (~bh9 & bh5)
    l9 = bl9 ^ (~bl5 & bl6)
    h9 = bh9 ^ (~bh5 & bh6)
    l10 = bl10 ^ (~bl11 & bl12)
    h10 = bh10 ^ (~bh11 & bh12)
    l11 = bl11 ^ (~bl12 & bl13)
    h11 = bh11 ^ (~bh12 & bh13)
    l12 = bl12 ^ (~bl13 & bl14)
    h12 = bh12 ^ (~bh13 & bh14)
    l13 = bl13 ^ (~bl14 & bl10)
    h13 = bh13 ^ (~bh14 & bh10)
    l14 = bl14 ^ (~bl10 & bl11)
    h14 = bh14 ^ (~bh10 & bh11)
    l15 = bl15 ^ (~bl16 & bl17)
    h15 = bh15 ^ (~bh16 & bh17)
    l16 = bl16 ^ (~bl17 & bl18)
    h16 = bh16 ^ (~bh17 & bh18)
    l17 = bl17 ^ (~bl18 & bl19)
    h17 = bh17 ^ (~bh18 & bh19)
    l18 = bl18 ^ (~bl19 & bl15)
    h18 = bh18 ^ (~bh19 & bh15)
    l19 = bl19 ^ (~bl15 & bl16)
    h19 = bh19 ^ (~bh15 & bh16)
    l20 = bl20 ^ (~bl21 & bl22)
    h20 = bh20 ^ (~bh21 & bh22)
    l21 = bl21 ^ (~bl22 & bl23)
    h21 = bh21 ^ (~bh22 & bh23)
    l22 = bl22 ^ (~bl23 & bl24)
    h22 = bh22 ^ (~bh23 & bh24)
    l23 = bl23 ^ (~bl24 & bl20)
    h23 = bh23 ^ (~bh24 & bh20)
    l24 = bl24 ^ (~bl20 & bl21)
    h24 = bh24 ^ (~bh20 & bh21)
    l0 ^= roundConstants[r]!
    h0 ^= roundConstants[r + 1]!
  }
  s[0] = l0
  s[1] = h0
  s[2] = l1
  s[3] = h1
  s[4] = l2
  s[5] = h2
  s[6] = l3
  s[7] = h3
  s[8] = l4
  s[9] = h4
  s[10] = l5
  s[11] = h5
  s[12] = l6
  s[13] = h6
  s[14] = l7
  s[15] = h7
  s[16] = l8
  s[17] = h8
  s[18] = l9
  s[19] = h9
  s[20] = l10
  s[21] = h10
  s[22] = l11
  s[23] = h11
  s[24] = l12
  s[25] = h12
  s[26] = l13
  s[27] = h13
  s[28] = l14
  s[29] = h14
  s[30] = l15
  s[31] = h15
  s[32] = l16
  s[33] = h16
  s[34] = l17
  s[35] = h17
  s[36] = l18
  s[37] = h18
  s[38] = l19
  s[39] = h19
  s[40] = l20
  s[41] = h20
  s[42] = l21
  s[43] = h21
  s[44] = l22
  s[45] = h22
  s[46] = l23
  s[47] = h23
  s[48] = l24
  s[49] = h24
}

function permute(ctx: Context): void {
  swap32IfBE(ctx.words)
  keccakF1600(ctx.words)
  swap32IfBE(ctx.words)
}

/**
 * Keccak-256 (`pad` 0x01) or SHAKE256 (`pad` 0x1f) of `input[0..len)`, read to
 * `outLen` bytes at `out[offset]`.
 *
 * @internal
 */
function sponge(
  ctx: Context,
  input: Uint8Array,
  len: number,
  pad: number,
  out: Uint8Array,
  offset: number,
  outLen: number,
): void {
  const { state } = ctx
  state.fill(0)
  let i = 0
  for (; len - i >= rate; i += rate) {
    for (let j = 0; j < rate; j++) state[j]! ^= input[i + j] as number
    permute(ctx)
  }
  for (let j = 0; i + j < len; j++) state[j]! ^= input[i + j] as number
  state[len - i]! ^= pad
  state[rate - 1]! ^= 0x80
  for (;;) {
    permute(ctx)
    const take = Math.min(outLen, rate)
    out.set(state.subarray(0, take), offset)
    offset += take
    outLen -= take
    if (outLen === 0) break
  }
}

function be32(out: Uint8Array, offset: number, x: number): void {
  out[offset] = x >>> 24
  out[offset + 1] = x >>> 16
  out[offset + 2] = x >>> 8
  out[offset + 3] = x
}

/**
 * `adrs`, written at `out[offset]`. `tree` is below `2^53`.
 *
 * @internal
 */
function adrs(
  out: Uint8Array,
  offset: number,
  layer: number,
  tree: number,
  typ: number,
  keypair = 0,
  word2 = 0,
  word3 = 0,
): void {
  out[offset] = layer
  be32(out, offset + 1, Math.floor(tree / 2 ** 32))
  be32(out, offset + 5, tree >>> 0)
  out[offset + 9] = typ
  be32(out, offset + 10, keypair)
  be32(out, offset + 14, word2)
  be32(out, offset + 18, word3)
}

/**
 * `th` under the address in `ctx.buf`, of `x[xOffset..+len)`.
 *
 * @internal
 */
function th(
  ctx: Context,
  x: Uint8Array,
  xOffset: number,
  len: number,
  out: Uint8Array,
  offset: number,
): void {
  ctx.buf.set(x.subarray(xOffset, xOffset + len), head)
  sponge(ctx, ctx.buf, head + len, 0x01, ctx.digest, 0, 32)
  out.set(ctx.digest.subarray(0, n), offset)
}

/**
 * `secrets` under the address in `ctx.buf`.
 *
 * @internal
 */
function secrets(
  ctx: Context,
  count: number,
  out: Uint8Array,
  offset: number,
): void {
  ctx.buf.set(ctx.S, head)
  sponge(ctx, ctx.buf, head + 32, 0x1f, out, offset, count * n)
  ctx.buf.fill(0, head, head + 32)
}

/**
 * `merkle`: fills the levels above the `2^height` leaves at the start of
 * `levels`, each level right after the one below. The node at height `z`,
 * index `i` hashes under `adrs(layer, tree, typ, keypair, z, (c << (height -
 * z)) + i)`: `treeNode` for TREE and `forsNode` for FORS_TREE.
 *
 * @internal
 */
function merkle(
  ctx: Context,
  layer: number,
  tree: number,
  typ: number,
  keypair: number,
  c: number,
  height: number,
  levels: Uint8Array,
): void {
  let low = 0
  for (let z = 1; z <= height; z++) {
    const width = 2 ** (height - z)
    const high = low + 2 * width * n
    for (let i = 0; i < width; i++) {
      adrs(ctx.buf, n, layer, tree, typ, keypair, z, c * 2 ** (height - z) + i)
      th(ctx, levels, low + 2 * i * n, 2 * n, levels, high + i * n)
    }
    low = high
  }
}

/**
 * `wotsPk` of `(layer, tree, leaf)`.
 *
 * @internal
 */
function wotsPk(
  ctx: Context,
  layer: number,
  tree: number,
  leaf: number,
  out: Uint8Array,
  offset: number,
): void {
  const { ends } = ctx
  adrs(ctx.buf, n, layer, tree, types.wotsPrf, leaf)
  secrets(ctx, v, ends, head)
  for (let i = 0; i < v; i++)
    for (let j = 0; j < 15; j++) {
      adrs(ctx.buf, n, layer, tree, types.chain, leaf, i, j)
      th(ctx, ends, head + i * n, n, ends, head + i * n)
    }
  adrs(ends, n, layer, tree, types.wotsPk, leaf)
  sponge(ctx, ends, ends.length, 0x01, ctx.digest, 0, 32)
  out.set(ctx.digest.subarray(0, n), offset)
  ends.fill(0, head)
}

/**
 * The levels of the tree of `wotsPk` leaves at `(layer, tree)`.
 *
 * @internal
 */
function wotsTree(
  ctx: Context,
  layer: number,
  tree: number,
  height: number,
  levels: Uint8Array,
): void {
  for (let j = 0; j < 2 ** height; j++)
    wotsPk(ctx, layer, tree, j, levels, j * n)
  merkle(ctx, layer, tree, types.tree, 0, 0, height, levels)
}

/**
 * Digit `i` of `digits`: nibble `i` of the hash, most significant first.
 *
 * @internal
 */
function digit(h: Uint8Array, i: number): number {
  return i % 2 ? h[i >> 1]! & 15 : h[i >> 1]! >> 4
}

/**
 * `digits` of `M` and the counter `buf[62..66)` into `ctx.digest`; returns their sum.
 *
 * @internal
 */
function digitSum(ctx: Context, buf: Uint8Array): number {
  sponge(ctx, buf, head + n + 4, 0x01, ctx.digest, 0, 32)
  let sum = 0
  for (let i = 0; i < v; i++) sum += digit(ctx.digest, i)
  return sum
}

/**
 * `P ‖ adrs(ENCODING) ‖ M`, with room for the counter.
 *
 * @internal
 */
function encodingInput(
  ctx: Context,
  layer: number,
  tree: number,
  leaf: number,
  M: Uint8Array,
): Uint8Array {
  const buf = new Uint8Array(head + n + 4)
  buf.set(ctx.P)
  adrs(buf, n, layer, tree, types.encoding, leaf)
  buf.set(M, head)
  return buf
}

/**
 * `wotsSign` of `M` at `out[offset]`; `false` when no counter works.
 *
 * @internal
 */
function wotsSign(
  ctx: Context,
  layer: number,
  tree: number,
  leaf: number,
  M: Uint8Array,
  out: Uint8Array,
  offset: number,
): boolean {
  const buf = encodingInput(ctx, layer, tree, leaf, M)
  let c = 0
  for (; c < attempts; c++) {
    be32(buf, head + n, c)
    if (digitSum(ctx, buf) === t) break
  }
  if (c === attempts) return false
  const x = ctx.digest.slice()
  be32(out, offset, c)
  adrs(ctx.buf, n, layer, tree, types.wotsPrf, leaf)
  secrets(ctx, v, out, offset + 4)
  for (let i = 0; i < v; i++)
    for (let j = 0; j < digit(x, i); j++) {
      adrs(ctx.buf, n, layer, tree, types.chain, leaf, i, j)
      th(ctx, out, offset + 4 + i * n, n, out, offset + 4 + i * n)
    }
  return true
}

/**
 * `wotsPkFromSig`: `undefined` when the digits do not sum to `T`.
 *
 * @internal
 */
function wotsPkFromSig(
  ctx: Context,
  layer: number,
  tree: number,
  leaf: number,
  M: Uint8Array,
  sig: Uint8Array,
  offset: number,
): Uint8Array | undefined {
  const buf = encodingInput(ctx, layer, tree, leaf, M)
  buf.set(sig.subarray(offset, offset + 4), head + n)
  if (digitSum(ctx, buf) !== t) return undefined
  const x = ctx.digest.slice()
  const { ends } = ctx
  ends.set(sig.subarray(offset + 4, offset + wotsSize), head)
  for (let i = 0; i < v; i++)
    for (let j = digit(x, i); j < 15; j++) {
      adrs(ctx.buf, n, layer, tree, types.chain, leaf, i, j)
      th(ctx, ends, head + i * n, n, ends, head + i * n)
    }
  adrs(ends, n, layer, tree, types.wotsPk, leaf)
  const pk = new Uint8Array(n)
  sponge(ctx, ends, ends.length, 0x01, ctx.digest, 0, 32)
  pk.set(ctx.digest.subarray(0, n))
  return pk
}

/**
 * `climb` with the node addresses of `merkle`, in place on `value`.
 *
 * @internal
 */
function climb(
  ctx: Context,
  layer: number,
  tree: number,
  typ: number,
  keypair: number,
  c: number,
  height: number,
  value: Uint8Array,
  index: number,
  path: Uint8Array,
  offset: number,
): void {
  const pair = new Uint8Array(2 * n)
  for (let z = 0; z < height; z++) {
    const sibling = path.subarray(offset + z * n, offset + (z + 1) * n)
    if (Math.floor(index / 2 ** z) % 2) {
      pair.set(sibling)
      pair.set(value, n)
    } else {
      pair.set(value)
      pair.set(sibling, n)
    }
    adrs(
      ctx.buf,
      n,
      layer,
      tree,
      typ,
      keypair,
      z + 1,
      c * 2 ** (height - z - 1) + Math.floor(index / 2 ** (z + 1)),
    )
    th(ctx, pair, 0, 2 * n, value, 0)
  }
}

/**
 * Writes the authentication path of `leaf` from `levels` of `height`.
 *
 * @internal
 */
function writePath(
  levels: Uint8Array,
  levelsOffset: number,
  height: number,
  leaf: number,
  out: Uint8Array,
  offset: number,
): void {
  let low = levelsOffset
  for (let z = 0; z < height; z++) {
    const j = (leaf >>> z) ^ 1
    out.set(levels.subarray(low + j * n, low + (j + 1) * n), offset + z * n)
    low += 2 ** (height - z) * n
  }
}

/**
 * `digest`: the hypertree index and the `K` FORS indices.
 *
 * @internal
 */
function digest(
  ctx: Context,
  R: Uint8Array,
  root: Uint8Array,
  m: Uint8Array,
): { index: number; indices: number[] } {
  const input = new Uint8Array(3 * n + frame.length + m.length)
  input.set(R)
  input.set(ctx.P, n)
  input.set(root, 2 * n)
  input.set(frame, 3 * n)
  input.set(m, 3 * n + frame.length)
  const d = new Uint8Array(32)
  sponge(ctx, input, input.length, 0x01, d, 0, 32)
  const indices: number[] = []
  for (let c = 0; c < k; c++) {
    const bit = a * c
    const byte = bit >>> 3
    const w = (d[byte]! << 16) | (d[byte + 1]! << 8) | d[byte + 2]!
    indices.push((w >>> (24 - a - (bit % 8))) & (2 ** a - 1))
  }
  return { index: hypertreeIndex(d), indices }
}

/**
 * The 30-bit hypertree index from bytes 22 to 26 of a digest.
 *
 * @internal
 */
function hypertreeIndex(d: Uint8Array): number {
  return (
    (((d[22]! & 1) << 24) | (d[23]! << 16) | (d[24]! << 8) | d[25]!) * 32 +
    (d[26]! & 31)
  )
}

/**
 * The size of the signing key of profile `b`.
 *
 * @internal
 */
export function signingKeySize(b: number): number {
  return sk.kept + (2 ** (b + 1) - 1) * n + (topHeight - b) * n
}

const getSigningKeyDefault: Primitives['getSigningKey'] = (
  privateKey,
  options,
) => {
  const { b } = options
  // One read of the caller's bytes, which another thread can change when they
  // live in shared memory. A copy, unlike `Buffer#slice`, which is a view.
  const seed = new Uint8Array(privateKey)
  const key = new Uint8Array(signingKeySize(b))
  // `keygen`: P and prf from SHAKE256 of TAG ‖ 8 zero bytes ‖ b ‖ adrs(KEYS) ‖ S.
  const input = new Uint8Array(head + 32)
  input.set(tag)
  input[n - 1] = b
  adrs(input, n, 0, 0, types.keys)
  input.set(seed, head)
  const ctx = context(new Uint8Array(n), seed)
  sponge(ctx, input, head + 32, 0x1f, key, sk.p, n + 32)
  input.fill(0)
  key.set(seed, sk.s)
  key[sk.b] = b
  ctx.P.set(key.subarray(sk.p, sk.p + n))
  ctx.buf.set(ctx.P)
  ctx.ends.set(ctx.P)
  const kept = key.subarray(sk.kept, sk.kept + (2 ** (b + 1) - 1) * n)
  wotsTree(ctx, 2, 0, b, kept)
  const surrogates = sk.kept + kept.length
  adrs(ctx.buf, n, 2, 0, types.surrogate)
  if (b < topHeight) secrets(ctx, topHeight - b, key, surrogates)
  const root = kept.slice(kept.length - n)
  const pair = new Uint8Array(2 * n)
  for (let j = 0; j < topHeight - b; j++) {
    pair.set(root)
    pair.set(key.subarray(surrogates + j * n, surrogates + (j + 1) * n), n)
    adrs(ctx.buf, n, 2, 0, types.tree, 0, b + j + 1, 0)
    th(ctx, pair, 0, 2 * n, root, 0)
  }
  key.set(root, sk.root)
  seed.fill(0)
  return key
}

const signDefault: Primitives['sign'] = (m, key) => {
  const S = key.subarray(sk.s, sk.s + 32)
  const P = key.subarray(sk.p, sk.p + n)
  const root = key.subarray(sk.root, sk.root + n)
  const b = key[sk.b]!
  const ctx = context(P, S)

  // `randomizer`: from `keccak256(prf ‖ P ‖ FRAME ‖ m)[..N]` on.
  const first = new Uint8Array(32 + n + frame.length + m.length)
  first.set(key.subarray(sk.prf, sk.prf + 32))
  first.set(P, 32)
  first.set(frame, 32 + n)
  first.set(m, 32 + n + frame.length)
  const R = new Uint8Array(n)
  sponge(ctx, first, first.length, 0x01, ctx.digest, 0, 32)
  first.fill(0)
  R.set(ctx.digest.subarray(0, n))
  let found: { index: number; indices: number[] } | undefined
  for (let i = 0; i < attempts; i++) {
    if (i > 0)
      for (let j = n - 1; j >= 0; j--) {
        R[j] = (R[j]! + 1) & 0xff
        if (R[j] !== 0) break
      }
    const result = digest(ctx, R, root, m)
    if (Math.floor(result.index / 2 ** 10) < 2 ** b) {
      found = result
      break
    }
  }
  if (!found) throw new Errors.BaseError('No randomizer in 2^32 attempts.')
  const { index, indices } = found
  const sig = new Uint8Array(signatureSize)
  sig.set(R)

  // `forsSign` under the bottom leaf `(tree, leaf)`.
  let tree = Math.floor(index / 32)
  let leaf = index % 32
  const levels = new Uint8Array((2 ** (a + 1) - 1) * n)
  const roots = new Uint8Array(k * n)
  let offset = n
  for (let c = 0; c < k; c++) {
    adrs(ctx.buf, n, 0, tree, types.forsPrf, leaf, 0, c * 2 ** a)
    secrets(ctx, 2 ** a, levels, 0)
    const s = indices[c]!
    sig.set(levels.subarray(s * n, (s + 1) * n), offset)
    for (let j = 0; j < 2 ** a; j++) {
      adrs(ctx.buf, n, 0, tree, types.forsTree, leaf, 0, c * 2 ** a + j)
      th(ctx, levels, j * n, n, levels, j * n)
    }
    merkle(ctx, 0, tree, types.forsTree, leaf, c, a, levels)
    writePath(levels, 0, a, s, sig, offset + n)
    roots.set(levels.subarray(levels.length - n), c * n)
    offset += (a + 1) * n
  }
  levels.fill(0)
  const M = new Uint8Array(n)
  adrs(ctx.buf, n, 0, tree, types.forsRoots, leaf)
  th(ctx, roots, 0, k * n, M, 0)

  // `signLayer` of the two lower layers, which rebuild their trees.
  for (let layer = 0; layer < 2; layer++) {
    const e = Math.floor(index / 2 ** (5 * layer))
    tree = Math.floor(e / 32)
    leaf = e % 32
    if (!wotsSign(ctx, layer, tree, leaf, M, sig, offset))
      throw new Errors.BaseError('No WOTS+C counter in 2^32 attempts.')
    wotsTree(ctx, layer, tree, 5, levels)
    writePath(levels, 0, 5, leaf, sig, offset + wotsSize)
    M.set(levels.subarray(62 * n, 63 * n))
    offset += wotsSize + 5 * n
  }

  // The top layer reads the kept levels and the surrogates.
  leaf = Math.floor(index / 2 ** 10)
  if (!wotsSign(ctx, 2, 0, leaf, M, sig, offset))
    throw new Errors.BaseError('No WOTS+C counter in 2^32 attempts.')
  writePath(key, sk.kept, b, leaf, sig, offset + wotsSize)
  const surrogates = sk.kept + (2 ** (b + 1) - 1) * n
  sig.set(
    key.subarray(surrogates, surrogates + (topHeight - b) * n),
    offset + wotsSize + b * n,
  )
  levels.fill(0)
  return sig
}

const verifyDefault: Primitives['verify'] = (sig, m, pk) => {
  const P = pk.subarray(0, n)
  const root = pk.subarray(n)
  const ctx = context(P, new Uint8Array(32))
  const { index, indices } = digest(ctx, sig.subarray(0, n), root, m)
  let tree = Math.floor(index / 32)
  let leaf = index % 32
  const roots = new Uint8Array(k * n)
  let offset = n
  for (let c = 0; c < k; c++) {
    const s = indices[c]!
    const value = new Uint8Array(n)
    adrs(ctx.buf, n, 0, tree, types.forsTree, leaf, 0, c * 2 ** a + s)
    th(ctx, sig, offset, n, value, 0)
    climb(ctx, 0, tree, types.forsTree, leaf, c, a, value, s, sig, offset + n)
    roots.set(value, c * n)
    offset += (a + 1) * n
  }
  let M: Uint8Array | undefined = new Uint8Array(n)
  adrs(ctx.buf, n, 0, tree, types.forsRoots, leaf)
  th(ctx, roots, 0, k * n, M, 0)
  for (const [layer, height] of [5, 5, topHeight].entries()) {
    const e = Math.floor(index / 2 ** (5 * layer))
    tree = Math.floor(e / 2 ** height)
    leaf = e % 2 ** height
    M = wotsPkFromSig(ctx, layer, tree, leaf, M, sig, offset)
    if (!M) return false
    climb(
      ctx,
      layer,
      tree,
      types.tree,
      0,
      0,
      height,
      M,
      leaf,
      sig,
      offset + wotsSize,
    )
    offset += wotsSize + height * n
  }
  let diff = 0
  for (let i = 0; i < n; i++) diff |= M[i]! ^ root[i]!
  return diff === 0
}

export const getSigningKey: Primitives['getSigningKey'] = (
  privateKey,
  options,
) =>
  (overrides.LeanSphincs?.getSigningKey ?? getSigningKeyDefault)(
    privateKey,
    options,
  )

export const sign: Primitives['sign'] = (payload, signingKey) =>
  (overrides.LeanSphincs?.sign ?? signDefault)(payload, signingKey)

export const verify: Primitives['verify'] = (signature, payload, publicKey) =>
  (overrides.LeanSphincs?.verify ?? verifyDefault)(
    signature,
    payload,
    publicKey,
  )
