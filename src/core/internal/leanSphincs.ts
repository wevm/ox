import * as Bytes from '../Bytes.js'
import * as hash from './hash.js'

/**
 * leanSPHINCS (sphincs.art, after leanVM's leanSPHINCS): FORS under a hypertree
 * of WOTS+C keys, over Keccak-256, with FIPS 205's address layout. Each
 * function follows the definition of the same name in sphincs.art's Lean model
 * (`formal/sphincs/FORS/Scheme.lean`), which `proofs/lean/OxProofs/LeanSphincs`
 * transcribes and runs to write the vectors this code is tested against.
 */

/** A WOTS+C code: `signer` (64 chains of 4, `T = 128`) or `compact` (32 chains of 16, `T = 301`). */
export type Code = 'compact' | 'signer'

/** About `2^lifetime` signatures. */
export type Lifetime = 24 | 26 | 28 | 30 | 32

/** A shape: one tree with a kept subtree, or a hypertree. */
export type Shape = 'layered' | 'pruned'

/**
 * A proven configuration (`FORS/Main.lean`): code, lifetime, shape, layer
 * heights (top first), kept height `b`, FORS trees `k`, FORS height `a`, and
 * the signature limit at 127 bits.
 */
export type Configuration = readonly [
  Code,
  Lifetime,
  Shape,
  readonly number[],
  number,
  number,
  number,
  number,
]

