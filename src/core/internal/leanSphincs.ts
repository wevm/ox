import * as Bytes from '../Bytes.js'
import * as Errors from '../Errors.js'
import { type Complete, type LeanSphincs, overrides } from './engine.js'
import * as hash from './hash.js'

/**
 * leanSPHINCS as EIP-8504 pins it: EthLib's `Cryptography/Sphincs` module at
 * `c4474ed`, SLH-DSA (FIPS 205) on Keccak-256 with WOTS+C and a hypertree of
 * heights 8, 8 and 10. Each function follows the EthLib definition it names;
 * `proofs/lean` runs those definitions to write the vectors this code is
 * tested against.
 *
 * The functions at the bottom resolve the `LeanSphincs` engine slot, with this
 * implementation as the default.
 */

/** `N`: the bytes of a hash value. */
const n = 16
/** `V`: chains per one-time key. */
const chains = 64
/** `TARGET_SUM`: the digit sum of a codeword. */
const targetSum = 128
/** `FORS_TREES`. */
const forsTrees = 24
/** `FORS_HEIGHT`. */
const forsHeight = 10
/** The layers from the bottom up: their heights and the index bits below them. */
const layers = [
  { below: 0, height: 8 },
  { below: 8, height: 8 },
  { below: 16, height: 10 },
] as const

/** `SIG_SIZE`. */
export const signatureSize = 7740

/** `AdrsType.code`. */
const types = {
  forsPrf: 6,
  forsRoots: 4,
  forsTree: 3,
  tree: 2,
  wotsEnc: 7,
  wotsHash: 0,
  wotsPk: 1,
  wotsPrf: 5,
} as const

/** `SEED_TAG`. */
const seedTag = /*#__PURE__*/ Bytes.fromString('leanSPHINCS')

/** `OtsKey`: a one-time key, by layer (0 at the bottom), tree and leaf. */
type OtsKey = { layer: number; leaf: number; tree: number }

/** The public seed and the PRF of a key. */
type Context = { pkSeed: Bytes.Bytes; skSeed: Bytes.Bytes }

/** A layer's signature: counter, chain values and path. */
type LayerSignature = {
  chainValues: readonly Bytes.Bytes[]
  counter: number
  path: readonly Bytes.Bytes[]
}

