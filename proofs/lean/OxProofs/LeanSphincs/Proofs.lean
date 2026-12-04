import OxProofs.LeanSphincs.Ox
import EthLib.Cryptography.Proofs.HashSig
import EthLib.Cryptography.Proofs.Sphincs.Digest

/-!
# Ox's leanSPHINCS computes EthLib's

* For every pure node hash and every leaves, the levels Ox builds hold EthLib's
  `Merkle.node` values, so Ox's root is `Merkle.root` and Ox's path is
  `Merkle.path` (`level_get`, `oxRoot_eq`, `oxPath_eq`).
* So Ox's key generation is EthLib's `keyGen` (`oxKeyGen_eq`), and Ox's signing,
  which builds each tree once and reuses it, is EthLib's `sign`, signature and
  error alike (`oxSign_eq`).
* Ox's shift-and-mask reads of the message digest and of a one-time key's
  encoding are EthLib's `digestIndex`, `digestLeaves` and digits
  (`oxDigestIndex_eq`, `oxDigestLeaf_eq`, `oxDigit_eq`).
-/

namespace OxProofs.LeanSphincs

open EthLib.Cryptography

variable {α : Type} [Inhabited α] (hash : Nat → Nat → α → α → α) (leaves : Nat → α)

/-- Level `z` of the tree of height `h` has `2^(h - z)` nodes. -/
theorem level_size (h : Nat) : ∀ z, z ≤ h → (level hash leaves h z).size = 2 ^ (h - z)
  | 0, _ => by simp [level]
  | z + 1, hz => by
    have ih := level_size h z (by omega)
    have : h - z = (h - (z + 1)) + 1 := by omega
    simp only [level, up, Array.size_ofFn, ih, this, Nat.pow_succ]
    omega

/-- Node `j` of level `z` is EthLib's node `(z, j)`. -/
theorem level_get (h : Nat) :
    ∀ z j, z ≤ h → j < 2 ^ (h - z) →
      (level hash leaves h z)[j]! = Merkle.node (m := Id) hash leaves z j
  | 0, j, _, hj => by
    simp only [level]
    rw [getElem!_pos (Array.ofFn _) j (by simp; omega), Array.getElem_ofFn]
    rfl
  | z + 1, j, hz, hj => by
    have hsize := level_size hash leaves h z (by omega)
    have hpow : 2 ^ (h - z) = 2 * 2 ^ (h - (z + 1)) := by
      rw [show h - z = (h - (z + 1)) + 1 by omega, Nat.pow_succ]; omega
    have hl := level_get h z (2 * j) (by omega) (by omega)
    have hr := level_get h z (2 * j + 1) (by omega) (by omega)
    have hj' : j < (level hash leaves h z).size / 2 := by omega
    simp only [level, up]
    rw [getElem!_pos (Array.ofFn _) j (by simp; omega), Array.getElem_ofFn, hl, hr]
    rfl

/-- Ox's root is EthLib's. -/
theorem oxRoot_eq (h : Nat) : oxRoot hash leaves h = Merkle.root (m := Id) hash leaves h := by
  unfold oxRoot Merkle.root
  exact level_get hash leaves h h 0 (Nat.le_refl h) (by simp)

/-- Flipping the low bit keeps an index on its level. -/
theorem xor_one_lt {j k : Nat} (hj : j < 2 ^ k) (hk : 0 < k) : j ^^^ 1 < 2 ^ k :=
  Nat.xor_lt_two_pow hj (Nat.one_lt_two_pow (by omega))

/-- The siblings EthLib computes from `(l, j)`, `n` levels up, are the nodes Ox reads. -/
theorem siblings_eq (h : Nat) :
    ∀ n l j, l + n ≤ h → j < 2 ^ (h - l) →
      (Merkle.siblings (m := Id) hash leaves l j n).toList =
        (List.range n).map fun i => (level hash leaves h (l + i))[(j >>> i) ^^^ 1]!
  | 0, _, _, _, _ => by simp [Merkle.siblings]
  | n + 1, l, j, hn, hj => by
    have hpow : 2 ^ (h - l) = 2 * 2 ^ (h - (l + 1)) := by
      rw [show h - l = (h - (l + 1)) + 1 by omega, Nat.pow_succ]; omega
    have ih := siblings_eq h n (l + 1) (j / 2) (by omega) (by omega)
    have hsib := level_get hash leaves h l (j ^^^ 1) (by omega)
      (xor_one_lt hj (by omega))
    simp only [Merkle.siblings]
    simp only [bind, pure, Vector.toList_cast, Vector.toList_append] at ih ⊢
    rw [List.range_succ_eq_map, List.map_cons, List.map_map]
    simp only [Nat.add_zero, Nat.shiftRight_zero, hsib]
    rw [ih]
    show [_] ++ _ = _
    rw [List.singleton_append]
    congr 1
    apply List.map_congr_left
    intro i _
    simp only [Function.comp]
    rw [show l + 1 + i = l + (i + 1) by omega, Nat.succ_eq_add_one, Nat.add_comm i 1,
      Nat.shiftRight_add, Nat.shiftRight_eq_div_pow j 1, Nat.pow_one]