/** The proven configurations, `configurations` and `compactConfigurations` of `FORS/Main.lean`. */
export const configurations: readonly Configuration[] = /*#__PURE__*/ (() => {
  const out: Configuration[] = []
  type Pruned = {
    a: number
    code: Code
    h: number
    k: number
    lifetime: Lifetime
    limits: readonly (readonly [number, number])[]
  }
  const pruned = (options: Pruned) => {
    const { a, code, h, k, lifetime, limits } = options
    for (const [b, limit] of limits)
      out.push([code, lifetime, 'pruned', [h], b, k, a, limit])
  }
  type Layered = {
    a: number
    code: Code
    heights: readonly number[]
    k: number
    lifetime: Lifetime
    limit: number
  }
  const layered = (options: Layered) => {
    const { a, code, heights, k, lifetime, limit } = options
    const h = heights.reduce((x, y) => x + y, 0)
    out.push([code, lifetime, 'layered', heights, h, k, a, limit])
  }
  // Signer-friendly pruned keys: height `lifetime - 4`, 24 FORS trees of height 10.
  const signer = { a: 10, code: 'signer', k: 24 } as const
  pruned({
    ...signer,
    h: 20,
    lifetime: 24,
    limits: [
      [20, 17_650_000],
      [14, 327_400],
      [13, 168_300],
      [12, 86_430],
      [10, 22_850],
      [8, 6_036],
    ],
  })
  pruned({
    ...signer,
    h: 22,
    lifetime: 26,
    limits: [
      [22, 72_220_000],
      [20, 19_240_000],
      [14, 356_000],
      [13, 182_800],
      [12, 93_890],
      [10, 24_790],
      [8, 6_547],
    ],
  })
  pruned({
    ...signer,
    h: 24,
    lifetime: 28,
    limits: [
      [24, 293_000_000],
      [20, 20_920_000],
      [14, 387_200],
      [13, 198_700],
      [12, 101_900],
      [10, 26_860],
      [8, 7_099],
    ],
  })
  pruned({
    ...signer,
    h: 26,
    lifetime: 30,
    limits: [
      [26, 1_182_000_000],
      [20, 22_750_000],
      [14, 419_700],
      [13, 215_400],
      [12, 110_500],
      [10, 29_130],
      [8, 7_677],
    ],
  })
  pruned({
    ...signer,
    h: 28,
    lifetime: 32,
    limits: [
      [28, 4_731_000_000],
      [20, 24_710_000],
      [14, 455_600],
      [13, 233_500],
      [12, 119_800],
      [10, 31_600],
      [8, 8_313],
    ],
  })
  layered({
    a: 9,
    code: 'signer',
    heights: [10, 7, 7],
    k: 19,
    lifetime: 24,
    limit: 16_777_216,
  })
  layered({
    a: 9,
    code: 'signer',
    heights: [10, 7, 7],
    k: 23,
    lifetime: 26,
    limit: 73_380_000,
  })
  layered({ ...signer, heights: [10, 7, 7], lifetime: 28, limit: 293_000_000 })
  layered({
    ...signer,
    heights: [10, 8, 8],
    lifetime: 30,
    limit: 1_182_000_000,
  })
  layered({
    ...signer,
    heights: [10, 9, 9],
    lifetime: 32,
    limit: 4_731_000_000,
  })
  // Compact pruned keys: height `min(lifetime - 2, 28)`, FORS trees of height 13.
  const compact = { a: 13, code: 'compact', k: 13 } as const
  pruned({
    ...compact,
    h: 22,
    lifetime: 24,
    limits: [
      [22, 21_550_000],
      [20, 6_274_000],
      [12, 39_830],
    ],
  })
  pruned({
    ...compact,
    h: 24,
    lifetime: 26,
    limits: [
      [24, 86_380_000],
      [20, 7_404_000],
      [12, 47_120],
    ],
  })
  pruned({
    ...compact,
    h: 26,
    lifetime: 28,
    limits: [
      [26, 345_500_000],
      [20, 8_626_000],
      [12, 55_120],
    ],
  })
  pruned({
    ...compact,
    h: 28,
    lifetime: 30,
    limits: [
      [28, 1_382_000_000],
      [20, 9_997_000],
      [12, 64_190],
    ],
  })
  pruned({
    ...compact,
    h: 28,
    k: 16,
    lifetime: 32,
    limits: [
      [28, 7_116_000_000],
      [20, 41_810_000],
      [12, 179_200],
    ],
  })
  // Compact layered keys: FORS trees of height 11.
  const compactLayered = { a: 11, code: 'compact' } as const
  layered({
    ...compactLayered,
    heights: [10, 8, 8],
    k: 13,
    lifetime: 24,
    limit: 17_950_000,
  })
  layered({
    ...compactLayered,
    heights: [12, 8, 8],
    k: 13,
    lifetime: 26,
    limit: 78_380_000,
  })
  layered({
    ...compactLayered,
    heights: [12, 8, 8],
    k: 15,
    lifetime: 28,
    limit: 543_300_000,
  })
  layered({
    ...compactLayered,
    heights: [12, 8, 8],
    k: 17,
    lifetime: 30,
    limit: 1_648_000_000,
  })
  layered({
    ...compactLayered,
    heights: [12, 8, 8],
    k: 21,
    lifetime: 32,
    limit: 6_122_000_000,
  })
  return out
})()

/** A configuration in the form the algorithms read. */
export type Config = {
  /** `a`, the height of a FORS tree. */
  a: number
  /** `2^w`, the positions of a chain. */
  chainLength: number
  /** `TB + LB + MD`, the digest bytes. */
  digestBytes: number
  /** `h`, the index bits. */
  h: number
  /** The layer heights, bottom layer first. */
  heights: readonly number[]
  /** `k`, the number of FORS trees. */
  k: number
  /** `b`, the index bits of the kept subtree. */
  kept: number
  /** Whether the shape is layered. */
  layered: boolean
  /** `LB`, the bytes of the bottom layer's leaf. */
  leafBytes: number
  /** The signature size in bytes. */
  signatureSize: number
  /** `T`, the target sum. */
  targetSum: number
  /** `TB`, the bytes of the bottom layer's tree. */
  treeBytes: number
  /** `v`, the chains of a one-time key. */
  v: number
  /** `w`, the bits of a digit. */
  w: number
}

/** The signature size of a configuration: `16 + 16 k (a + 1) + (4 + 16 v) d + 16 h`. */
export function signatureSize(configuration: Configuration): number {
  const [code, , , heights, , k, a] = configuration
  const v = code === 'signer' ? 64 : 32
  const h = heights.reduce((x, y) => x + y, 0)
  return 16 + 16 * k * (a + 1) + (4 + 16 * v) * heights.length + 16 * h
}

