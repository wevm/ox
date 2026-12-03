/**
 * @module SLH-DSA (FIPS 205) for all twelve pure parameter sets: the hash
 * functions of section 11, WOTS+, XMSS, the hypertree, FORS, and the internal
 * key generation, signing and verification algorithms (18 to 20).
 *
 * The hot path is the tweakable hash `F`, called hundreds of thousands of
 * times per signature. The SHA-2 sets compress the `PK.seed` block once per key
 * and finish each call with one SHA-256 compression into reused buffers; the
 * SHAKE sets absorb each call into one reused Keccak state.
 */
import { SHA256_IV } from '@noble/hashes/_md.js'
import { hmac } from '@noble/hashes/hmac.js'
import { sha256, sha512 } from '@noble/hashes/sha2.js'
import { shake256 } from '@noble/hashes/sha3.js'
import { keccakF } from './keccak.js'

/** Name of an SLH-DSA parameter set (FIPS 205, table 2). */
export type ParameterSet =
  | 'SHA2-128s'
  | 'SHA2-128f'
  | 'SHA2-192s'
  | 'SHA2-192f'
  | 'SHA2-256s'
  | 'SHA2-256f'
  | 'SHAKE-128s'
  | 'SHAKE-128f'
  | 'SHAKE-192s'
  | 'SHAKE-192f'
  | 'SHAKE-256s'
  | 'SHAKE-256f'

/** Values of one parameter set (FIPS 205, table 2). */
export type Parameters = {
  /** Height of each FORS tree. */
  a: number
  /** Number of hypertree layers. */
  d: number
  /** Height of the hypertree. */
  h: number
  /** Height of each XMSS tree. */
  hp: number
  /** Number of FORS trees. */
  k: number
  /** Length of the message digest in bytes. */
  m: number
  /** Security parameter: the length of every hash output in bytes. */
  n: number
  /** Whether the set uses the SHA-2 hash functions (otherwise SHAKE256). */
  sha2: boolean
}

const set = (
  n: number,
  h: number,
  d: number,
  a: number,
  k: number,
  m: number,
  sha2: boolean,
): Parameters => ({ a, d, h, hp: h / d, k, m, n, sha2 })

/** The twelve parameter sets of FIPS 205, table 2. */
export const parameters: { readonly [name in ParameterSet]: Parameters } = {
  'SHA2-128s': /*#__PURE__*/ set(16, 63, 7, 12, 14, 30, true),
  'SHA2-128f': /*#__PURE__*/ set(16, 66, 22, 6, 33, 34, true),
  'SHA2-192s': /*#__PURE__*/ set(24, 63, 7, 14, 17, 39, true),
  'SHA2-192f': /*#__PURE__*/ set(24, 66, 22, 8, 33, 42, true),
  'SHA2-256s': /*#__PURE__*/ set(32, 64, 8, 14, 22, 47, true),
  'SHA2-256f': /*#__PURE__*/ set(32, 68, 17, 9, 35, 49, true),
  'SHAKE-128s': /*#__PURE__*/ set(16, 63, 7, 12, 14, 30, false),
  'SHAKE-128f': /*#__PURE__*/ set(16, 66, 22, 6, 33, 34, false),
  'SHAKE-192s': /*#__PURE__*/ set(24, 63, 7, 14, 17, 39, false),
  'SHAKE-192f': /*#__PURE__*/ set(24, 66, 22, 8, 33, 42, false),
  'SHAKE-256s': /*#__PURE__*/ set(32, 64, 8, 14, 22, 47, false),
  'SHAKE-256f': /*#__PURE__*/ set(32, 68, 17, 9, 35, 49, false),
}

/** Length of a signature in bytes (FIPS 205, table 2). */
export function signatureSize(p: Parameters): number {
  const { a, d, h, k, n } = p
  return n * (1 + k * (1 + a) + h + d * (2 * n + 3))
}