/-- Ox's path is EthLib's, for every leaf of the tree. -/
theorem oxPath_eq (h e : Nat) (he : e < 2 ^ h) :
    oxPath hash leaves h e = Merkle.path (m := Id) hash leaves h e := by
  have hl := siblings_eq hash leaves h h 0 e (by omega) (by simpa using he)
  apply Vector.ext
  intro i hi
  unfold Merkle.path oxPath
  rw [Vector.getElem_ofFn, ← Vector.getElem_toList (by simpa using hi)]
  simp [hl]

/-! ## Key generation and signing -/

open EthLib.Cryptography.Sphincs
open EthLib.Cryptography.Sphincs.Constants

/-- The root of a hypertree tree's levels is EthLib's `treeRoot`. -/
theorem oxTreeRoot_eq (pkSeed : PkSeed) (prf : Prf Id) (layer : Layer) (tree : Nat) :
    oxTreeRoot pkSeed prf layer tree = (treeRoot hashId pkSeed prf layer tree).run :=
  oxRoot_eq _ _ _

/-- A path from a hypertree tree's levels is EthLib's `path`. -/
theorem oxTreePath_eq (pkSeed : PkSeed) (prf : Prf Id) (layer : Layer) (tree e : Nat)
    (he : e < 2 ^ layer.height) :
    oxTreePath pkSeed prf layer tree e = (path hashId pkSeed prf layer tree e).run :=
  oxPath_eq _ _ _ _ he

/-- The root of a FORS tree's levels is EthLib's `forsRoot`. -/
theorem oxForsRoot_eq (pkSeed : PkSeed) (prf : Prf Id) (idx : Nat) (kappa : Fin FORS_TREES) :
    oxForsRoot pkSeed prf idx kappa = (forsRoot hashId pkSeed prf idx kappa).run :=
  oxRoot_eq _ _ _

/-- An opening from a FORS tree's levels is EthLib's `treeOpen`. -/
theorem oxTreeOpen_eq (pkSeed : PkSeed) (prf : Prf Id) (idx : Nat) (kappa : Fin FORS_TREES)
    (s : Fin (2 ^ FORS_HEIGHT)) :
    oxTreeOpen pkSeed prf idx kappa s = (treeOpen hashId pkSeed prf idx kappa s).run := by
  simp only [oxTreeOpen, treeOpen, oxPath_eq _ _ _ _ s.isLt]
  rfl

/-- A layer signed with the path of the tree its key names is EthLib's layer signature. -/
theorem oxSignLayer_eq (pkSeed : PkSeed) (prf : Prf Id) (layer : Layer) (idx tree : Nat)
    (msg : Digest) (htree : tree = (OtsKey.ofIndex layer idx).tree) :
    oxSignLayer pkSeed prf layer idx tree msg = (signLayer hashId pkSeed prf layer idx msg).run := by
  subst htree
  have hleaf : (OtsKey.ofIndex layer idx).leaf < 2 ^ layer.height := Nat.mod_lt _ (Nat.two_pow_pos _)
  unfold oxSignLayer signLayer
  simp only [Id.run_bind]
  generalize (otsSign hashId pkSeed prf (OtsKey.ofIndex layer idx) msg).run = r
  rcases r with _ | ⟨counter, chainValues⟩
  · rfl
  · simp only [Id.run_bind, Id.run_pure, oxTreePath_eq _ _ _ _ _ hleaf]

/-- Ox's key generation is EthLib's `keyGen`. -/
theorem oxKeyGen_eq (seed : Seed) : oxKeyGen seed = keyGen seed := by
  simp only [oxKeyGen, keyGen, keyGenWith, publicKeyOf, oxTreeRoot_eq, Id.run_bind, Id.run_pure]

/-- The top key of any digest's index is in the top layer's only tree. -/
theorem ofIndex_top_tree (d : MessageDigest) : (OtsKey.ofIndex .top (digestIndex d)).tree = 0 := by
  have := digestIndex_lt d
  simp only [OtsKey.ofIndex, Layer.below, Layer.height, HEIGHT, LOWER_HEIGHT, TOP_HEIGHT] at this ⊢
  rw [Nat.shiftRight_eq_div_pow]
  exact Nat.div_eq_of_lt (by omega)