/** The algorithms' view of a configuration. */
export function toConfig(configuration: Configuration): Config {
  const [code, , shape, layerHeights, kept, k, a] = configuration
  const w = code === 'signer' ? 2 : 4
  const heights = [...layerHeights].reverse()
  const h = heights.reduce((x, y) => x + y, 0)
  const bottom = heights[0]!
  const treeBytes = Math.ceil((h - bottom) / 8)
  const leafBytes = Math.ceil(bottom / 8)
  return {
    a,
    chainLength: 2 ** w,
    digestBytes: treeBytes + leafBytes + Math.ceil((k * a) / 8),
    h,
    heights,
    k,
    kept,
    layered: shape === 'layered',
    leafBytes,
    signatureSize: signatureSize(configuration),
    targetSum: code === 'signer' ? 128 : 301,
    treeBytes,
    v: 128 / w,
    w,
  }
}

/** What key generation derives from the seed `S`. */
export type Key = {
  /** `P`, FIPS 205's `PK.seed`. */
  parameter: Bytes.Bytes
  /** `SK.prf`, the key of the randomizer. */
  prf: Bytes.Bytes
  /** The top layer's tree. */
  top: Top
}

/** The top layer's kept subtree, the surrogates above it, and the root. */
type Top = {
  /** The kept subtree's levels, level 0 being its leaves. */
  levels: readonly (readonly Bytes.Bytes[])[]
  /** The root, the public key's second half. */
  root: Bytes.Bytes
  /** The first leaf of the kept subtree. */
  start: number
  /** The siblings of the path above the kept subtree. */
  surrogates: readonly Bytes.Bytes[]
}

/** A WOTS+C key: its layer (from the bottom), its tree, and its leaf in that tree. */
type Ots = {
  /** Layer, counted from the bottom. */
  layer: number
  /** Leaf in its tree. */
  leaf: number
  /** Tree in its layer. */
  tree: number
}

/** The fields of FIPS 205's `ADRS`. */
type Address = {
  /** Key pair (leaf). */
  keypair?: number | undefined
  /** Layer, counted from the bottom. */
  layer?: number | undefined
  /** Tree in its layer. */
  tree?: number | undefined
  /** Hash type. */
  type: number
  /** Chain address or tree height. */
  word2?: number | undefined
  /** Hash address or tree index. */
  word3?: number | undefined
}

/** A configuration and a public parameter: what every tweakable hash reads. */
type Context = {
  /** The configuration. */
  config: Config
  /** `P`. */
  parameter: Bytes.Bytes
}

/** Hash types: FIPS 205's, then the WOTS+C encoding and the surrogates. */
const types = {
  forsPrf: 6,
  forsRoots: 4,
  forsTree: 3,
  surrogate: 11,
  tree: 2,
  wotsEnc: 7,
  wotsHash: 0,
  wotsPk: 1,
  wotsPrf: 5,
} as const

/** `"leanSPHINCS"`. */
const seedTag = /*#__PURE__*/ Bytes.fromString('leanSPHINCS')
/** `"leanSPHINCS seed"`. */
const configuredSeedTag = /*#__PURE__*/ Bytes.fromString('leanSPHINCS seed')

/**
 * `configured_seed` of the reference implementation: `H("leanSPHINCS seed" ‖ 0 ‖
 * h ‖ shape ‖ b ‖ [k ‖ a] ‖ seed)`, `k ‖ a` unless they are 24 and 10.
 */
export function configuredSeed(config: Config, seed: Bytes.Bytes): Bytes.Bytes {
  const { a, h, k, kept, layered } = config
  const fors = k === 24 && a === 10 ? [] : [k, a]
  return hash.keccak256(
    Bytes.concat(
      configuredSeedTag,
      new Uint8Array([0, h, layered ? 1 : 0, kept, ...fors]),
      seed,
    ),
  )
}