/** Algorithm 18, `slh_keygen_internal`. */
export function keygen(
  p: Parameters,
  seed: Uint8Array,
): { privateKey: Uint8Array; publicKey: Uint8Array } {
  const { d, hp, n } = p
  const pkSeed = seed.subarray(2 * n, 3 * n)
  const scheme = create(p, pkSeed, seed.subarray(0, n))
  const privateKey = new Uint8Array(4 * n)
  privateKey.set(seed.subarray(0, 3 * n))
  const adrs = new Uint8Array(32)
  setWord(adrs, 0, d - 1)
  scheme.xmssNode(adrs, 0, hp, privateKey.subarray(3 * n))
  return { privateKey, publicKey: privateKey.slice(2 * n) }
}

/** Algorithm 19, `slh_sign_internal`. */
export function sign(
  p: Parameters,
  message: Uint8Array,
  privateKey: Uint8Array,
  random: Uint8Array,
): Uint8Array {
  const { a, k, n } = p
  const skSeed = privateKey.subarray(0, n)
  const skPrf = privateKey.subarray(n, 2 * n)
  const pkSeed = privateKey.subarray(2 * n, 3 * n)
  const pkRoot = privateKey.subarray(3 * n, 4 * n)
  const signature = new Uint8Array(signatureSize(p))
  const r = prfMsg(p, skPrf, random, message)
  signature.set(r)
  const { md, tree, leaf } = digest(p, hMsg(p, r, pkSeed, pkRoot, message))
  const scheme = create(p, pkSeed, skSeed)
  const adrs = new Uint8Array(32)
  setTree(adrs, tree)
  setTypeAndClear(adrs, forsTree)
  setWord(adrs, 20, leaf)
  const forsEnd = n + k * (1 + a) * n
  const fors = signature.subarray(n, forsEnd)
  scheme.forsSign(md, adrs, fors)
  const forsPublicKey = new Uint8Array(n)
  scheme.forsPublicKey(fors, md, adrs, forsPublicKey)
  scheme.htSign(forsPublicKey, tree, leaf, signature.subarray(forsEnd))
  return signature
}

/** Algorithm 20, `slh_verify_internal`. */
export function verify(
  p: Parameters,
  message: Uint8Array,
  signature: Uint8Array,
  publicKey: Uint8Array,
): boolean {
  const { a, k, n } = p
  if (signature.length !== signatureSize(p)) return false
  if (publicKey.length !== 2 * n) return false
  const pkSeed = publicKey.subarray(0, n)
  const pkRoot = publicKey.subarray(n)
  const r = signature.subarray(0, n)
  const { md, tree, leaf } = digest(p, hMsg(p, r, pkSeed, pkRoot, message))
  const scheme = create(p, pkSeed)
  const adrs = new Uint8Array(32)
  setTree(adrs, tree)
  setTypeAndClear(adrs, forsTree)
  setWord(adrs, 20, leaf)
  const forsEnd = n + k * (1 + a) * n
  const forsPublicKey = new Uint8Array(n)
  scheme.forsPublicKey(signature.subarray(n, forsEnd), md, adrs, forsPublicKey)
  return scheme.htVerify(
    forsPublicKey,
    signature.subarray(forsEnd),
    tree,
    leaf,
    pkRoot,
  )
}

/** Address types (FIPS 205, section 4.2). */
const wotsHash = 0
const wotsPk = 1
const treeType = 2
const forsTree = 3
const forsRoots = 4
const wotsPrf = 5
const forsPrf = 6

function setWord(adrs: Uint8Array, offset: number, value: number) {
  adrs[offset] = value >>> 24
  adrs[offset + 1] = value >>> 16
  adrs[offset + 2] = value >>> 8
  adrs[offset + 3] = value
}

function setTree(adrs: Uint8Array, tree: bigint) {
  setWord(adrs, 8, Number(tree >> 32n))
  setWord(adrs, 12, Number(tree & 0xffffffffn))
}

function setTypeAndClear(adrs: Uint8Array, type: number) {
  setWord(adrs, 16, type)
  adrs.fill(0, 20)
}

