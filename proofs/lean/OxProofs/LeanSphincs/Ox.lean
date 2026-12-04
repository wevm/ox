import EthLib.Cryptography.Sphincs

/-!
# Ox's Merkle trees for leanSPHINCS

EthLib's `Merkle.node` defines node `(z, j)` recursively, from the two subtrees
below it, and `Merkle.path` computes every sibling of a path with its own
`Merkle.node`. That recomputes subtrees: a path of a tree of height `h` builds
about `2^h` leaves, and the root builds them again.

Ox's implementations (`wasm/src/leansphincs.c` and
`src/core/internal/leanSphincs.ts`) build each tree once instead, level by
level from the leaves up, as `build_levels` and `levels` do. They read the root
and any path out of those levels. That is the one algorithm in which Ox differs
from the specification, and this file models it:

* `level h z`: level `z` of the tree of height `h`, every node of it;
* `oxRoot`: the one node of level `h`;
* `oxPath`: the node with the low bit of the index flipped, on each level from
  the leaf up (`write_path`).

`Proofs.lean` proves that they compute EthLib's nodes, root and path, for any
pure node hash and any leaves.

The second part models how Ox's key generation and signing use those trees,
step by step as `ox_leansphincs_get_public_key` and `ox_leansphincs_sign` run:

* the top tree is built once, and gives both `PK.root` and the top layer's path;
* each FORS tree is built once, and gives both its root and its opening's path;
* each lower layer's tree is built once, and gives both that layer's path and
  the root that the layer above signs.

`Proofs.lean` proves that this gives EthLib's `keyGen` and `sign`, byte for byte,
including the error, and that Ox's shift-and-mask reads of the message digest and
of a one-time key's encoding give EthLib's fields and digits.
-/

namespace OxProofs.LeanSphincs

section Merkle

variable {α : Type} [Inhabited α] (hash : Nat → Nat → α → α → α) (leaves : Nat → α)

/-- The level above `below`: node `j` hashes nodes `2j` and `2j + 1` of `below` under the
position `(z + 1, j)` of the node it computes. -/
def up (z : Nat) (below : Array α) : Array α :=
  Array.ofFn (n := below.size / 2) fun j =>
    hash (z + 1) j.val below[2 * j.val]! below[2 * j.val + 1]!

/-- Level `z` of the tree of height `h`: `2^h` leaves at level 0, then each level from the
one below it. -/
def level (h : Nat) : Nat → Array α
  | 0 => Array.ofFn (n := 2 ^ h) fun j => leaves j.val
  | z + 1 => up hash z (level h z)

/-- The root of the tree of height `h`: the one node of its top level. -/
def oxRoot (h : Nat) : α :=
  (level hash leaves h h)[0]!

/-- The path of leaf `e` in the tree of height `h`, from the leaf up: on level `z`, the node
`floor(e / 2^z) xor 1`. -/
def oxPath (h e : Nat) : Vector α h :=
  Vector.ofFn fun z => (level hash leaves h z.val)[(e >>> z.val) ^^^ 1]!

end Merkle

/-! ## Key generation and signing -/

open EthLib.Cryptography.Sphincs
open EthLib.Cryptography.Sphincs.Constants

/-! ## Reading the digests

Ox reads bits and bytes of a hash with shifts and masks, where EthLib divides and
takes remainders. -/

/-- Bit `p` of a byte string, most significant first: `(d[p >> 3] >> (7 - (p & 7))) & 1`. -/
def oxBit {k : Nat} (x : Vector UInt8 k) (p : Nat) : Nat :=
  (x[p >>> 3]!.toNat >>> (7 - (p &&& 7))) &&& 1

/-- The leaf of FORS tree `kappa`: ten bits from bit `10 kappa`, most significant first. -/
def oxDigestLeaf (d : MessageDigest) (kappa : Nat) : Nat :=
  (List.range FORS_HEIGHT).foldl (fun value j => 2 * value + oxBit d (FORS_HEIGHT * kappa + j)) 0

/-- The index the digest names: `(((d[30] << 16) | (d[31] << 8) | d[32]) & (2^18 - 1)) << 8`,
plus `d[33]`. -/
def oxDigestIndex (d : MessageDigest) : Nat :=
  ((((d[30].toNat <<< 16) ||| (d[31].toNat <<< 8) ||| d[32].toNat) &&& (2 ^ 18 - 1)) <<< 8) +
    d[33].toNat

/-- Digit `i` of a one-time key's encoding: `(d[i >> 2] >> (6 - 2 (i & 3))) & 3`. -/
def oxDigit (x : Digest) (i : Nat) : Nat :=
  (x[i >>> 2]!.toNat >>> (6 - 2 * (i &&& 3))) &&& 3