/** `keygenFromSeed`: `P`, `SK.prf`, the kept subtree of the top layer and its surrogates. */
export function keygen(config: Config, seed: Bytes.Bytes): Key {
  const parameter = hash
    .keccak256(Bytes.concat(seedTag, seed, new Uint8Array([0])))
    .subarray(0, 16)
  const prf = hash.keccak256(Bytes.concat(seedTag, seed, new Uint8Array([1])))
  const ctx = { config, parameter }
  const layer = config.heights.length - 1
  const height = config.heights[layer]!
  // `keptHeight` of the top layer, at `subtreePosition` among its nodes of that level.
  const kept = config.kept - (config.h - height)
  const start = subtreePosition(ctx) * 2 ** kept
  const leaves: Bytes.Bytes[] = []
  for (let j = 0; j < 2 ** kept; j++)
    leaves.push(
      wotsLeaf(ctx, { key: { layer, leaf: start + j, tree: 0 }, seed }),
    )
  const levels = treeLevels(ctx, { layer, leaves, start, tree: 0 })
  let root = levels[kept]![0]!
  const surrogates: Bytes.Bytes[] = []
  for (let level = kept; level < height; level++) {
    const sibling = th(ctx, {
      address: { type: types.surrogate, word2: level },
      payload: [seed],
    })
    surrogates.push(sibling)
    const j = Math.floor(start / 2 ** level)
    const children = j % 2 === 0 ? [root, sibling] : [sibling, root]
    root = th(ctx, {
      address: {
        layer,
        type: types.tree,
        word2: level + 1,
        word3: Math.floor(j / 2),
      },
      payload: children,
    })
  }
  return { parameter, prf, top: { levels, root, start, surrogates } }
}

/** `Seeded.sign`: grind the randomizer, open FORS, sign every layer. */
export function sign(
  key: Key & { config: Config; seed: Bytes.Bytes },
  message: Bytes.Bytes,
): Bytes.Bytes {
  const { config, parameter, prf, seed, top } = key
  const ctx = { config, parameter }
  // `deriveRandomizer`: `H(SK.prf ‖ P ‖ M')`, `M' = 0x00 ‖ 11 ‖ tag ‖ m`.
  const walk = hash.keccak256(
    Bytes.concat(
      prf,
      parameter,
      new Uint8Array([0, seedTag.length]),
      seedTag,
      message,
    ),
  )
  const step = walk.slice(16, 32)
  step[0] = step[0]! | 1
  // `signDigestLoop`: the first `R0 + i step` whose index lands in the kept subtree.
  let randomizer: Bytes.Bytes = walk.slice(0, 16)
  const position = subtreePosition(ctx)
  for (let attempt = 0; ; attempt++) {
    if (attempt === 2 ** 32) throw new Error('No landing randomizer.')
    const { index } = digest(ctx, {
      calls: 1,
      message,
      randomizer,
      root: top.root,
    })
    if (Math.floor(index / 2 ** config.kept) === position) break
    randomizer = add(randomizer, step)
  }
  const { index, leaves } = digest(ctx, { message, randomizer, root: top.root })

  // `forsOpen`: every tree's secret and auth path; the FORS key is `T_k` of the roots.
  const instance = locate(config, { index, layer: 0 })
  const fors = { keypair: instance.leaf, tree: instance.tree }
  const opening: Bytes.Bytes[] = []
  const roots: Bytes.Bytes[] = []
  for (let c = 0; c < config.k; c++) {
    const leaf = leaves[c]!
    let secret = new Uint8Array()
    let level: Bytes.Bytes[] = []
    for (let u = 0; u < 2 ** (config.a - 1); u++) {
      const out = thFull(ctx, {
        address: {
          ...fors,
          type: types.forsPrf,
          word3: c * 2 ** config.a + 2 * u,
        },
        payload: [seed],
      })
      for (const s of [2 * u, 2 * u + 1]) {
        const value = out.subarray(16 * (s % 2), 16 * (s % 2) + 16)
        if (s === leaf) secret = value
        level.push(
          th(ctx, {
            address: {
              ...fors,
              type: types.forsTree,
              word3: c * 2 ** config.a + s,
            },
            payload: [value],
          }),
        )
      }
    }
    opening.push(secret)
    for (let z = 1; z <= config.a; z++) {
      opening.push(level[(leaf >> (z - 1)) ^ 1]!)
      const up: Bytes.Bytes[] = []
      for (let j = 0; j < level.length / 2; j++)
        up.push(
          th(ctx, {
            address: {
              ...fors,
              type: types.forsTree,
              word2: z,
              word3: c * 2 ** (config.a - z) + j,
            },
            payload: [level[2 * j]!, level[2 * j + 1]!],
          }),
        )
      level = up
    }
    roots.push(level[0]!)
  }
  let value = th(ctx, {
    address: { ...fors, type: types.forsRoots },
    payload: roots,
  })

  // `signLayer` from the bottom up: each WOTS+C key signs the layer below, then its path.
  const parts: Bytes.Bytes[] = [randomizer, ...opening]
  const topLayer = config.heights.length - 1
  for (let layer = 0; layer <= topLayer; layer++) {
    const height = config.heights[layer]!
    const ots = locate(config, { index, layer })
    parts.push(wotsSign(ctx, { key: ots, message: value, seed }))
    if (layer === topLayer) {
      const local = ots.leaf - top.start
      const kept = top.levels.length - 1
      for (let level = 0; level < height; level++)
        parts.push(
          level < kept
            ? top.levels[level]![(local >> level) ^ 1]!
            : top.surrogates[level - kept]!,
        )
      continue
    }
    const leavesOfTree: Bytes.Bytes[] = []
    for (let leaf = 0; leaf < 2 ** height; leaf++)
      leavesOfTree.push(wotsLeaf(ctx, { key: { ...ots, leaf }, seed }))
    const levels = treeLevels(ctx, {
      layer,
      leaves: leavesOfTree,
      start: 0,
      tree: ots.tree,
    })
    for (let level = 0; level < height; level++)
      parts.push(levels[level]![(ots.leaf >> level) ^ 1]!)
    value = levels[height]![0]!
  }
  return Bytes.concat(...parts)
}