/** Algorithm 4, `base_2b`. */
function base2b(x: Uint8Array, b: number, length: number): Uint16Array {
  const out = new Uint16Array(length)
  let offset = 0
  let bits = 0
  let total = 0
  for (let i = 0; i < length; i++) {
    while (bits < b) {
      total = (total << 8) | x[offset++]!
      bits += 8
    }
    bits -= b
    out[i] = (total >>> bits) & ((1 << b) - 1)
    total &= (1 << bits) - 1
  }
  return out
}

/** Splits `H_msg`'s output into the FORS message and the two indices (Algorithm 19, lines 7 to 12). */
function digest(p: Parameters, value: Uint8Array) {
  const { a, h, hp, k } = p
  const mdLength = Math.ceil((k * a) / 8)
  const treeLength = Math.ceil((h - hp) / 8)
  const leafLength = Math.ceil(hp / 8)
  let tree = 0n
  for (let i = mdLength; i < mdLength + treeLength; i++)
    tree = (tree << 8n) | BigInt(value[i]!)
  let leaf = 0
  for (
    let i = mdLength + treeLength;
    i < mdLength + treeLength + leafLength;
    i++
  )
    leaf = leaf * 256 + value[i]!
  return {
    leaf: leaf % 2 ** hp,
    md: value.subarray(0, mdLength),
    tree: tree & ((1n << BigInt(h - hp)) - 1n),
  }
}

/** `PRF_msg` (FIPS 205, sections 11.1 and 11.2). */
function prfMsg(
  p: Parameters,
  skPrf: Uint8Array,
  random: Uint8Array,
  message: Uint8Array,
): Uint8Array {
  const { n } = p
  if (!p.sha2)
    return shake256
      .create({ dkLen: n })
      .update(skPrf)
      .update(random)
      .update(message)
      .digest()
  return hmac
    .create(n === 16 ? sha256 : sha512, skPrf)
    .update(random)
    .update(message)
    .digest()
    .subarray(0, n)
}

/** `H_msg` (FIPS 205, sections 11.1 and 11.2), with MGF1 for the SHA-2 sets. */
function hMsg(
  p: Parameters,
  r: Uint8Array,
  pkSeed: Uint8Array,
  pkRoot: Uint8Array,
  message: Uint8Array,
): Uint8Array {
  const { m, n } = p
  if (!p.sha2)
    return shake256
      .create({ dkLen: m })
      .update(r)
      .update(pkSeed)
      .update(pkRoot)
      .update(message)
      .digest()
  const hash = n === 16 ? sha256 : sha512
  const inner = hash
    .create()
    .update(r)
    .update(pkSeed)
    .update(pkRoot)
    .update(message)
    .digest()
  const out = new Uint8Array(m)
  const counter = new Uint8Array(4)
  for (let offset = 0, i = 0; offset < m; offset += hash.outputLen, i++) {
    setWord(counter, 0, i)
    const block = hash
      .create()
      .update(r)
      .update(pkSeed)
      .update(inner)
      .update(counter)
      .digest()
    out.set(block.subarray(0, Math.min(hash.outputLen, m - offset)), offset)
  }
  return out
}

/** A tweakable hash: writes the `n`-byte hash of `input` under `adrs` to `out`, which may alias `input`. */
type Tweak = (adrs: Uint8Array, input: Uint8Array, out: Uint8Array) => void

/**
 * Hashes `PK.seed ‖ ADRS ‖ input` with SHAKE256 (FIPS 205, section 11.1).
 * Every part is a whole number of 32-bit words (`n` is 16, 24 or 32), so the
 * sponge absorbs a word at a time.
 */