function concat(...parts: readonly Bytes.Bytes[]): Bytes.Bytes {
  let size = 0
  for (const part of parts) size += part.length
  const out = new Uint8Array(size)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function be32(value: number): Bytes.Bytes {
  return new Uint8Array([value >>> 24, value >>> 16, value >>> 8, value])
}

/** `adrs`: FIPS 205's 32-byte address, every word big-endian. */
function adrs(
  type: number,
  layer: number,
  tree: number,
  keyPair: number,
  word2: number,
  word3: number,
): Bytes.Bytes {
  const out = new Uint8Array(32)
  const view = new DataView(out.buffer)
  view.setUint32(0, layer)
  view.setUint32(12, tree)
  view.setUint32(16, type)
  view.setUint32(20, keyPair)
  view.setUint32(24, word2)
  view.setUint32(28, word3)
  return out
}

/** `keyAdrs`. */
function keyAdrs(
  type: number,
  key: OtsKey,
  word2: number,
  word3: number,
): Bytes.Bytes {
  return adrs(type, key.layer, key.tree, key.leaf, word2, word3)
}

/** `th`: `Trunc_16(H(PK.seed ‖ ADRS ‖ M))`. */
function th(
  pkSeed: Bytes.Bytes,
  address: Bytes.Bytes,
  ...payload: readonly Bytes.Bytes[]
): Bytes.Bytes {
  return hash.keccak256(concat(pkSeed, address, ...payload)).subarray(0, n)
}

/** `prf`: `Th(PK.seed, ADRS, SK.seed)`. */
function prf(ctx: Context, address: Bytes.Bytes): Bytes.Bytes {
  return th(ctx.pkSeed, address, ctx.skSeed)
}

/** `OtsKey.ofIndex`. */
function ofIndex(layer: number, idx: number): OtsKey {
  const { below, height } = layers[layer]!
  return {
    layer,
    leaf: Math.floor(idx / 2 ** below) % 2 ** height,
    tree: Math.floor(idx / 2 ** (below + height)),
  }
}

/** `chain`: `steps` steps from position `start`, each addressed by the position it leaves. */
function chain(
  pkSeed: Bytes.Bytes,
  key: OtsKey,
  i: number,
  start: number,
  steps: number,
  value: Bytes.Bytes,
): Bytes.Bytes {
  let out = value
  for (let s = 0; s < steps; s++)
    out = th(pkSeed, keyAdrs(types.wotsHash, key, i, start + s), out)
  return out
}

/** `chainStarts`. */
function chainStarts(ctx: Context, key: OtsKey): Bytes.Bytes[] {
  const out: Bytes.Bytes[] = []
  for (let i = 0; i < chains; i++)
    out.push(prf(ctx, keyAdrs(types.wotsPrf, key, i, 0)))
  return out
}

/** `otsLeafHash`. */
function otsLeafHash(
  pkSeed: Bytes.Bytes,
  key: OtsKey,
  ends: readonly Bytes.Bytes[],
): Bytes.Bytes {
  return th(pkSeed, keyAdrs(types.wotsPk, key, 0, 0), ...ends)
}

/** `otsPublicLeaf`. */
function otsPublicLeaf(ctx: Context, key: OtsKey): Bytes.Bytes {
  const ends = chainStarts(ctx, key).map((start, i) =>
    chain(ctx.pkSeed, key, i, 0, 3, start),
  )
  return otsLeafHash(ctx.pkSeed, key, ends)
}

/** `encode`: the digits of `Th(PK.seed, ADRS_enc, msg ‖ BE32(c))`, if they sum to 128. */
function encode(
  pkSeed: Bytes.Bytes,
  key: OtsKey,
  message: Bytes.Bytes,
  counter: number,
): number[] | undefined {
  const d = th(
    pkSeed,
    keyAdrs(types.wotsEnc, key, 0, 0),
    message,
    be32(counter),
  )
  const digits: number[] = []
  let sum = 0
  for (let i = 0; i < chains; i++) {
    const digit = (d[i >> 2]! >> (6 - 2 * (i & 3))) & 3
    digits.push(digit)
    sum += digit
  }
  return sum === targetSum ? digits : undefined
}

/** `otsSign`: the least counter whose encoding is a codeword, and the chain values. */
function otsSign(
  ctx: Context,
  key: OtsKey,
  message: Bytes.Bytes,
): { chainValues: Bytes.Bytes[]; counter: number } {
  for (let counter = 0; counter < 2 ** 32; counter++) {
    const digits = encode(ctx.pkSeed, key, message, counter)
    if (!digits) continue
    const chainValues = chainStarts(ctx, key).map((start, i) =>
      chain(ctx.pkSeed, key, i, 0, digits[i]!, start),
    )
    return { chainValues, counter }
  }
  throw new Errors.BaseError('No admissible WOTS+C encoding in 2^32 counters.')
}

/** `otsLeaf`: the leaf a layer signature recovers, or `undefined`. */
function otsLeaf(
  pkSeed: Bytes.Bytes,
  key: OtsKey,
  message: Bytes.Bytes,
  signature: LayerSignature,
): Bytes.Bytes | undefined {
  const digits = encode(pkSeed, key, message, signature.counter)
  if (!digits) return undefined
  const ends = signature.chainValues.map((value, i) =>
    chain(pkSeed, key, i, digits[i]!, 3 - digits[i]!, value),
  )
  return otsLeafHash(pkSeed, key, ends)
}

/** Every level of a Merkle tree, from the leaves up; `hash(z, j, l, r)` hashes node `(z, j)`. */
function levels(
  leaves: readonly Bytes.Bytes[],
  hashNode: (
    z: number,
    j: number,
    l: Bytes.Bytes,
    r: Bytes.Bytes,
  ) => Bytes.Bytes,
): Bytes.Bytes[][] {
  const out = [leaves.slice()]
  for (let z = 1; out[z - 1]!.length > 1; z++) {
    const below = out[z - 1]!
    const level: Bytes.Bytes[] = []
    for (let j = 0; j < below.length / 2; j++)
      level.push(hashNode(z, j, below[2 * j]!, below[2 * j + 1]!))
    out.push(level)
  }
  return out
}

/** `Merkle.path`: the siblings of leaf `e`, from the leaf up. */
function path(tree: readonly Bytes.Bytes[][], e: number): Bytes.Bytes[] {
  const out: Bytes.Bytes[] = []
  for (let z = 0; z < tree.length - 1; z++)
    out.push(tree[z]![Math.floor(e / 2 ** z) ^ 1]!)
  return out
}

/** `Merkle.climb` from leaf `e`. */
function climb(
  e: number,
  leaf: Bytes.Bytes,
  siblings: readonly Bytes.Bytes[],
  hashNode: (
    z: number,
    j: number,
    l: Bytes.Bytes,
    r: Bytes.Bytes,
  ) => Bytes.Bytes,
): Bytes.Bytes {
  let current = leaf
  let j = e
  for (let z = 0; z < siblings.length; z++) {
    const sibling = siblings[z]!
    current =
      j % 2 === 0
        ? hashNode(z + 1, j >> 1, current, sibling)
        : hashNode(z + 1, j >> 1, sibling, current)
    j >>= 1
  }
  return current
}

/** `nodeHash` of a hypertree tree. */
function nodeHasher(pkSeed: Bytes.Bytes, layer: number, tree: number) {
  return (z: number, j: number, l: Bytes.Bytes, r: Bytes.Bytes) =>
    th(pkSeed, adrs(types.tree, layer, tree, 0, z, j), l, r)
}

/** The levels of tree `tree` of layer `layer`, built from its one-time leaves. */
function hypertreeLevels(
  ctx: Context,
  layer: number,
  tree: number,
): Bytes.Bytes[][] {
  const leaves: Bytes.Bytes[] = []
  for (let leaf = 0; leaf < 2 ** layers[layer]!.height; leaf++)
    leaves.push(otsPublicLeaf(ctx, { layer, leaf, tree }))
  return levels(leaves, nodeHasher(ctx.pkSeed, layer, tree))
}

/** `forsTreeIndex`. */
function forsTreeIndex(kappa: number, z: number, j: number): number {
  return kappa * 2 ** (forsHeight - z) + j
}

/** `forsNodeHash` of FORS tree `kappa` of instance `idx`. */
function forsNodeHasher(pkSeed: Bytes.Bytes, key: OtsKey, kappa: number) {
  return (z: number, j: number, l: Bytes.Bytes, r: Bytes.Bytes) =>
    th(
      pkSeed,
      keyAdrs(types.forsTree, key, z, forsTreeIndex(kappa, z, j)),
      l,
      r,
    )
}

/** `forsLeafHash`. */
function forsLeafHash(
  pkSeed: Bytes.Bytes,
  key: OtsKey,
  kappa: number,
  s: number,
  secret: Bytes.Bytes,
): Bytes.Bytes {
  return th(
    pkSeed,
    keyAdrs(types.forsTree, key, 0, forsTreeIndex(kappa, 0, s)),
    secret,
  )
}

/** `forsSecret`. */
function forsSecret(
  ctx: Context,
  key: OtsKey,
  kappa: number,
  s: number,
): Bytes.Bytes {
  return prf(ctx, keyAdrs(types.forsPrf, key, 0, forsTreeIndex(kappa, 0, s)))
}

/** `forsPkFromRoots`. */
function forsPkFromRoots(
  pkSeed: Bytes.Bytes,
  key: OtsKey,
  roots: readonly Bytes.Bytes[],
): Bytes.Bytes {
  return th(pkSeed, keyAdrs(types.forsRoots, key, 0, 0), ...roots)
}

/** `hMsg` and `digestIndex`, `digestLeaves`: MGF1 over `R ‖ PK.seed ‖ PK.root ‖ M`. */
function digest(
  randomizer: Bytes.Bytes,
  pkSeed: Bytes.Bytes,
  root: Bytes.Bytes,
  message: Bytes.Bytes,
): { idx: number; leaves: number[] } {
  const z = concat(randomizer, pkSeed, root, message)
  const d = concat(
    hash.keccak256(concat(z, be32(0))),
    hash.keccak256(concat(z, be32(1))),
  )
  const leaves: number[] = []
  for (let kappa = 0; kappa < forsTrees; kappa++) {
    let value = 0
    for (let j = 0; j < forsHeight; j++) {
      const p = forsHeight * kappa + j
      value = value * 2 + ((d[p >> 3]! >> (7 - (p & 7))) & 1)
    }
    leaves.push(value)
  }
  const tree = ((d[30]! << 16) | (d[31]! << 8) | d[32]!) % 2 ** 18
  return { idx: tree * 2 ** 8 + d[33]!, leaves }
}

/** `expandKey`: `PK.seed` and `SK.prf` from `SK.seed`. */
function expandKey(seed: Bytes.Bytes) {
  return {
    pkSeed: hash
      .keccak256(concat(seedTag, seed, new Uint8Array([0])))
      .subarray(0, n),
    skPrf: hash.keccak256(concat(seedTag, seed, new Uint8Array([1]))),
  }
}

/** `keyGen`: `PK.seed ‖ PK.root`. */
const getPublicKeyDefault: Complete<LeanSphincs>['getPublicKey'] = (seed) => {
  const { pkSeed } = expandKey(seed)
  const top = hypertreeLevels({ pkSeed, skSeed: seed }, 2, 0)
  return concat(pkSeed, top[top.length - 1]![0]!)
}

/** `sign` and `encodeSignature`. */
const signDefault: Complete<LeanSphincs>['sign'] = (message, seed) => {
  const { pkSeed, skPrf } = expandKey(seed)
  const ctx = { pkSeed, skSeed: seed }
  const top = hypertreeLevels(ctx, 2, 0)
  const root = top[top.length - 1]![0]!
  // `prfMsg`, with `M' = 0x00 ‖ len(ctx) ‖ ctx ‖ M`.
  const randomizer = hash
    .keccak256(
      concat(
        skPrf,
        pkSeed,
        new Uint8Array([0, seedTag.length]),
        seedTag,
        message,
      ),
    )
    .subarray(0, n)
  const { idx, leaves } = digest(randomizer, pkSeed, root, message)

  const forsKey = ofIndex(0, idx)
  const fors: Bytes.Bytes[] = []
  const roots: Bytes.Bytes[] = []
  for (let kappa = 0; kappa < forsTrees; kappa++) {
    const secrets: Bytes.Bytes[] = []
    for (let s = 0; s < 2 ** forsHeight; s++)
      secrets.push(forsSecret(ctx, forsKey, kappa, s))
    const tree = levels(
      secrets.map((secret, s) =>
        forsLeafHash(pkSeed, forsKey, kappa, s, secret),
      ),
      forsNodeHasher(pkSeed, forsKey, kappa),
    )
    roots.push(tree[forsHeight]![0]!)
    fors.push(secrets[leaves[kappa]!]!, ...path(tree, leaves[kappa]!))
  }

  let message_ = forsPkFromRoots(pkSeed, forsKey, roots)
  const parts: Bytes.Bytes[] = [randomizer, ...fors]
  for (let layer = 0; layer < layers.length; layer++) {
    const key = ofIndex(layer, idx)
    const tree = layer === 2 ? top : hypertreeLevels(ctx, layer, key.tree)
    const { chainValues, counter } = otsSign(ctx, key, message_)
    parts.push(be32(counter), ...chainValues, ...path(tree, key.leaf))
    message_ = tree[tree.length - 1]![0]!
  }
  return concat(...parts)
}

/** `decodeSignature`, `verify`: lengths are checked by the caller. */
const verifyDefault: Complete<LeanSphincs>['verify'] = (
  signature,
  message,
  publicKey,
) => {
  const pkSeed = publicKey.subarray(0, n)
  const root = publicKey.subarray(n, 2 * n)
  const read = (offset: number) => signature.subarray(offset, offset + n)
  const randomizer = read(0)
  const { idx, leaves } = digest(randomizer, pkSeed, root, message)

  const forsKey = ofIndex(0, idx)
  const roots: Bytes.Bytes[] = []
  let offset = n
  for (let kappa = 0; kappa < forsTrees; kappa++) {
    const s = leaves[kappa]!
    const leaf = forsLeafHash(pkSeed, forsKey, kappa, s, read(offset))
    const siblings: Bytes.Bytes[] = []
    for (let z = 0; z < forsHeight; z++)
      siblings.push(read(offset + n * (z + 1)))
    roots.push(climb(s, leaf, siblings, forsNodeHasher(pkSeed, forsKey, kappa)))
    offset += n * (forsHeight + 1)
  }

  let current = forsPkFromRoots(pkSeed, forsKey, roots)
  for (let layer = 0; layer < layers.length; layer++) {
    const key = ofIndex(layer, idx)
    const counter = new DataView(
      signature.buffer,
      signature.byteOffset + offset,
      4,
    ).getUint32(0)
    offset += 4
    const chainValues: Bytes.Bytes[] = []
    for (let i = 0; i < chains; i++) chainValues.push(read(offset + n * i))
    offset += n * chains
    const siblings: Bytes.Bytes[] = []
    for (let z = 0; z < layers[layer]!.height; z++)
      siblings.push(read(offset + n * z))
    offset += n * layers[layer]!.height
    const leaf = otsLeaf(pkSeed, key, current, {
      chainValues,
      counter,
      path: siblings,
    })
    if (!leaf) return false
    current = climb(
      key.leaf,
      leaf,
      siblings,
      nodeHasher(pkSeed, layer, key.tree),
    )
  }
  return Bytes.isEqual(current, root)
}

/** @internal */
export const getPublicKey: Complete<LeanSphincs>['getPublicKey'] = (
  privateKey,
) => (overrides.LeanSphincs?.getPublicKey ?? getPublicKeyDefault)(privateKey)

/** @internal */
export const sign: Complete<LeanSphincs>['sign'] = (payload, privateKey) =>
  (overrides.LeanSphincs?.sign ?? signDefault)(payload, privateKey)

/** @internal */
export const verify: Complete<LeanSphincs>['verify'] = (
  signature,
  payload,
  publicKey,
) =>
  (overrides.LeanSphincs?.verify ?? verifyDefault)(
    signature,
    payload,
    publicKey,
  )