/** `Concrete.verify` on the bytes of a public key and a signature of the configuration's sizes. */
export function verify(config: Config, options: verify.Options): boolean {
  const { message, publicKey, signature } = options
  const parameter = publicKey.subarray(0, 16)
  const root = publicKey.subarray(16, 32)
  const ctx = { config, parameter }
  const { index, leaves } = digest(ctx, {
    message,
    randomizer: signature.subarray(0, 16),
    root,
  })
  const read = (at: number) => signature.subarray(at, at + 16)

  // `forsRecover`: per tree the leaf hash of the secret folded through `a` auth nodes.
  const instance = locate(config, { index, layer: 0 })
  const fors = { keypair: instance.leaf, tree: instance.tree }
  const roots: Bytes.Bytes[] = []
  for (let c = 0; c < config.k; c++) {
    const at = 16 + 16 * (config.a + 1) * c
    const leaf = leaves[c]!
    let node = th(ctx, {
      address: {
        ...fors,
        type: types.forsTree,
        word3: c * 2 ** config.a + leaf,
      },
      payload: [read(at)],
    })
    for (let z = 0; z < config.a; z++) {
      const sibling = read(at + 16 + 16 * z)
      node = th(ctx, {
        address: {
          ...fors,
          type: types.forsTree,
          word2: z + 1,
          word3: c * 2 ** (config.a - z - 1) + (leaf >> (z + 1)),
        },
        payload: ((leaf >> z) & 1) === 0 ? [node, sibling] : [sibling, node],
      })
    }
    roots.push(node)
  }
  let value = th(ctx, {
    address: { ...fors, type: types.forsRoots },
    payload: roots,
  })

  // `verifyLayers`: recover each one-time leaf, fold its path, from the bottom up.
  let at = 16 + 16 * config.k * (config.a + 1)
  for (let layer = 0; layer < config.heights.length; layer++) {
    const height = config.heights[layer]!
    const key = locate(config, { index, layer })
    const digits = encode(ctx, {
      counter: signature.subarray(at, at + 4),
      key,
      message: value,
    })
    if (!digits) return false
    const ends: Bytes.Bytes[] = []
    for (let i = 0; i < config.v; i++)
      ends.push(
        chain(ctx, {
          chain: i,
          key,
          start: digits[i]!,
          steps: config.chainLength - 1 - digits[i]!,
          value: read(at + 4 + 16 * i),
        }),
      )
    let node = th(ctx, {
      address: { keypair: key.leaf, layer, tree: key.tree, type: types.wotsPk },
      payload: ends,
    })
    const path = at + 4 + 16 * config.v
    for (let level = 0; level < height; level++) {
      const sibling = read(path + 16 * level)
      node = th(ctx, {
        address: {
          layer,
          tree: key.tree,
          type: types.tree,
          word2: level + 1,
          word3: Math.floor(key.leaf / 2 ** (level + 1)),
        },
        payload:
          Math.floor(key.leaf / 2 ** level) % 2 === 0
            ? [node, sibling]
            : [sibling, node],
      })
    }
    value = node
    at = path + 16 * height
  }
  return Bytes.isEqual(value, root)
}