function shakeTweak(pkSeed: Uint8Array): Tweak {
  const n = pkSeed.length
  const s = new Uint32Array(50)
  let pos = 0
  const absorb = (bytes: Uint8Array) => {
    for (let i = 0; i < bytes.length; i += 4) {
      s[pos]! ^=
        bytes[i]! |
        (bytes[i + 1]! << 8) |
        (bytes[i + 2]! << 16) |
        (bytes[i + 3]! << 24)
      if (++pos === 34) {
        keccakF(s)
        pos = 0
      }
    }
  }
  return (adrs, input, out) => {
    s.fill(0)
    pos = 0
    absorb(pkSeed)
    absorb(adrs)
    absorb(input)
    s[pos]! ^= 0x1f
    s[33]! ^= 0x80000000
    keccakF(s)
    for (let i = 0; i < n; i++) out[i] = s[i >> 2]! >>> ((i & 3) << 3)
  }
}

/** Writes the 22-byte compressed address `ADRSc` (FIPS 205, section 11.2) to `out`. */
function compressAdrs(adrs: Uint8Array, out: Uint8Array) {
  out[0] = adrs[3]!
  for (let i = 0; i < 8; i++) out[1 + i] = adrs[8 + i]!
  out[9] = adrs[19]!
  for (let i = 0; i < 12; i++) out[10 + i] = adrs[20 + i]!
}

/**
 * Hashes `PK.seed ‖ toByte(0, 64 − n) ‖ ADRSc ‖ input` with SHA-256 and keeps
 * `n` bytes (FIPS 205, section 11.2). The first block is the same for every
 * call, so it is compressed once.
 */
function sha256Tweak(pkSeed: Uint8Array, maxInput: number): Tweak {
  const n = pkSeed.length
  const w = new Uint32Array(64)
  const state = new Uint32Array(8)
  const seed = Uint32Array.from(SHA256_IV)
  const buffer = new Uint8Array(Math.ceil((22 + maxInput + 9) / 64) * 64)
  buffer.set(pkSeed)
  compress256(seed, w, buffer, 0)
  return (adrs, input, out) => {
    compressAdrs(adrs, buffer)
    buffer.set(input, 22)
    const length = 22 + input.length
    const end = ((length + 72) >>> 6) << 6
    buffer[length] = 0x80
    buffer.fill(0, length + 1, end - 4)
    setWord(buffer, end - 4, (64 + length) * 8)
    state.set(seed)
    for (let offset = 0; offset < end; offset += 64)
      compress256(state, w, buffer, offset)
    for (let i = 0; i < n; i++)
      out[i] = state[i >> 2]! >>> (24 - ((i & 3) << 3))
  }
}

/**
 * Hashes `PK.seed ‖ toByte(0, 128 − n) ‖ ADRSc ‖ input` with SHA-512 and keeps
 * `n` bytes (`H` and `T_l` of FIPS 205, section 11.2.2).
 */
function sha512Tweak(pkSeed: Uint8Array): Tweak {
  const n = pkSeed.length
  const block = new Uint8Array(128)
  block.set(pkSeed)
  const seed = sha512.create().update(block)
  const hash = sha512.create()
  const adrsc = new Uint8Array(22)
  const output = new Uint8Array(64)
  return (adrs, input, out) => {
    compressAdrs(adrs, adrsc)
    seed._cloneInto(hash)
    hash.update(adrsc).update(input).digestInto(output)
    out.set(output.subarray(0, n))
  }
}

/** One SHA-256 compression of the 64-byte block of `buffer` at `offset` into `state`. */
function compress256(
  state: Uint32Array,
  w: Uint32Array,
  buffer: Uint8Array,
  offset: number,
) {
  for (let t = 0; t < 16; t++, offset += 4)
    w[t] =
      (buffer[offset]! << 24) |
      (buffer[offset + 1]! << 16) |
      (buffer[offset + 2]! << 8) |
      buffer[offset + 3]!
  for (let t = 16; t < 64; t++) {
    const x = w[t - 15]!
    const y = w[t - 2]!
    const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)
    const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)
    w[t] = (w[t - 16]! + s0 + w[t - 7]! + s1) | 0
  }
  let a = state[0]!
  let b = state[1]!
  let c = state[2]!
  let d = state[3]!
  let e = state[4]!
  let f = state[5]!
  let g = state[6]!
  let h = state[7]!
  for (let t = 0; t < 64; t++) {
    const s1 =
      ((e >>> 6) | (e << 26)) ^
      ((e >>> 11) | (e << 21)) ^
      ((e >>> 25) | (e << 7))
    const t1 = (h + s1 + ((e & f) ^ (~e & g)) + k256[t]! + w[t]!) | 0
    const s0 =
      ((a >>> 2) | (a << 30)) ^
      ((a >>> 13) | (a << 19)) ^
      ((a >>> 22) | (a << 10))
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0
    h = g
    g = f
    f = e
    e = (d + t1) | 0
    d = c
    c = b
    b = a
    a = (t1 + t2) | 0
  }
  state[0] = (state[0]! + a) | 0
  state[1] = (state[1]! + b) | 0
  state[2] = (state[2]! + c) | 0
  state[3] = (state[3]! + d) | 0
  state[4] = (state[4]! + e) | 0
  state[5] = (state[5]! + f) | 0
  state[6] = (state[6]! + g) | 0
  state[7] = (state[7]! + h) | 0
}

