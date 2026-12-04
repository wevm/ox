/-!
# leanSPHINCS: the scheme, transcribed from sphincs.art's Lean model

leanSPHINCS (<https://github.com/TomWambsgans/sphincs.art> at `8fdce4c`,
`formal/sphincs`, MIT OR Apache-2.0, after leanVM's leanSPHINCS) is a stateless
hash-based signature: FORS few-time signatures under a hypertree of WOTS+C
one-time keys, over Keccak-256, with FIPS 205's address layout. Its Lean
library (`FORS/Scheme.lean`) defines the scheme as programs over a random
oracle and proves, for 59 configurations, 127-bit SUF-CMA security in the
random-oracle model.

That library builds on Mathlib and VCVio, which this project does not use, so
it cannot be imported here. This file is a transcription of the executable
part of `FORS/Scheme.lean`: the parameters, the hash-input layout, `Concrete`
(the verifier) and `Seeded` (key generation and signing), definition for
definition and under the same names, with four mechanical changes:

* the random oracle `HasQuery HashSpec m` of VCVio is the class `HashQuery m`
  below, one function from bytes to a 32-byte output;
* Mathlib's `∑ i : Fin n, f i` is `finSum f`, a fold over `List.ofFn`;
* the proofs inside definitions (index bounds) use core lemmas and `omega`
  instead of `ring` and `positivity`;
* the bit widths (`digestBits`, …) are `abbrev`s, so that rewriting sees
  `BitVec digestBits` as the `BitVec (8 * 16)` that `bytesLE 16` takes.

`keygenFromSeed` is generic in the monad here; upstream it is an
`OracleComp HashSpec` program, which is the same program in the free monad.

Upstream's own definitions, instantiated with this project's Keccak-256 and
run on the vectors of `Vectors.lean`, give the same keys and signatures; see
`proofs/lean/README.md`. The security theorems are not transcribed: they are
statements about the random oracle, not about the functions Ox computes.
-/

namespace OxProofs.LeanSphincs

universe u

/-- `Fin.cases` in constant time. Core's `Fin.cases` goes through `Fin.induction`,
which evaluates every index below the one asked for, so a function built by
nested `Fin.cases` (as `sequenceFin` builds its results) costs time exponential
in its length when it runs. -/
def finCasesFast {n : Nat} {motive : Fin (n + 1) → Sort u} (zero : motive 0)
    (succ : ∀ i : Fin n, motive i.succ) : ∀ i : Fin (n + 1), motive i
  | ⟨0, _⟩ => zero
  | ⟨i + 1, h⟩ => succ ⟨i, Nat.lt_of_succ_lt_succ h⟩

/-- The compiler runs `finCasesFast` for `Fin.cases`; the two are equal, so
this changes how the vectors are computed, not what they are. -/
@[csimp] theorem finCases_eq_fast : @Fin.cases = @finCasesFast := by
  funext n motive zero succ i
  match i with
  | ⟨0, _⟩ => rfl
  | ⟨i + 1, h⟩ => rfl


/-! ## The instance: parameters, types, and hash-input layout -/

abbrev digestBits : Nat := 128
abbrev hashOutputBits : Nat := 256
abbrev messageBits : Nat := 256
abbrev publicParameterBits : Nat := 128
abbrev counterBits : Nat := 32
/-- Randomizers tried per signature (`ctr` is a `u32`), `A_max`. -/
def digestAttemptLimit : Nat := 2 ^ 32
/-- Encoding counters tried per signature, `C_max`. -/
def encodingAttemptLimit : Nat := 2 ^ 32

/-- The key's shape and lifetime (upstream `FORS.Params`). The index has
`totalHeight = h` bits. The key is a hypertree of `numLayers = d` layers, every
layer below the top one of height `lowerHeight ≥ 6`. Its top layer keeps a
subtree of `2^subtreeHeight` leaves. Its WOTS+C code has `numChains = v` chains
of `2^winternitzBits` positions and the target sum `targetSum`. -/
class Params where
  totalHeight : Nat
  numLayers : Nat
  /-- `k`, the number of FORS trees. -/
  forsTrees : Nat
  /-- `a`, the height of a FORS tree. -/
  forsHeight : Nat
  /-- The height of every layer below the top one. -/
  lowerHeight : Nat
  subtreeHeight : Nat
  signatureLimit : Nat
  /-- `w`, the bits of a WOTS+C digit: a chain has `2^w` positions. -/
  winternitzBits : Nat
  /-- `v`, the chains of a WOTS+C key: `v w = 128`. -/
  numChains : Nat
  /-- `T`, the digit sum of a WOTS+C codeword. -/
  targetSum : Nat
  code : (winternitzBits = 2 ∧ numChains = 64 ∧ targetSum = 128) ∨
    (winternitzBits = 4 ∧ numChains = 32 ∧ targetSum = 301)
  numLayers_pos : 0 < numLayers
  lowerHeight_ge : 6 ≤ lowerHeight
  lower_le : lowerHeight * numLayers ≤ totalHeight
  totalHeight_le : totalHeight ≤ 28
  below_le : lowerHeight * (numLayers - 1) ≤ subtreeHeight
  subtreeHeight_le : subtreeHeight ≤ totalHeight
  forsTrees_pos : 0 < forsTrees
  forsTrees_le : forsTrees ≤ numChains
  forsHeight_ge : 2 ≤ forsHeight
  forsHeight_le : forsHeight ≤ 13

export Params (totalHeight numLayers forsTrees forsHeight lowerHeight subtreeHeight signatureLimit
  winternitzBits numChains targetSum)

/-- A pruned key: one tree of height `h` whose key generation builds a kept
subtree of height `b`, WOTS+C keys of 64 chains of length 4. -/
abbrev Params.pruned (h b k a N : Nat) (hh : h ≤ 28 := by decide) (h6 : 6 ≤ h := by decide)
    (hb : b ≤ h := by decide) (hk : 0 < k := by decide) (hk' : k ≤ 64 := by decide)
    (ha : 2 ≤ a := by decide) (ha' : a ≤ 12 := by decide) : Params where
  totalHeight := h
  numLayers := 1
  forsTrees := k
  forsHeight := a
  lowerHeight := 6
  subtreeHeight := b
  signatureLimit := N
  winternitzBits := 2
  numChains := 64
  targetSum := 128
  code := Or.inl ⟨rfl, rfl, rfl⟩
  numLayers_pos := Nat.one_pos
  lowerHeight_ge := Nat.le_refl 6
  lower_le := by omega
  totalHeight_le := hh
  below_le := Nat.zero_le b
  subtreeHeight_le := hb
  forsTrees_pos := hk
  forsTrees_le := hk'
  forsHeight_ge := ha
  forsHeight_le := by omega

/-- A layered key: `d` layers, the lower ones of height `ℓ`, all built. -/
abbrev Params.layered (h d ℓ k a N : Nat) (hd : 0 < d := by decide) (hℓ : 6 ≤ ℓ := by decide)
    (hle : ℓ * d ≤ h := by decide) (hh : h ≤ 28 := by decide) (hk : 0 < k := by decide)
    (hk' : k ≤ 64 := by decide) (ha : 2 ≤ a := by decide) (ha' : a ≤ 12 := by decide) : Params where
  totalHeight := h
  numLayers := d
  forsTrees := k
  forsHeight := a
  lowerHeight := ℓ
  subtreeHeight := h
  signatureLimit := N
  winternitzBits := 2
  numChains := 64
  targetSum := 128
  code := Or.inl ⟨rfl, rfl, rfl⟩
  numLayers_pos := hd
  lowerHeight_ge := hℓ
  lower_le := hle
  totalHeight_le := hh
  below_le := Nat.le_trans (Nat.mul_le_mul_left ℓ (Nat.sub_le d 1)) hle
  subtreeHeight_le := Nat.le_refl h
  forsTrees_pos := hk
  forsTrees_le := hk'
  forsHeight_ge := ha
  forsHeight_le := by omega

/-- A compact pruned key: 32 chains of length 16, target sum 301. -/
abbrev Params.compactPruned (h b k a N : Nat) (hh : h ≤ 28 := by decide) (h6 : 6 ≤ h := by decide)
    (hb : b ≤ h := by decide) (hk : 0 < k := by decide) (hk' : k ≤ 32 := by decide)
    (ha : 2 ≤ a := by decide) (ha' : a ≤ 13 := by decide) : Params where
  totalHeight := h
  numLayers := 1
  forsTrees := k
  forsHeight := a
  lowerHeight := 6
  subtreeHeight := b
  signatureLimit := N
  winternitzBits := 4
  numChains := 32
  targetSum := 301
  code := Or.inr ⟨rfl, rfl, rfl⟩
  numLayers_pos := Nat.one_pos
  lowerHeight_ge := Nat.le_refl 6
  lower_le := by omega
  totalHeight_le := hh
  below_le := Nat.zero_le b
  subtreeHeight_le := hb
  forsTrees_pos := hk
  forsTrees_le := hk'
  forsHeight_ge := ha
  forsHeight_le := ha'

/-- A compact layered key: 32 chains of length 16, target sum 301. -/
abbrev Params.compactLayered (h d ℓ k a N : Nat) (hd : 0 < d := by decide) (hℓ : 6 ≤ ℓ := by decide)
    (hle : ℓ * d ≤ h := by decide) (hh : h ≤ 28 := by decide) (hk : 0 < k := by decide)
    (hk' : k ≤ 32 := by decide) (ha : 2 ≤ a := by decide) (ha' : a ≤ 13 := by decide) : Params where
  totalHeight := h
  numLayers := d
  forsTrees := k
  forsHeight := a
  lowerHeight := ℓ
  subtreeHeight := h
  signatureLimit := N
  winternitzBits := 4
  numChains := 32
  targetSum := 301
  code := Or.inr ⟨rfl, rfl, rfl⟩
  numLayers_pos := hd
  lowerHeight_ge := hℓ
  lower_le := hle
  totalHeight_le := hh
  below_le := Nat.le_trans (Nat.mul_le_mul_left ℓ (Nat.sub_le d 1)) hle
  subtreeHeight_le := Nat.le_refl h
  forsTrees_pos := hk
  forsTrees_le := hk'
  forsHeight_ge := ha
  forsHeight_le := ha'

/-- `∑ i : Fin n, f i` (Mathlib's notation upstream). -/
def finSum {n : Nat} (f : Fin n → Nat) : Nat := (List.ofFn f).sum

variable [Params]

/-- The positions of a WOTS+C chain, `2^w`. -/
def chainLength : Nat := 2 ^ winternitzBits

/-- The chains come in pairs. -/
theorem numChains_even : numChains = 2 * (numChains / 2) := by
  rcases Params.code with ⟨-, hv, -⟩ | ⟨-, hv, -⟩ <;> omega

/-- The height of the top layer, the tallest: `h - lowerHeight (d - 1)`. -/
def maxLayerHeight : Nat := totalHeight - lowerHeight * (numLayers - 1)

abbrev MasterSeed := BitVec 256
abbrev Digest := BitVec digestBits
abbrev HashOutput := BitVec hashOutputBits
abbrev Message := BitVec messageBits
abbrev PublicParameter := BitVec publicParameterBits
abbrev Randomness := Digest
abbrev Counter := BitVec counterBits
/-- A layer, `0` being the top one. -/
abbrev Layer := Fin numLayers
abbrev Index := Fin (2 ^ totalHeight)
abbrev TreeIndex := Fin (2 ^ totalHeight)
abbrev LeafIndex := Fin (2 ^ maxLayerHeight)
abbrev ChainIndex := Fin numChains
abbrev ChainPair := Fin (numChains / 2)
abbrev Digit := Fin chainLength
abbrev ChainStep := Fin (chainLength - 1)
abbrev Encoding := ChainIndex → Digit
abbrev HashInput := List UInt8

abbrev FTree := Fin forsTrees
abbrev FLeaf := Fin (2 ^ forsHeight)
abbrev FLevel := Fin forsHeight
abbrev FPair := Fin (2 ^ (forsHeight - 1))

/-- The height of a layer. -/
def layerHeight (lay : Layer) : Nat := if lay.val = 0 then maxLayerHeight else lowerHeight

def topLayer : Layer := ⟨0, Params.numLayers_pos⟩

/-- The bottom layer, whose WOTS+C keys sign the FORS keys. -/
def bottomLayer : Layer := ⟨numLayers - 1, Nat.sub_lt Params.numLayers_pos Nat.one_pos⟩

/-- `sum_{j > lay} h_j`, the index bits below layer `lay`. -/
def heightBelow (lay : Layer) : Nat := lowerHeight * (numLayers - 1 - lay.val)

/-- Keep the first 128 output bits, the low bits of the little-endian bit vector. -/
def truncateHash (output : HashOutput) : Digest :=
  output.extractLsb' 0 digestBits

/-- The second 16 bytes of a hash output. -/
def upperHash (output : HashOutput) : Digest :=
  output.extractLsb' digestBits digestBits

/-- The half of a hash output that starts chain `n`. -/
def hashHalf (n : Nat) (output : HashOutput) : Digest :=
  if n % 2 = 0 then truncateHash output else upperHash output

/-! ### The message digest -/

def bottomHeight : Nat := layerHeight bottomLayer

/-- `MD = ⌈k a / 8⌉`. -/
def forsMessageBytes : Nat := (forsTrees * forsHeight + 7) / 8

/-- `TB = ⌈(h - h_bottom) / 8⌉`. -/
def treeIndexBytes : Nat := (totalHeight - bottomHeight + 7) / 8

/-- `LB = ⌈h_bottom / 8⌉`. -/
def leafIndexBytes : Nat := (bottomHeight + 7) / 8

/-- `DIGEST_BYTES = TB + LB + MD`. -/
def digestBytes : Nat := treeIndexBytes + leafIndexBytes + forsMessageBytes

def messageDigestBits : Nat := 8 * digestBytes

/-- `⌈DIGEST_BYTES / 32⌉`. -/
def digestCalls : Nat := (digestBytes + 31) / 32

theorem forsMessageBytes_pos : 0 < forsMessageBytes := by
  have hk := Params.forsTrees_pos
  have ha := Params.forsHeight_ge
  unfold forsMessageBytes
  have : 1 ≤ forsTrees * forsHeight := Nat.mul_pos hk (by omega)
  omega

theorem digestCalls_pos : 0 < digestCalls := by
  have := forsMessageBytes_pos
  unfold digestCalls digestBytes
  omega

abbrev DigestCall := Fin digestCalls

def firstCall : DigestCall := ⟨0, digestCalls_pos⟩

abbrev MessageDigest := BitVec messageDigestBits

/-- The outputs of the digest calls as one number. -/
def digestValue (outputs : DigestCall → HashOutput) : Nat :=
  finSum fun call : DigestCall => (outputs call).toNat * 2 ^ (hashOutputBits * call.val)

/-- The first `DIGEST_BYTES` bytes of the concatenated calls. -/
def truncateMessageDigest (outputs : DigestCall → HashOutput) : MessageDigest :=
  BitVec.ofNat messageDigestBits (digestValue outputs)

abbrev ForsKey := Digest

/-- `pk = (root, P)`. -/
structure PublicKey where
  root : Digest
  parameter : PublicParameter

/-- The WOTS+C signature and authentication path. -/
structure LayerSignature (lay : Layer) where
  counter : Counter
  chainValues : ChainIndex → Digest
  path : Fin (layerHeight lay) → Digest

/-- The opening of one FORS tree. -/
structure TreeOpening where
  secret : Digest
  path : Fin forsHeight → Digest

/-- The randomizer, the FORS opening, and every layer's WOTS+C signature and path. -/
structure Signature where
  randomness : Randomness
  fors : FTree → TreeOpening
  layers : (lay : Layer) → LayerSignature lay

/-- Serialize a bit vector into bytes, least significant byte first. -/
def bytesLE (byteCount : Nat) (value : BitVec (8 * byteCount)) : List UInt8 :=
  List.ofFn fun index : Fin byteCount =>
    UInt8.ofBitVec (value.extractLsb' (8 * index.val) 8)

/-- Serialize a bit vector into bytes, most significant byte first (FIPS 205's `toByte`). -/
def bytesBE (byteCount : Nat) (value : BitVec (8 * byteCount)) : List UInt8 :=
  (bytesLE byteCount value).reverse

/-- FIPS 205's `ADRS`. -/
structure TweakFields where
  layer : BitVec 32
  tree : BitVec 96
  type : BitVec 32
  keypair : BitVec 32
  word2 : BitVec 32
  word3 : BitVec 32

/-- The 32 address bytes (FIPS 205 §4.2). -/
def fieldBytes (fields : TweakFields) : HashInput :=
  bytesBE 4 fields.layer ++ bytesBE 12 fields.tree ++ bytesBE 4 fields.type ++
    bytesBE 4 fields.keypair ++ bytesBE 4 fields.word2 ++ bytesBE 4 fields.word3

def globalFields (type word2 word3 : Nat) : TweakFields :=
  ⟨0, 0, BitVec.ofNat 32 type, 0, BitVec.ofNat 32 word2, BitVec.ofNat 32 word3⟩

/-- The layers are counted from the bottom on the wire. -/
def layerAddress (lay : Layer) : Nat := numLayers - 1 - lay.val

def treeFields (type : Nat) (lay : Layer) (tree : TreeIndex) (keypair word2 word3 : Nat) : TweakFields :=
  ⟨BitVec.ofNat 32 (layerAddress lay), BitVec.ofNat 96 tree.val, BitVec.ofNat 32 type,
    BitVec.ofNat 32 keypair, BitVec.ofNat 32 word2, BitVec.ofNat 32 word3⟩

theorem layerHeight_le (lay : Layer) : layerHeight lay ≤ maxLayerHeight := by
  unfold layerHeight
  split
  · exact Nat.le_refl _
  · have h1 := Params.lower_le
    have h2 := Params.numLayers_pos
    unfold maxLayerHeight
    have : lowerHeight * numLayers = lowerHeight * (numLayers - 1) + lowerHeight := by
      rw [← Nat.mul_succ]; congr 1; omega
    omega

/-! ### FORS addresses -/

def instanceTree (index : Index) : TreeIndex :=
  ⟨index.val / 2 ^ layerHeight bottomLayer, Nat.lt_of_le_of_lt (Nat.div_le_self _ _) index.isLt⟩

def instanceKeypair (index : Index) : LeafIndex :=
  ⟨index.val % 2 ^ layerHeight bottomLayer,
    Nat.lt_of_lt_of_le (Nat.mod_lt _ (Nat.two_pow_pos _))
      (Nat.pow_le_pow_right (by decide) (layerHeight_le bottomLayer))⟩

def instanceFields (type : Nat) (index : Index) (word2 word3 : Nat) : TweakFields :=
  treeFields type bottomLayer (instanceTree index) (instanceKeypair index) word2 word3

/-- `κ 2^(a - z) + j`. -/
def forsTreeIndex (κ : FTree) (height node : Nat) : Nat := κ.val * 2 ^ (forsHeight - height) + node

inductive HashDomain where
  | chain (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex) (chainIdx : ChainIndex) (step : ChainStep)
  | leaf (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
  | node (lay : Layer) (tree : TreeIndex) (level : Nat) (nodeIdx : Nat)
  | encoding (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
  | forsLeaf (index : Index) (κ : FTree) (leaf : FLeaf)
  | forsNode (index : Index) (κ : FTree) (level : FLevel) (node : FLeaf)
  | forsRoots (index : Index)

def hashDomainFields : HashDomain → TweakFields
  | .chain lay tree leaf chainIdx step => treeFields 0 lay tree leaf chainIdx step
  | .leaf lay tree leaf => treeFields 1 lay tree leaf 0 0
  | .node lay tree level nodeIdx => treeFields 2 lay tree 0 level nodeIdx
  | .encoding lay tree leaf => treeFields 7 lay tree leaf 0 0
  | .forsLeaf index κ leaf => instanceFields 3 index 0 (forsTreeIndex κ 0 leaf.val)
  | .forsNode index κ level node =>
      instanceFields 3 index (level.val + 1) (forsTreeIndex κ (level.val + 1) node.val)
  | .forsRoots index => instanceFields 4 index 0 0

def tweakBytes (domain : HashDomain) : HashInput :=
  fieldBytes (hashDomainFields domain)

/-- `P || ADRS || payload`. -/
def tweakableHashInput (parameter : PublicParameter) (domain : HashDomain)
    (message : HashInput) : HashInput :=
  bytesLE 16 parameter ++ tweakBytes domain ++ message

/-! ### The inputs without an address -/

/-- The 11 ASCII bytes of `leanSPHINCS`. -/
def seedTag : HashInput := [108, 101, 97, 110, 83, 80, 72, 73, 78, 67, 83]

/-- `tag || S || domain` (44 bytes). -/
def seedHashInput (seed : MasterSeed) (domain : UInt8) : HashInput :=
  seedTag ++ bytesLE 32 seed ++ [domain]

/-- `M' = 0x00 || len(ctx) || ctx || m` (45 bytes). -/
def framedMessage (message : Message) : HashInput :=
  [0, 11] ++ seedTag ++ bytesLE 32 message

/-- `SK.prf || P || M'` (93 bytes). -/
def randomizerHashInput (prf : HashOutput) (parameter : PublicParameter)
    (message : Message) : HashInput :=
  bytesLE 32 prf ++ bytesLE 16 parameter ++ framedMessage message

/-- `P || root || m || BE32(call) || R` (84 bytes). -/
def messageDigestInput (parameter : PublicParameter) (root : Digest) (message : Message)
    (randomness : Randomness) (call : DigestCall) : HashInput :=
  bytesLE 16 parameter ++ bytesLE 16 root ++ bytesLE 32 message ++
    bytesBE 4 (BitVec.ofNat 32 call.val) ++ bytesLE 16 randomness

def chainPair (chain : ChainIndex) : ChainPair :=
  ⟨chain.val / 2, by have h := chain.isLt; have := numChains_even; omega⟩

theorem two_pow_forsHeight : 2 ^ forsHeight = 2 * 2 ^ (forsHeight - 1) := by
  have := Params.forsHeight_ge
  rw [← Nat.pow_succ']
  congr 1
  omega

def leafPair (leaf : FLeaf) : FPair :=
  ⟨leaf.val / 2, by have := leaf.isLt; have := two_pow_forsHeight; omega⟩

def pairOfNat (node : Nat) : FPair :=
  ⟨node % 2 ^ (forsHeight - 1), Nat.mod_lt _ (Nat.two_pow_pos _)⟩

inductive KeygenDomain where
  | ots (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex) (pair : ChainPair)
  | fors (index : Index) (κ : FTree) (pair : FPair)
  | surrogate (level : Fin maxLayerHeight)

def keygenDomainFields : KeygenDomain → TweakFields
  | .ots lay tree leaf pair => treeFields 5 lay tree leaf (2 * pair.val) 0
  | .fors index κ pair => instanceFields 6 index 0 (forsTreeIndex κ 0 (2 * pair.val))
  | .surrogate level => globalFields 11 level 0

/-- `P || ADRS || S` (80 bytes). -/
def keygenHashInput (parameter : PublicParameter) (domain : KeygenDomain)
    (seed : MasterSeed) : HashInput :=
  bytesLE 16 parameter ++ fieldBytes (keygenDomainFields domain) ++ bytesLE 32 seed

/-! ### The target-sum code -/

namespace TargetSum

def sum (x : Encoding) : Nat := finSum fun i => (x i).val

def Valid (x : Encoding) : Prop := sum x = targetSum

instance : DecidablePred Valid :=
  fun x => inferInstanceAs (Decidable (sum x = targetSum))

/-- FIPS 205's `base_2b`: chunk `i` is bits `8 - w - w (i mod (8 / w))` and up of byte `i / (8 / w)`. -/
def digitOffset (i : ChainIndex) : Nat :=
  8 * (i.val / (8 / winternitzBits)) + (8 - winternitzBits) - winternitzBits * (i.val % (8 / winternitzBits))

def digestEncoding (digest : Digest) : Encoding :=
  fun i => (digest.extractLsb' (digitOffset i) winternitzBits).toFin

def decodeDigest (digest : Digest) : Option Encoding :=
  if Valid (digestEncoding digest) then some (digestEncoding digest) else none

end TargetSum

/-! ## The algorithms -/

/-- The hash oracle: VCVio's `HasQuery HashSpec m` upstream. -/
class HashQuery (m : Type → Type) where
  query : HashInput → m HashOutput

namespace Concrete

def sequenceFin {m : Type → Type} [Monad m] {α : Type} {n : Nat}
    (computation : Fin n → m α) : m (Fin n → α) :=
  match n with
  | 0 => pure Fin.elim0
  | n + 1 => do
      let head ← computation 0
      let tail ← sequenceFin fun index : Fin n => computation index.succ
      return Fin.cases head tail

variable {m : Type → Type} [Monad m] [HashQuery m]

def oracleHash (input : HashInput) : m HashOutput :=
  HashQuery.query input

/-- `Th(P, tw, M) = Truncate_n(H(P || tw || M))`. -/
def tweakableHash (parameter : PublicParameter) (domain : HashDomain) (payload : HashInput) :
    m Digest := do
  let output ← oracleHash (tweakableHashInput parameter domain payload)
  return truncateHash output

def treeIndexAt (index : Index) (lay : Layer) : TreeIndex :=
  ⟨index.val / 2 ^ (heightBelow lay + layerHeight lay),
    Nat.lt_of_le_of_lt (Nat.div_le_self _ _) index.isLt⟩

def childTree (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex) : TreeIndex :=
  ⟨(tree.val * 2 ^ layerHeight lay + leaf.val) % 2 ^ totalHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩

def leafIndexAt (index : Index) (lay : Layer) : LeafIndex :=
  ⟨index.val / 2 ^ heightBelow lay % 2 ^ layerHeight lay,
    Nat.lt_of_lt_of_le (Nat.mod_lt _ (Nat.two_pow_pos _))
      (Nat.pow_le_pow_right (by decide) (layerHeight_le lay))⟩

def leafOfNat (value : Nat) : LeafIndex :=
  ⟨value % 2 ^ maxLayerHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩

def chainWalk (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (chainIdx : ChainIndex) : Nat → Nat → Digest → m Digest
  | _, 0, value => pure value
  | start, steps + 1, value => do
      let previous ← chainWalk parameter lay tree leaf chainIdx start steps value
      if hstep : start + steps < chainLength - 1 then
        tweakableHash parameter (.chain lay tree leaf chainIdx ⟨start + steps, hstep⟩)
          (bytesLE 16 previous)
      else
        pure 0

def recoverChain (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (chainIdx : ChainIndex) (digit : Digit) (value : Digest) : m Digest :=
  chainWalk parameter lay tree leaf chainIdx digit.val (chainLength - 1 - digit.val) value

def leafPayload (endpoints : ChainIndex → Digest) : HashInput :=
  (List.ofFn endpoints).flatMap (bytesLE 16)

def leafHash (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (endpoints : ChainIndex → Digest) : m Digest :=
  tweakableHash parameter (.leaf lay tree leaf) (leafPayload endpoints)

def nodePayload (left right : Digest) : HashInput :=
  bytesLE 16 left ++ bytesLE 16 right

def rootsPayload (roots : FTree → Digest) : HashInput :=
  (List.ofFn roots).flatMap (bytesLE 16)

def rootPayload (root : Digest) : HashInput := bytesLE 16 root

def encode (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (message : HashInput) (counter : Counter) : m (Option Encoding) := do
  let digest ← tweakableHash parameter (.encoding lay tree leaf)
    (message ++ bytesBE 4 counter)
  return TargetSum.decodeDigest digest

def otsLeaf (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (message : HashInput) (counter : Counter) (values : ChainIndex → Digest) : m (Option Digest) := do
  let some encoding ← encode parameter lay tree leaf message counter | return none
  let endpoints ← sequenceFin fun chainIdx =>
    recoverChain parameter lay tree leaf chainIdx (encoding chainIdx) (values chainIdx)
  let value ← leafHash parameter lay tree leaf endpoints
  return some value

def treeFold (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (path : Nat → Digest) : Nat → Digest → m Digest
  | 0, value => pure value
  | levels + 1, value => do
      let current ← treeFold parameter lay tree leaf path levels value
      let sibling := path levels
      let nodeIdx := leaf.val / 2 ^ (levels + 1)
      if leaf.val.testBit levels then
        tweakableHash parameter (.node lay tree (levels + 1) nodeIdx) (nodePayload sibling current)
      else
        tweakableHash parameter (.node lay tree (levels + 1) nodeIdx) (nodePayload current sibling)

def forsLeafHash (parameter : PublicParameter) (index : Index) (κ : FTree) (leaf : FLeaf)
    (secret : Digest) : m Digest :=
  tweakableHash parameter (.forsLeaf index κ leaf) (bytesLE 16 secret)

def forsFold (parameter : PublicParameter) (index : Index) (κ : FTree) (leaf : FLeaf)
    (path : Fin forsHeight → Digest) : Nat → Digest → m Digest
  | 0, value => pure value
  | levels + 1, value => do
      let current ← forsFold parameter index κ leaf path levels value
      if hlevel : levels < forsHeight then
        let sibling := path ⟨levels, hlevel⟩
        let node : FLeaf := ⟨leaf.val / 2 ^ (levels + 1),
          Nat.lt_of_le_of_lt (Nat.div_le_self _ _) leaf.isLt⟩
        if leaf.val.testBit levels then
          tweakableHash parameter (.forsNode index κ ⟨levels, hlevel⟩ node) (nodePayload sibling current)
        else
          tweakableHash parameter (.forsNode index κ ⟨levels, hlevel⟩ node) (nodePayload current sibling)
      else
        pure 0

def treeRecover (parameter : PublicParameter) (index : Index) (κ : FTree) (leaf : FLeaf)
    (opening : TreeOpening) : m Digest := do
  let value ← forsLeafHash parameter index κ leaf opening.secret
  forsFold parameter index κ leaf opening.path forsHeight value

def forsRootsHash (parameter : PublicParameter) (index : Index) (roots : FTree → Digest) : m ForsKey :=
  tweakableHash parameter (.forsRoots index) (rootsPayload roots)

def forsRecover (parameter : PublicParameter) (index : Index) (leaves : FTree → FLeaf)
    (opening : FTree → TreeOpening) : m ForsKey := do
  let roots ← sequenceFin fun κ => treeRecover parameter index κ (leaves κ) (opening κ)
  forsRootsHash parameter index roots

def messageDigestCall (parameter : PublicParameter) (root : Digest) (message : Message)
    (randomness : Randomness) (call : DigestCall) : m HashOutput :=
  oracleHash (messageDigestInput parameter root message randomness call)

def messageDigest (parameter : PublicParameter) (root : Digest) (message : Message)
    (randomness : Randomness) : m MessageDigest := do
  let outputs ← sequenceFin fun call => messageDigestCall parameter root message randomness call
  return truncateMessageDigest outputs

def digestByte (digest : MessageDigest) (i : Nat) : Nat := digest.toNat / 2 ^ (8 * i) % 256

/-- FIPS 205's `toInt` of `count` bytes from byte `start`. -/
def digestInt (digest : MessageDigest) (start count : Nat) : Nat :=
  finSum fun i : Fin count => digestByte digest (start + (count - 1 - i.val)) * 256 ^ i.val

def digestTree (digest : MessageDigest) : Nat :=
  digestInt digest 0 treeIndexBytes % 2 ^ (totalHeight - bottomHeight)

def digestKeypair (digest : MessageDigest) : Nat :=
  digestInt digest treeIndexBytes leafIndexBytes % 2 ^ bottomHeight

def digestLeaves (digest : MessageDigest) : FTree → FLeaf := fun κ =>
  ⟨digestInt digest (treeIndexBytes + leafIndexBytes) forsMessageBytes /
      2 ^ (8 * forsMessageBytes - forsHeight * (κ.val + 1)) % 2 ^ forsHeight,
    Nat.mod_lt _ (Nat.two_pow_pos _)⟩

theorem bottomHeight_le : bottomHeight ≤ totalHeight :=
  Nat.le_trans (layerHeight_le bottomLayer) (Nat.sub_le _ _)

def digestIndex (digest : MessageDigest) : Index :=
  ⟨digestTree digest * 2 ^ bottomHeight + digestKeypair digest, by
    have ht : digestTree digest < 2 ^ (totalHeight - bottomHeight) := Nat.mod_lt _ (Nat.two_pow_pos _)
    have hk : digestKeypair digest < 2 ^ bottomHeight := Nat.mod_lt _ (Nat.two_pow_pos _)
    have hsplit : (2 : Nat) ^ totalHeight = 2 ^ (totalHeight - bottomHeight) * 2 ^ bottomHeight := by
      rw [← Nat.pow_add, Nat.sub_add_cancel bottomHeight_le]
    rw [hsplit]
    calc digestTree digest * 2 ^ bottomHeight + digestKeypair digest
        < digestTree digest * 2 ^ bottomHeight + 2 ^ bottomHeight := by omega
      _ = (digestTree digest + 1) * 2 ^ bottomHeight := by rw [Nat.succ_mul]
      _ ≤ 2 ^ (totalHeight - bottomHeight) * 2 ^ bottomHeight :=
          Nat.mul_le_mul_right _ (Nat.succ_le_of_lt ht)⟩

def blockIndex (first : HashOutput) : Index :=
  digestIndex (BitVec.ofNat messageDigestBits first.toNat)

def signaturePath (signature : Signature) (lay : Layer) (level : Nat) : Digest :=
  if hlevel : level < layerHeight lay then (signature.layers lay).path ⟨level, hlevel⟩ else 0

def verifyLayers (parameter : PublicParameter) (index : Index) (signature : Signature) :
    Nat → HashInput → m (Option Digest)
  | 0, _ => pure none
  | remaining + 1, message => do
      if hlayer : remaining < numLayers then
        let lay : Layer := ⟨remaining, hlayer⟩
        let tree := treeIndexAt index lay
        let leaf := leafIndexAt index lay
        let part := signature.layers lay
        let some value ← otsLeaf parameter lay tree leaf message part.counter part.chainValues
          | return none
        let root ← treeFold parameter lay tree leaf (signaturePath signature lay) (layerHeight lay) value
        if remaining = 0 then
          return some root
        else
          verifyLayers parameter index signature remaining (rootPayload root)
      else
        pure none

/-- `Ver(pk, m, sigma)`. -/
def verify (publicKey : PublicKey) (message : Message) (signature : Signature) : m Bool := do
  let digest ← messageDigest publicKey.parameter publicKey.root message signature.randomness
  let index := digestIndex digest
  let forsKey ← forsRecover publicKey.parameter index (digestLeaves digest) signature.fors
  let some root ← verifyLayers publicKey.parameter index signature numLayers (rootPayload forsKey)
    | return false
  return decide (root = publicKey.root)

def rootTree : TreeIndex := ⟨0, Nat.two_pow_pos _⟩

def sequenceDep : {n : Nat} → {α : Fin n → Type} →
    ((i : Fin n) → m (Option (α i))) → m (Option ((i : Fin n) → α i))
  | 0, _, _ => pure (some fun i => Fin.elim0 i)
  | _ + 1, α, computation => do
      let some head ← computation 0 | return none
      let some tail ← sequenceDep (α := fun i => α i.succ) fun i => computation i.succ | return none
      return some (Fin.cases head tail)

def sequenceLayers {α : Layer → Type}
    (computation : (lay : Layer) → m (Option (α lay))) : m (Option ((lay : Layer) → α lay)) :=
  sequenceDep computation

end Concrete

/-! ### Pruning -/

def subtreePosition (parameter : PublicParameter) : Nat :=
  parameter.toNat % 2 ^ (totalHeight - subtreeHeight)

def Landed (parameter : PublicParameter) (index : Index) : Prop :=
  index.val / 2 ^ subtreeHeight = subtreePosition parameter

instance (parameter : PublicParameter) (index : Index) : Decidable (Landed parameter index) :=
  inferInstanceAs (Decidable (index.val / 2 ^ subtreeHeight = subtreePosition parameter))

def keptHeight (lay : Layer) : Nat := if lay.val = 0 then subtreeHeight - heightBelow lay else layerHeight lay

def keptPosition (parameter : PublicParameter) (lay : Layer) : Nat :=
  if lay.val = 0 then subtreePosition parameter else 0

def deriveKey {m : Type → Type} [Monad m] [HashQuery m]
    (parameter : PublicParameter) (domain : KeygenDomain) (seed : MasterSeed) : m Digest := do
  return truncateHash (← Concrete.oracleHash (keygenHashInput parameter domain seed))

def deriveOutput {m : Type → Type} [Monad m] [HashQuery m]
    (parameter : PublicParameter) (domain : KeygenDomain) (seed : MasterSeed) : m HashOutput :=
  Concrete.oracleHash (keygenHashInput parameter domain seed)

def deriveParameter {m : Type → Type} [Monad m] [HashQuery m]
    (seed : MasterSeed) : m PublicParameter := do
  return truncateHash (← Concrete.oracleHash (seedHashInput seed 0))

def derivePrf {m : Type → Type} [Monad m] [HashQuery m]
    (seed : MasterSeed) : m HashOutput :=
  Concrete.oracleHash (seedHashInput seed 1)

def walkStep (half : Randomness) : Randomness := half ||| 1#digestBits

def deriveRandomizer {m : Type → Type} [Monad m] [HashQuery m]
    (prf : HashOutput) (parameter : PublicParameter)
    (message : Message) : m (Randomness × Randomness) := do
  let output ← Concrete.oracleHash (randomizerHashInput prf parameter message)
  return (truncateHash output, walkStep (upperHash output))

namespace Seeded

open Concrete

structure SecretKey where
  seed : MasterSeed
  parameter : PublicParameter
  root : Digest
  prf : HashOutput

variable {m : Type → Type} [Monad m] [HashQuery m]

def otsSecrets (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex)
    (leaf : LeafIndex) (seed : MasterSeed) : m (ChainIndex → Digest) := do
  let outputs ← sequenceFin fun pair : ChainPair => deriveOutput parameter (.ots lay tree leaf pair) seed
  return fun chainIdx => hashHalf chainIdx.val (outputs (chainPair chainIdx))

def oneTimePublicKey (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex)
    (leaf : LeafIndex) (seed : MasterSeed) : m (ChainIndex → Digest) := do
  let secrets ← otsSecrets parameter lay tree leaf seed
  sequenceFin fun chainIdx =>
    chainWalk parameter lay tree leaf chainIdx 0 (chainLength - 1) (secrets chainIdx)

def otsSignFrom (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (seed : MasterSeed) (message : HashInput) :
    Nat → Nat → m (Option (Counter × (ChainIndex → Digest)))
  | 0, _ => pure none
  | attempts + 1, counter => do
      match ← encode parameter lay tree leaf message (BitVec.ofNat counterBits counter) with
      | some encoding => do
          let secrets ← otsSecrets parameter lay tree leaf seed
          let values ← sequenceFin fun chainIdx =>
            chainWalk parameter lay tree leaf chainIdx 0 (encoding chainIdx).val (secrets chainIdx)
          return some (BitVec.ofNat counterBits counter, values)
      | none => otsSignFrom parameter lay tree leaf seed message attempts (counter + 1)

def otsSign (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (leaf : LeafIndex)
    (seed : MasterSeed) (message : HashInput) :
    m (Option (Counter × (ChainIndex → Digest))) :=
  otsSignFrom parameter lay tree leaf seed message encodingAttemptLimit 0

def treeNode (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex)
    (seed : MasterSeed) : Nat → Nat → m Digest
  | 0, nodeIdx => do
      let leaf := leafOfNat nodeIdx
      let endpoints ← oneTimePublicKey parameter lay tree leaf seed
      leafHash parameter lay tree leaf endpoints
  | level + 1, nodeIdx => do
      let left ← treeNode parameter lay tree seed level (2 * nodeIdx)
      let right ← treeNode parameter lay tree seed level (2 * nodeIdx + 1)
      tweakableHash parameter (.node lay tree (level + 1) nodeIdx) (nodePayload left right)

def surrogate (parameter : PublicParameter) (seed : MasterSeed) (level : Nat) : m Digest :=
  if hlevel : level < maxLayerHeight then deriveKey parameter (.surrogate ⟨level, hlevel⟩) seed else pure 0

def spineNode (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex) (seed : MasterSeed) :
    Nat → m Digest
  | 0 => treeNode parameter lay tree seed (keptHeight lay) (keptPosition parameter lay)
  | steps + 1 => do
      let below ← spineNode parameter lay tree seed steps
      let sibling ← surrogate parameter seed (keptHeight lay + steps)
      let nodeIdx := keptPosition parameter lay / 2 ^ steps
      if nodeIdx.testBit 0 then
        tweakableHash parameter (.node lay tree (keptHeight lay + steps + 1) (nodeIdx / 2))
          (nodePayload sibling below)
      else
        tweakableHash parameter (.node lay tree (keptHeight lay + steps + 1) (nodeIdx / 2))
          (nodePayload below sibling)

def treeRoot (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex)
    (seed : MasterSeed) : m Digest :=
  spineNode parameter lay tree seed (layerHeight lay - keptHeight lay)

def treePath (parameter : PublicParameter) (lay : Layer) (tree : TreeIndex)
    (seed : MasterSeed) (leaf : LeafIndex) : m (Fin (layerHeight lay) → Digest) :=
  sequenceFin fun level =>
    if level.val < keptHeight lay then
      treeNode parameter lay tree seed level.val (Nat.xor (leaf.val / 2 ^ level.val) 1)
    else
      surrogate parameter seed level.val

def forsSecret (parameter : PublicParameter) (index : Index) (κ : FTree) (leaf : FLeaf)
    (seed : MasterSeed) : m Digest := do
  let output ← deriveOutput parameter (.fors index κ (leafPair leaf)) seed
  return hashHalf leaf.val output

def forsNode (parameter : PublicParameter) (index : Index) (κ : FTree) (seed : MasterSeed) :
    Nat → Nat → m Digest
  | 0, node => do
      let leaf : FLeaf := ⟨node % 2 ^ forsHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩
      let secret ← forsSecret parameter index κ leaf seed
      forsLeafHash parameter index κ leaf secret
  | 1, node => do
      let output ← deriveOutput parameter (.fors index κ (pairOfNat node)) seed
      let left ← forsLeafHash parameter index κ
        ⟨2 * node % 2 ^ forsHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩ (truncateHash output)
      let right ← forsLeafHash parameter index κ
        ⟨(2 * node + 1) % 2 ^ forsHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩ (upperHash output)
      if hlevel : 0 < forsHeight then
        tweakableHash parameter (.forsNode index κ ⟨0, hlevel⟩
          ⟨node % 2 ^ forsHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩) (nodePayload left right)
      else
        pure 0
  | level + 2, node => do
      let left ← forsNode parameter index κ seed (level + 1) (2 * node)
      let right ← forsNode parameter index κ seed (level + 1) (2 * node + 1)
      if hlevel : level + 1 < forsHeight then
        tweakableHash parameter (.forsNode index κ ⟨level + 1, hlevel⟩
          ⟨node % 2 ^ forsHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩) (nodePayload left right)
      else
        pure 0

def forsKey (parameter : PublicParameter) (index : Index) (seed : MasterSeed) : m ForsKey := do
  let roots ← sequenceFin fun κ => forsNode parameter index κ seed forsHeight 0
  forsRootsHash parameter index roots

def siblingLeaf (leaf : FLeaf) : FLeaf :=
  ⟨Nat.xor leaf.val 1 % 2 ^ forsHeight, Nat.mod_lt _ (Nat.two_pow_pos _)⟩

def treeOpen (parameter : PublicParameter) (index : Index) (κ : FTree) (leaf : FLeaf)
    (seed : MasterSeed) : m TreeOpening := do
  let output ← deriveOutput parameter (.fors index κ (leafPair leaf)) seed
  let sibling ← forsLeafHash parameter index κ (siblingLeaf leaf)
    (hashHalf (siblingLeaf leaf).val output)
  let path ← sequenceFin fun level : Fin forsHeight =>
    if level.val = 0 then pure sibling
    else forsNode parameter index κ seed level.val (Nat.xor (leaf.val / 2 ^ level.val) 1)
  return ⟨hashHalf leaf.val output, path⟩

def forsOpen (parameter : PublicParameter) (index : Index) (leaves : FTree → FLeaf)
    (seed : MasterSeed) : m (FTree → TreeOpening) :=
  sequenceFin fun κ => treeOpen parameter index κ (leaves κ) seed

/-- `Gen` (`key_gen`). -/
def keygenFromSeed (seed : MasterSeed) : m (PublicKey × SecretKey) := do
  let parameter ← deriveParameter seed
  let prf ← derivePrf seed
  let root ← treeRoot parameter topLayer rootTree seed
  return (⟨root, parameter⟩, ⟨seed, parameter, root, prf⟩)

def signAttempt (secretKey : SecretKey) (message : Message) (randomness : Randomness) :
    m (Option Index) := do
  let first ← messageDigestCall secretKey.parameter secretKey.root message randomness firstCall
  if Landed secretKey.parameter (blockIndex first) then
    return some (blockIndex first)
  else
    return none

def keyMessage (parameter : PublicParameter) (seed : MasterSeed) (lay : Layer) (tree : TreeIndex)
    (leaf : LeafIndex) : m HashInput :=
  if hbelow : lay.val + 1 < numLayers then do
    let root ← treeRoot parameter ⟨lay.val + 1, hbelow⟩ (childTree lay tree leaf) seed
    return rootPayload root
  else do
    let key ← forsKey parameter (childTree lay tree leaf) seed
    return rootPayload key

def layerMessage (secretKey : SecretKey) (index : Index) (lay : Layer) : m HashInput :=
  keyMessage secretKey.parameter secretKey.seed lay (treeIndexAt index lay) (leafIndexAt index lay)

def signLayer (secretKey : SecretKey) (index : Index) (lay : Layer) : m (Option (LayerSignature lay)) := do
  let tree := treeIndexAt index lay
  let leaf := leafIndexAt index lay
  let message ← layerMessage secretKey index lay
  let some (counter, values) ← otsSign secretKey.parameter lay tree leaf secretKey.seed message
    | return none
  let path ← treePath secretKey.parameter lay tree secretKey.seed leaf
  return some ⟨counter, values, path⟩

def signDigestLoop (secretKey : SecretKey) (message : Message) (step : Randomness) : Nat → Randomness →
    m (Option (Randomness × Index))
  | 0, _ => pure none
  | attempts + 1, randomness => do
      match ← signAttempt secretKey message randomness with
      | some index => return some (randomness, index)
      | none => signDigestLoop secretKey message step attempts (randomness + step)

/-- `Sign`. -/
def sign (secretKey : SecretKey) (message : Message) : m (Option Signature) := do
  let walk ← deriveRandomizer secretKey.prf secretKey.parameter message
  let some (randomness, _) ← signDigestLoop secretKey message walk.2 digestAttemptLimit walk.1
    | return none
  let digest ← messageDigest secretKey.parameter secretKey.root message randomness
  let index := digestIndex digest
  let opening ← forsOpen secretKey.parameter index (digestLeaves digest) secretKey.seed
  let some layers ← sequenceLayers (fun lay => signLayer secretKey index lay) | return none
  return some ⟨randomness, opening, layers⟩

end Seeded

end OxProofs.LeanSphincs