export declare namespace verify {
  type Options = {
    /** The 32-byte message. */
    message: Bytes.Bytes
    /** The 32-byte public key. */
    publicKey: Bytes.Bytes
    /** The signature, `config.signatureSize` bytes. */
    signature: Bytes.Bytes
  }
}

/**
 * Keccak-256 of `P ‖ ADRS ‖ payload`, untruncated (a seed derivation). `ADRS`
 * is FIPS 205's: `layer:4 ‖ tree:12 ‖ type:4 ‖ keypair:4 ‖ word2:4 ‖ word3:4`,
 * big-endian.
 */
function thFull(
  ctx: Context,
  options: { address: Address; payload: readonly Bytes.Bytes[] },
): Bytes.Bytes {
  const { address, payload } = options
  const {
    keypair = 0,
    layer = 0,
    tree = 0,
    type,
    word2 = 0,
    word3 = 0,
  } = address
  let length = 48
  for (const part of payload) length += part.length
  const input = new Uint8Array(length)
  input.set(ctx.parameter)
  const view = new DataView(input.buffer)
  view.setUint32(16, layer)
  view.setUint32(28, tree)
  view.setUint32(32, type)
  view.setUint32(36, keypair)
  view.setUint32(40, word2)
  view.setUint32(44, word3)
  let at = 48
  for (const part of payload) {
    input.set(part, at)
    at += part.length
  }
  return hash.keccak256(input)
}

/** `tweakableHash`: `Th(P, ADRS, payload)`, the first 16 bytes. */
function th(
  ctx: Context,
  options: { address: Address; payload: readonly Bytes.Bytes[] },
): Bytes.Bytes {
  return thFull(ctx, options).subarray(0, 16)
}

/** `subtreePosition`: the low `h - b` bits of `P`, little-endian. */
function subtreePosition(ctx: Context): number {
  const { config, parameter } = ctx
  const low = new DataView(parameter.buffer, parameter.byteOffset).getUint32(
    0,
    true,
  )
  return low % 2 ** (config.h - config.kept)
}

/** `treeIndexAt` and `leafIndexAt`: the WOTS+C key of a layer on the path of `index`. */
function locate(
  config: Config,
  options: { index: number; layer: number },
): Ots {
  const { index, layer } = options
  let below = 0
  for (let l = 0; l < layer; l++) below += config.heights[l]!
  const e = Math.floor(index / 2 ** below)
  const height = config.heights[layer]!
  return { layer, leaf: e % 2 ** height, tree: Math.floor(e / 2 ** height) }
}

/** `chainWalk`: `steps` chain steps of a chain from position `start`. */
function chain(
  ctx: Context,
  options: {
    chain: number
    key: Ots
    start: number
    steps: number
    value: Bytes.Bytes
  },
): Bytes.Bytes {
  const { chain: i, key, start, steps } = options
  let value = options.value
  for (let to = start + 1; to <= start + steps; to++)
    value = th(ctx, {
      address: {
        keypair: key.leaf,
        layer: key.layer,
        tree: key.tree,
        type: types.wotsHash,
        word2: i,
        word3: to - 1,
      },
      payload: [value],
    })
  return value
}