/**
 * WOTS+, XMSS, the hypertree and FORS (FIPS 205, sections 5 to 8) for one key,
 * with the tweakable hashes and scratch buffers they share.
 */
function create(p: Parameters, pkSeed: Uint8Array, skSeed?: Uint8Array) {
  const { a, d, hp, k, n } = p
  const len = 2 * n + 3
  const big = Math.max(len, k) * n
  const F = p.sha2 ? sha256Tweak(pkSeed, big) : shakeTweak(pkSeed)
  const H = p.sha2 && n > 16 ? sha512Tweak(pkSeed) : F
  const T = H
  const prf = (adrs: Uint8Array, out: Uint8Array) => F(adrs, skSeed!, out)

  const adrsLeaf = new Uint8Array(32)
  const adrsNode = new Uint8Array(32)
  const adrsPrf = new Uint8Array(32)
  const adrsPk = new Uint8Array(32)
  const chains = new Uint8Array(big)
  const views = Array.from({ length: Math.max(len, k) }, (_, i) =>
    chains.subarray(i * n, (i + 1) * n),
  )
  const pairs = Array.from(
    { length: Math.max(hp, a) + 1 },
    () => new Uint8Array(2 * n),
  )
  const lefts = pairs.map((pair) => pair.subarray(0, n))
  const rights = pairs.map((pair) => pair.subarray(n))
  const pair = pairs[0]!

  /** Copies the layer and tree address of `base` and sets the type and key pair. */
  const derive = (
    to: Uint8Array,
    base: Uint8Array,
    type: number,
    keyPair: number,
  ) => {
    to.set(base.subarray(0, 16))
    setTypeAndClear(to, type)
    setWord(to, 20, keyPair)
  }

  /** Algorithm 5, `chain`, in place. */
  const chain = (
    x: Uint8Array,
    start: number,
    steps: number,
    adrs: Uint8Array,
  ) => {
    for (let j = start; j < start + steps; j++) {
      setWord(adrs, 28, j)
      F(adrs, x, x)
    }
  }

  /** The base-16 digits of a message and its checksum (Algorithm 7, lines 1 to 9). */
  const digits = (message: Uint8Array) => {
    const out = new Uint16Array(len)
    out.set(base2b(message, 4, 2 * n))
    let checksum = 0
    for (let i = 0; i < 2 * n; i++) checksum += 15 - out[i]!
    checksum <<= 4
    out[2 * n] = (checksum >>> 12) & 15
    out[2 * n + 1] = (checksum >>> 8) & 15
    out[2 * n + 2] = (checksum >>> 4) & 15
    return out
  }

  /** Runs every WOTS+ chain of the key pair `adrs` names from `chains`, then compresses the ends into `out`. */
  const wotsChains = (
    adrs: Uint8Array,
    from: Uint16Array | undefined,
    out: Uint8Array,
  ) => {
    for (let i = 0; i < len; i++) {
      setWord(adrs, 24, i)
      const start = from ? from[i]! : 0
      chain(views[i]!, start, 15 - start, adrs)
    }
    derive(adrsPk, adrs, wotsPk, readWord(adrs, 20))
    T(adrsPk, chains.subarray(0, len * n), out)
  }

  /** Writes the WOTS+ secret values of the key pair `adrs` names, from chain `0`, to `out`. */
  const wotsSecrets = (adrs: Uint8Array, out: readonly Uint8Array[]) => {
    derive(adrsPrf, adrs, wotsPrf, readWord(adrs, 20))
    for (let i = 0; i < len; i++) {
      setWord(adrsPrf, 24, i)
      prf(adrsPrf, out[i]!)
    }
  }

  /** Algorithm 9, `xmss_node`. `base` holds the layer and tree address. */
  const xmssNode = (
    base: Uint8Array,
    i: number,
    z: number,
    out: Uint8Array,
  ) => {
    if (z === 0) {
      derive(adrsLeaf, base, wotsHash, i)
      wotsSecrets(adrsLeaf, views)
      wotsChains(adrsLeaf, undefined, out)
      return
    }
    xmssNode(base, 2 * i, z - 1, lefts[z]!)
    xmssNode(base, 2 * i + 1, z - 1, rights[z]!)
    derive(adrsNode, base, treeType, 0)
    setWord(adrsNode, 24, z)
    setWord(adrsNode, 28, i)
    H(adrsNode, pairs[z]!, out)
  }

  /** Climbs from the leaf `node` at `index` to the root of a tree of `height`, in place. */
  const climb = (
    adrs: Uint8Array,
    node: Uint8Array,
    index: number,
    height: number,
    auth: Uint8Array,
  ) => {
    for (let j = 0; j < height; j++) {
      setWord(adrs, 24, j + 1)
      setWord(adrs, 28, index >>> (j + 1))
      const sibling = auth.subarray(j * n, (j + 1) * n)
      if (((index >>> j) & 1) === 0) {
        pair.set(node)
        pair.set(sibling, n)
      } else {
        pair.set(sibling)
        pair.set(node, n)
      }
      H(adrs, pair, node)
    }
  }

  /** Algorithm 10, `xmss_sign`. */
  const xmssSign = (
    base: Uint8Array,
    index: number,
    message: Uint8Array,
    out: Uint8Array,
  ) => {
    for (let j = 0; j < hp; j++)
      xmssNode(
        base,
        (index >>> j) ^ 1,
        j,
        out.subarray((len + j) * n, (len + j + 1) * n),
      )
    const signature = Array.from({ length: len }, (_, i) =>
      out.subarray(i * n, (i + 1) * n),
    )
    derive(adrsLeaf, base, wotsHash, index)
    wotsSecrets(adrsLeaf, signature)
    const steps = digits(message)
    for (let i = 0; i < len; i++) {
      setWord(adrsLeaf, 24, i)
      chain(signature[i]!, 0, steps[i]!, adrsLeaf)
    }
  }

  /** Algorithm 11, `xmss_pkFromSig`. `out` may alias `message`. */
  const xmssPublicKey = (
    base: Uint8Array,
    index: number,
    signature: Uint8Array,
    message: Uint8Array,
    out: Uint8Array,
  ) => {
    const from = digits(message)
    chains.set(signature.subarray(0, len * n))
    derive(adrsLeaf, base, wotsHash, index)
    wotsChains(adrsLeaf, from, out)
    derive(adrsNode, base, treeType, 0)
    climb(adrsNode, out, index, hp, signature.subarray(len * n))
  }

  /** Algorithm 12, `ht_sign`. */
  const htSign = (
    message: Uint8Array,
    tree: bigint,
    leaf: number,
    out: Uint8Array,
  ) => {
    const size = (len + hp) * n
    const base = new Uint8Array(32)
    const root = message.slice()
    for (let j = 0; j < d; j++) {
      if (j > 0) {
        leaf = Number(tree & BigInt(2 ** hp - 1))
        tree >>= BigInt(hp)
      }
      setWord(base, 0, j)
      setTree(base, tree)
      const signature = out.subarray(j * size, (j + 1) * size)
      xmssSign(base, leaf, root, signature)
      if (j < d - 1) xmssPublicKey(base, leaf, signature, root, root)
    }
  }

  /** Algorithm 13, `ht_verify`. */
  const htVerify = (
    message: Uint8Array,
    signature: Uint8Array,
    tree: bigint,
    leaf: number,
    pkRoot: Uint8Array,
  ) => {
    const size = (len + hp) * n
    const base = new Uint8Array(32)
    const node = message.slice()
    for (let j = 0; j < d; j++) {
      if (j > 0) {
        leaf = Number(tree & BigInt(2 ** hp - 1))
        tree >>= BigInt(hp)
      }
      setWord(base, 0, j)
      setTree(base, tree)
      xmssPublicKey(
        base,
        leaf,
        signature.subarray(j * size, (j + 1) * size),
        node,
        node,
      )
    }
    let diff = 0
    for (let i = 0; i < n; i++) diff |= node[i]! ^ pkRoot[i]!
    return diff === 0
  }

  /** Algorithm 14, `fors_skGen`. */
  const forsSecret = (adrs: Uint8Array, index: number, out: Uint8Array) => {
    derive(adrsPrf, adrs, forsPrf, readWord(adrs, 20))
    setWord(adrsPrf, 28, index)
    prf(adrsPrf, out)
  }

  /** Algorithm 15, `fors_node`. */
  const forsNode = (
    adrs: Uint8Array,
    i: number,
    z: number,
    out: Uint8Array,
  ) => {
    if (z === 0) {
      forsSecret(adrs, i, out)
      setWord(adrs, 24, 0)
      setWord(adrs, 28, i)
      F(adrs, out, out)
      return
    }
    forsNode(adrs, 2 * i, z - 1, lefts[z]!)
    forsNode(adrs, 2 * i + 1, z - 1, rights[z]!)
    setWord(adrs, 24, z)
    setWord(adrs, 28, i)
    H(adrs, pairs[z]!, out)
  }

  /** Algorithm 16, `fors_sign`. */
  const forsSign = (md: Uint8Array, adrs: Uint8Array, out: Uint8Array) => {
    const indices = base2b(md, a, k)
    for (let i = 0; i < k; i++) {
      const index = indices[i]!
      const offset = i * (1 + a) * n
      forsSecret(adrs, (i << a) + index, out.subarray(offset, offset + n))
      for (let j = 0; j < a; j++) {
        const start = offset + (1 + j) * n
        forsNode(
          adrs,
          (i << (a - j)) + ((index >>> j) ^ 1),
          j,
          out.subarray(start, start + n),
        )
      }
    }
  }

  /** Algorithm 17, `fors_pkFromSig`. */
  const forsPublicKey = (
    signature: Uint8Array,
    md: Uint8Array,
    adrs: Uint8Array,
    out: Uint8Array,
  ) => {
    const indices = base2b(md, a, k)
    for (let i = 0; i < k; i++) {
      const offset = i * (1 + a) * n
      const index = (i << a) + indices[i]!
      const node = views[i]!
      node.set(signature.subarray(offset, offset + n))
      setWord(adrs, 24, 0)
      setWord(adrs, 28, index)
      F(adrs, node, node)
      climb(
        adrs,
        node,
        index,
        a,
        signature.subarray(offset + n, offset + (1 + a) * n),
      )
    }
    derive(adrsPk, adrs, forsRoots, readWord(adrs, 20))
    T(adrsPk, chains.subarray(0, k * n), out)
  }

  return { forsPublicKey, forsSign, htSign, htVerify, xmssNode }
}

function readWord(adrs: Uint8Array, offset: number): number {
  return (
    ((adrs[offset]! << 24) |
      (adrs[offset + 1]! << 16) |
      (adrs[offset + 2]! << 8) |
      adrs[offset + 3]!) >>>
    0
  )
}

/** SHA-256 round constants (FIPS 180-4, section 4.2.2). */
const k256 = /*#__PURE__*/ Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])