/-- Ox's signing from the randomizer on is EthLib's `signDerived`. -/
theorem oxSignDerived_eq (pkSeed : PkSeed) (prf : Prf Id) (root : Digest) (rho : Randomizer)
    (msg : Message) :
    oxSignDerived pkSeed prf root rho msg =
      (signDerived hashId prf { pkSeed, root } rho msg).run := by
  unfold oxSignDerived signDerived
  simp only [layerMessage, forsSign, forsKey, Id.run_bind,
    EthLib.Cryptography.HashSig.ofFnInOrder_run, oxTreeRoot_eq, oxTreeOpen_eq, oxForsRoot_eq]
  generalize (hMsg hashId rho pkSeed root msg).run = d
  rw [oxSignLayer_eq _ _ _ _ _ _ rfl, oxSignLayer_eq _ _ _ _ _ _ rfl,
    oxSignLayer_eq _ _ _ _ _ _ (ofIndex_top_tree d).symm]
  split <;> rename_i h1 <;> simp only [h1, Id.run_bind, Id.run_pure]
  · split <;> rename_i h2 <;> simp only [h2, Id.run_bind, Id.run_pure]
    · split <;> rename_i h3 <;> simp only [h3, Id.run_bind, Id.run_pure] <;> rfl
    · rfl
  · rfl

/-- Ox's signing is EthLib's `sign`, signature and error alike. -/
theorem oxSign_eq (sk : SecretKey) (msg : Message) : oxSign sk msg = sign sk msg := by
  simp only [oxSign, sign, signWith, publicKeyOf, Id.run_bind, Id.run_pure, oxTreeRoot_eq,
    oxSignDerived_eq]

/-! ## Reading the digests -/

private theorem or3 (a b c : Nat) (hb : b < 256) (hc : c < 256) :
    a <<< 16 ||| b <<< 8 ||| c = (a * 256 + b) * 256 + c := by
  have h1 : a <<< 16 ||| b <<< 8 = (a <<< 8 ||| b) <<< 8 := by
    rw [Nat.shiftLeft_or_distrib, Nat.shiftLeft_eq a 8, Nat.shiftLeft_eq (a * 2 ^ 8) 8,
      Nat.shiftLeft_eq a 16, Nat.mul_assoc]
  rw [h1, ← Nat.shiftLeft_add_eq_or_of_lt (by simpa using hc),
    ← Nat.shiftLeft_add_eq_or_of_lt (by simpa using hb)]
  simp only [Nat.shiftLeft_eq]

/-- Ox's index read is EthLib's `digestIndex`. -/
theorem oxDigestIndex_eq (d : MessageDigest) : oxDigestIndex d = digestIndex d := by
  rw [oxDigestIndex, or3 _ _ _ (UInt8.toNat_lt _) (UInt8.toNat_lt _), Nat.and_two_pow_sub_one_eq_mod,
    Nat.shiftLeft_eq]
  have h33 := UInt8.toNat_lt d[33]
  have hlen : d.toList.length = 34 := by rw [Vector.length_toList]; rfl
  simp only [digestIndex, digestTree, digestLeaf, MD_BYTES, TREE_INDEX_BYTES, LEAF_INDEX_BYTES,
    HEIGHT, LOWER_HEIGHT, TOP_HEIGHT, FORS_TREES, FORS_HEIGHT]
  rw [List.drop_eq_getElem_cons (by omega), List.drop_eq_getElem_cons (by omega),
    List.drop_eq_getElem_cons (by omega)]
  rw [List.drop_eq_getElem_cons (by omega)]
  simp [EthLib.Base.bytesToNat, Vector.getElem_toList]

private theorem and_mask (y n : Nat) : y &&& (2 ^ n - 1) = y % 2 ^ n := Nat.and_two_pow_sub_one_eq_mod y n

/-- Ox's bit read is EthLib's `msbBit`. -/
theorem oxBit_eq {k : Nat} (x : Vector UInt8 k) (p : Nat) : oxBit x p = msbBit x p := by
  have h7 := and_mask p 3
  have h1 := and_mask (x[p >>> 3]!.toNat >>> (7 - p % 8)) 1
  simp only [Nat.reducePow, Nat.reduceSub] at h7 h1
  rw [oxBit, msbBit, h7, h1, Nat.shiftRight_eq_div_pow p 3, getElem!_def]
  cases x[p / 2 ^ 3]? <;> rfl

/-- Ox's FORS leaves are EthLib's `digestLeaves`. -/
theorem oxDigestLeaf_eq (d : MessageDigest) (kappa : Fin FORS_TREES) :
    oxDigestLeaf d kappa.val = ((digestLeaves d)[kappa]).val := by
  simp [oxDigestLeaf, digestLeaves, msbField, oxBit_eq]

/-- Ox's digits are EthLib's `Internal.digits`. -/
theorem oxDigit_eq (x : Digest) (i : Fin V) : oxDigit x i.val = ((Internal.digits x)[i]).val := by
  have h3 := and_mask i.val 2
  have hi : i.val / 4 < N := by have := i.isLt; simp only [V, N] at *; omega
  have h3' := and_mask (x[i.val / 4].toNat >>> (6 - 2 * (i.val % 4))) 2
  simp only [Nat.reducePow, Nat.reduceSub] at h3 h3'
  rw [oxDigit, h3, Nat.shiftRight_eq_div_pow i.val 2, getElem!_pos x _ hi]
  simp only [Nat.reducePow] 
  rw [h3']
  simp [Internal.digits]

end OxProofs.LeanSphincs