/** `otsSecrets`: the chain starts, two per derivation. */
function wotsSecrets(
  ctx: Context,
  options: { key: Ots; seed: Bytes.Bytes },
): Bytes.Bytes[] {
  const { key, seed } = options
  const secrets: Bytes.Bytes[] = []
  for (let t = 0; t < ctx.config.v / 2; t++) {
    const out = thFull(ctx, {
      address: {
        keypair: key.leaf,
        layer: key.layer,
        tree: key.tree,
        type: types.wotsPrf,
        word2: 2 * t,
      },
      payload: [seed],
    })
    secrets.push(out.subarray(0, 16), out.subarray(16, 32))
  }
  return secrets
}

/** `oneTimePublicKey` then `leafHash`: `Th` of the chain ends. */
function wotsLeaf(
  ctx: Context,
  options: { key: Ots; seed: Bytes.Bytes },
): Bytes.Bytes {
  const { key } = options
  const ends = wotsSecrets(ctx, options).map((value, i) =>
    chain(ctx, {
      chain: i,
      key,
      start: 0,
      steps: ctx.config.chainLength - 1,
      value,
    }),
  )
  return th(ctx, {
    address: {
      keypair: key.leaf,
      layer: key.layer,
      tree: key.tree,
      type: types.wotsPk,
    },
    payload: ends,
  })
}

/** `encode`: the digits of `Th(P, ADRS, message ‖ BE32(counter))` if they sum to `T`. */
function encode(
  ctx: Context,
  options: { counter: Bytes.Bytes; key: Ots; message: Bytes.Bytes },
): readonly number[] | undefined {
  const { counter, key, message } = options
  const { chainLength, targetSum, v, w } = ctx.config
  const d = th(ctx, {
    address: {
      keypair: key.leaf,
      layer: key.layer,
      tree: key.tree,
      type: types.wotsEnc,
    },
    payload: [message, counter],
  })
  // FIPS 205's `base_2b`: most significant digit of each byte first.
  const perByte = 8 / w
  const digits: number[] = []
  let sum = 0
  for (let i = 0; i < v; i++) {
    const shift = 8 - w - w * (i % perByte)
    const digit = (d[Math.floor(i / perByte)]! >> shift) & (chainLength - 1)
    digits.push(digit)
    sum += digit
  }
  return sum === targetSum ? digits : undefined
}

/** `otsSign`: the least admissible counter, then the opened chain values. */
function wotsSign(
  ctx: Context,
  options: { key: Ots; message: Bytes.Bytes; seed: Bytes.Bytes },
): Bytes.Bytes {
  const { key, message } = options
  const counter = new Uint8Array(4)
  const view = new DataView(counter.buffer)
  for (let c = 0; c < 2 ** 32; c++) {
    view.setUint32(0, c)
    const digits = encode(ctx, { counter, key, message })
    if (!digits) continue
    return Bytes.concat(
      counter,
      ...wotsSecrets(ctx, options).map((value, i) =>
        chain(ctx, { chain: i, key, start: 0, steps: digits[i]!, value }),
      ),
    )
  }
  throw new Error('No admissible WOTS+C counter.')
}

/** `treeNode` for every node: the levels of a tree from its leaves, the first being leaf `start`. */
function treeLevels(
  ctx: Context,
  options: {
    layer: number
    leaves: Bytes.Bytes[]
    start: number
    tree: number
  },
): Bytes.Bytes[][] {
  const { layer, leaves, start, tree } = options
  const levels = [leaves]
  for (let level = 1; levels[level - 1]!.length > 1; level++) {
    const below = levels[level - 1]!
    const first = Math.floor(start / 2 ** level)
    const up: Bytes.Bytes[] = []
    for (let j = 0; j < below.length / 2; j++)
      up.push(
        th(ctx, {
          address: {
            layer,
            tree,
            type: types.tree,
            word2: level,
            word3: first + j,
          },
          payload: [below[2 * j]!, below[2 * j + 1]!],
        }),
      )
    levels.push(up)
  }
  return levels
}