/-- The root of tree `tree` of a layer, from its levels (`hypertree_levels`). -/
def oxTreeRoot (pkSeed : PkSeed) (prf : Prf Id) (layer : Layer) (tree : Nat) : Digest :=
  oxRoot (nodeHash hashId pkSeed layer tree) (leaves hashId pkSeed prf layer tree) layer.height

/-- The path of key `e` of tree `tree` of a layer, from the same levels (`write_path`). -/
def oxTreePath (pkSeed : PkSeed) (prf : Prf Id) (layer : Layer) (tree e : Nat) :
    Vector Digest layer.height :=
  oxPath (nodeHash hashId pkSeed layer tree) (leaves hashId pkSeed prf layer tree)
    layer.height e

/-- The root of FORS tree `kappa` of instance `idx`, from its levels (`build_levels`). -/
def oxForsRoot (pkSeed : PkSeed) (prf : Prf Id) (idx : Nat) (kappa : Fin FORS_TREES) :
    Digest :=
  oxRoot (forsNodeHash hashId pkSeed idx kappa) (forsLeaves hashId pkSeed prf idx kappa)
    FORS_HEIGHT

/-- The opening of FORS tree `kappa` at leaf `s`: the leaf's secret, recomputed, and the path
from the same levels as the root. -/
def oxTreeOpen (pkSeed : PkSeed) (prf : Prf Id) (idx : Nat) (kappa : Fin FORS_TREES)
    (s : Fin (2 ^ FORS_HEIGHT)) : TreeOpening where
  secret := forsSecret prf idx kappa s.val
  path := oxPath (forsNodeHash hashId pkSeed idx kappa) (forsLeaves hashId pkSeed prf idx kappa)
    FORS_HEIGHT s.val

/-- One layer's signature: the one-time signature, and the path from the levels of tree `tree`,
the tree Ox built for this layer. -/
def oxSignLayer (pkSeed : PkSeed) (prf : Prf Id) (layer : Layer) (idx tree : Nat)
    (msg : Digest) : Except SphincsError (LayerSignature layer) :=
  let key := OtsKey.ofIndex layer idx
  match (otsSign hashId pkSeed prf key msg).run with
  | none => .error (.noAdmissibleEncoding layer)
  | some (counter, chainValues) =>
    .ok { counter, chainValues, path := oxTreePath pkSeed prf layer tree key.leaf }

/-- Key generation as Ox runs it: `PK.seed`, then the root of the top tree's levels. -/
def oxKeyGen (seed : Seed) : SecretKey × PublicKey :=
  let pkSeed := (expandKey hashId seed).run.pkSeed
  (⟨seed⟩, { pkSeed, root := oxTreeRoot pkSeed (prf hashId pkSeed seed) .top 0 })

/-- Signing from the randomizer on, as Ox runs it, with `root` the root of the top tree's levels.

1. The digest.
2. Each FORS tree, built once: its root and its opening.
3. The bottom and middle layers, each signing with the path of the tree its key names, whose
   root the layer above signs; then the top layer, with the top tree's levels. -/
def oxSignDerived (pkSeed : PkSeed) (prf : Prf Id) (root : Digest) (rho : Randomizer)
    (msg : Message) : Except SphincsError Signature := do
  let d := (hMsg hashId rho pkSeed root msg).run
  let idx := digestIndex d
  let fors := Vector.ofFn fun kappa => oxTreeOpen pkSeed prf idx kappa (digestLeaves d)[kappa]
  let forsPk := (forsPkFromRoots hashId pkSeed idx
    (Vector.ofFn fun kappa => oxForsRoot pkSeed prf idx kappa)).run
  let bottomTree := (OtsKey.ofIndex .bottom idx).tree
  let middleTree := (OtsKey.ofIndex .middle idx).tree
  let bottom ← oxSignLayer pkSeed prf .bottom idx bottomTree forsPk
  let middle ← oxSignLayer pkSeed prf .middle idx middleTree
    (oxTreeRoot pkSeed prf .bottom bottomTree)
  let top ← oxSignLayer pkSeed prf .top idx 0 (oxTreeRoot pkSeed prf .middle middleTree)
  return { randomizer := rho, fors, bottom, middle, top }

/-- Signing as Ox runs it: the top tree is built once, for `PK.root` and for the top layer's
path; then the randomizer, then `oxSignDerived`. -/
def oxSign (sk : SecretKey) (msg : Message) : Except SphincsError Signature :=
  let key := (expandKey hashId sk.seed).run
  let secrets := prf hashId key.pkSeed sk.seed
  oxSignDerived key.pkSeed secrets (oxTreeRoot key.pkSeed secrets .top 0)
    (prfMsg hashId key.skPrf key.pkSeed msg).run msg

end OxProofs.LeanSphincs