/**
 * `messageDigest`, `digestIndex` and `digestLeaves`: the calls
 * `H(P ‖ root ‖ m ‖ BE32(i) ‖ R)`, read as the index (the bottom layer's tree,
 * then its leaf, big-endian) and the FORS leaves (`a` bits each, most
 * significant first). `calls: 1` reads the index alone, a grinding attempt.
 */
function digest(
  ctx: Context,
  options: {
    calls?: number | undefined
    message: Bytes.Bytes
    randomizer: Bytes.Bytes
    root: Bytes.Bytes
  },
): { index: number; leaves: readonly number[] } {
  const { config, parameter } = ctx
  const { message, randomizer, root } = options
  const calls = options.calls ?? Math.ceil(config.digestBytes / 32)
  const outputs: Bytes.Bytes[] = []
  for (let i = 0; i < calls; i++)
    outputs.push(
      hash.keccak256(
        Bytes.concat(
          parameter,
          root,
          message,
          Bytes.fromNumber(i, { size: 4 }),
          randomizer,
        ),
      ),
    )
  const d = Bytes.concat(...outputs)
  const int = (start: number, count: number) => {
    let value = 0
    for (let i = 0; i < count; i++) value = value * 256 + d[start + i]!
    return value
  }
  const bottom = config.heights[0]!
  const tree = int(0, config.treeBytes) % 2 ** (config.h - bottom)
  const leaf = int(config.treeBytes, config.leafBytes) % 2 ** bottom
  const leaves: number[] = []
  if (d.length >= config.digestBytes) {
    const from = 8 * (config.treeBytes + config.leafBytes)
    for (let c = 0; c < config.k; c++) {
      let value = 0
      for (let j = 0; j < config.a; j++) {
        const p = from + config.a * c + j
        value = value * 2 + ((d[p >> 3]! >> (7 - (p & 7))) & 1)
      }
      leaves.push(value)
    }
  }
  return { index: tree * 2 ** bottom + leaf, leaves }
}

/** `R + step` as little-endian 128-bit numbers. */
function add(randomizer: Bytes.Bytes, step: Bytes.Bytes): Bytes.Bytes {
  const out = new Uint8Array(16)
  let carry = 0
  for (let i = 0; i < 16; i++) {
    const sum = randomizer[i]! + step[i]! + carry
    out[i] = sum & 0xff
    carry = sum >> 8
  }
  return out
}

/** The proven configuration a `Parameters` object names, or `undefined`. */
export function find(options: find.Options): Configuration | undefined {
  const { code, keptHeight, layerHeights, lifetime, shape } = options
  return configurations.find(
    (c) =>
      c[0] === code &&
      c[1] === lifetime &&
      c[2] === shape &&
      (keptHeight === undefined || c[4] === keptHeight) &&
      (layerHeights === undefined ||
        (c[3].length === layerHeights.length &&
          c[3].every((h, i) => h === layerHeights[i]))),
  )
}

export declare namespace find {
  type Options = {
    /** The WOTS+C code. */
    code: string
    /** The kept height, or any. */
    keptHeight?: number | undefined
    /** The layer heights, or any. */
    layerHeights?: readonly number[] | undefined
    /** The lifetime. */
    lifetime: number
    /** The shape. */
    shape: string
  }
}

/** The algorithms' view of the proven configuration a `Parameters` object names. */
export function resolve(parameters: resolve.Parameters): Config | undefined {
  const configuration = find(parameters)
  if (!configuration) return undefined
  if (configuration[5] !== parameters.forsTrees) return undefined
  if (configuration[6] !== parameters.forsHeight) return undefined
  return toConfig(configuration)
}

export declare namespace resolve {
  type Parameters = find.Options & {
    /** `a`. */
    forsHeight: number
    /** `k`. */
    forsTrees: number
    /** `b`. */
    keptHeight: number
    /** The layer heights, top layer first. */
    layerHeights: readonly number[]
  }
}
