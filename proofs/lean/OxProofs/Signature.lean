import OxProofs.Tx.Ox

/-!
# Signature byte formats and validity

Byte-level models of `src/core/Signature.ts`, against the standards they
implement:

* `toHex`/`fromHex` (and `toBytes`/`fromBytes`): `r ‖ s ‖ v` with 32-byte
  big-endian `r`, `s` and `v = 27 + yParity` (the `eth_sign` layout); `fromHex`
  also reads a 64-byte `r ‖ s`, and accepts `v ∈ {0, 1, 27, 28}` or `v ≥ 35`
  through `vToYParity`.
* `toRecoveredBytes`/`fromRecoveredBytes`: `yParity ‖ r ‖ s`.
* `toCompactBytes`/`fromCompactBytes`: `r ‖ s`, which drops `yParity`. This is
  not EIP-2098 (`r ‖ (yParity << 255 | s)`); Ox does not claim EIP-2098, and
  `oxCompact_ne_eip2098` records the difference.
* `toTuple`: the RLP fields `[yParity, r, s]` of a typed transaction.
* `assert`/`validate`: `r, s < 2^256` and `yParity ∈ {0, 1}`. EIP-2 and
  `recover_sender` require `0 < r < n` and `0 < s ≤ n / 2`;
  `oxAssert_weaker` proves Ox's check is implied by those and
  `oxAssert_accepts_invalid` that it is strictly weaker.
-/

namespace OxProofs.Signature

open OxProofs.Rlp OxProofs.Tx

/-- A 32-byte big-endian integer (`Hex.fromNumber(x, { size: 32 })`,
`Hex.padLeft(x, 32)`). -/
def be32 (n : Nat) : Bytes := List.replicate (32 - (toBE n).length) 0 ++ toBE n

theorem fromBE_replicate_zero (k : Nat) (bs : Bytes) :
    fromBE (List.replicate k 0 ++ bs) = fromBE bs := by
  induction k with
  | zero => rfl
  | succ k ih =>
    simp only [fromBE, List.replicate_succ, List.cons_append, List.foldl_cons] at ih ⊢
    simpa using ih

theorem fromBE_be32 (n : Nat) : fromBE (be32 n) = n := by
  simp [be32, fromBE_replicate_zero, fromBE_toBE]

theorem length_be32 {n : Nat} (h : n < 2 ^ 256) : (be32 n).length = 32 := by
  have := length_toBE_le (show n < 256 ^ 32 by rw [← two_pow_256]; exact h)
  simp [be32]; omega

/-- `Signature.vToYParity`. -/
def oxVToYParity (v : Nat) : Option Nat :=
  if v = 0 ∨ v = 27 then some 0
  else if v = 1 ∨ v = 28 then some 1
  else if v ≥ 35 then some (if v % 2 = 0 then 1 else 0)
  else none

/-- `Signature.yParityToV`. -/
def oxYParityToV (y : Nat) : Option Nat := if y = 0 then some 27 else if y = 1 then some 28 else none

theorem oxVToYParity_yParityToV {y v : Nat} (h : oxYParityToV y = some v) :
    oxVToYParity v = some y := by
  unfold oxYParityToV at h
  split at h
  · cases h; subst_vars; rfl
  · split at h
    · cases h; subst_vars; rfl
    · contradiction

/-- `vToYParity` agrees with `recover_sender`'s parity for every legacy `v`
that `chain_id` accepts. -/
theorem oxVToYParity_legacy {v : Nat} (h : (legacyChainId v).isSome) :
    oxVToYParity v = some (legacyYParity v) := by
  unfold legacyChainId at h
  unfold oxVToYParity legacyYParity
  by_cases h27 : v = 27
  · subst h27; rfl
  by_cases h28 : v = 28
  · subst h28; rfl
  have h35 : ¬ v < 35 := by intro hl; simp [h27, h28, hl] at h
  simp only [show v ≠ 0 by omega, show v ≠ 1 by omega, h27, h28, or_self, ite_false,
    show v ≥ 35 by omega, ite_true, Option.some.injEq]
  split <;> omega

/-- `Signature.toHex` on a valid signature. -/
def oxToHex (r s : Nat) (y : Option Nat) : Bytes :=
  be32 r ++ be32 s ++ match y with
    | some y => [UInt8.ofNat (27 + y)]
    | none => []

/-- `Signature.fromHex`: 64 bytes give `(r, s)`, 65 bytes give
`(r, s, vToYParity(v))`, other sizes are rejected. -/
def oxFromHex (bs : Bytes) : Option (Nat × Nat × Option Nat) :=
  let r := fromBE (bs.take 32)
  let s := fromBE ((bs.drop 32).take 32)
  if bs.length = 64 then some (r, s, none)
  else if bs.length = 65 then
    (oxVToYParity (bs.getD 64 0).toNat).map fun y => (r, s, some y)
  else none

/-- **Round trip of `toHex`/`fromHex`.** -/
theorem oxFromHex_toHex {r s : Nat} {y : Option Nat} (hr : r < 2 ^ 256) (hs : s < 2 ^ 256)
    (hy : y = none ∨ y = some 0 ∨ y = some 1) : oxFromHex (oxToHex r s y) = some (r, s, y) := by
  have lr := length_be32 hr
  have ls := length_be32 hs
  have ht : (be32 r ++ be32 s ++ (match y with | some y => [UInt8.ofNat (27 + y)] | none => [])).take 32 = be32 r := by
    rw [List.append_assoc, List.take_append_of_le_length (by omega), List.take_of_length_le (by omega)]
  have hd : ((be32 r ++ be32 s ++ (match y with | some y => [UInt8.ofNat (27 + y)] | none => [])).drop 32).take 32 = be32 s := by
    rw [List.append_assoc, List.drop_append_of_le_length (by omega), List.drop_of_length_le (by omega),
      List.nil_append, List.take_append_of_le_length (by omega), List.take_of_length_le (by omega)]
  rcases hy with rfl | rfl | rfl
  · simp only [oxFromHex, oxToHex, ht, hd, fromBE_be32, List.length_append, lr, ls]; rfl
  · simp only [oxFromHex, oxToHex, ht, hd, fromBE_be32, List.length_append, lr, ls,
      List.length_singleton]
    have hg : (be32 r ++ (be32 s ++ [(27 : UInt8)]))[64]? = some 27 := by
      rw [List.getElem?_append_right (by omega), List.getElem?_append_right (by omega)]
      simp [lr, ls]
    simp [hg, oxVToYParity]
  · simp only [oxFromHex, oxToHex, ht, hd, fromBE_be32, List.length_append, lr, ls,
      List.length_singleton]
    have hg : (be32 r ++ (be32 s ++ [(28 : UInt8)]))[64]? = some 28 := by
      rw [List.getElem?_append_right (by omega), List.getElem?_append_right (by omega)]
      simp [lr, ls]
    simp [hg, oxVToYParity]

/-- `Signature.toRecoveredBytes`: `yParity ‖ r ‖ s`. -/
def oxToRecovered (r s y : Nat) : Bytes := UInt8.ofNat y :: (be32 r ++ be32 s)

/-- `Signature.fromRecoveredBytes`: 65 bytes with a first byte of 0 or 1. -/
def oxFromRecovered (bs : Bytes) : Option (Nat × Nat × Nat) :=
  match bs with
  | y :: rest =>
    if bs.length = 65 ∧ y.toNat ≤ 1 then
      some (fromBE (rest.take 32), fromBE (rest.drop 32), y.toNat)
    else none
  | [] => none

/-- **Round trip of `toRecoveredBytes`/`fromRecoveredBytes`.** -/
theorem oxFromRecovered_toRecovered {r s y : Nat} (hr : r < 2 ^ 256) (hs : s < 2 ^ 256)
    (hy : y ≤ 1) : oxFromRecovered (oxToRecovered r s y) = some (r, s, y) := by
  have lr := length_be32 hr
  have ls := length_be32 hs
  have hyn : (UInt8.ofNat y).toNat = y := by simp [UInt8.toNat_ofNat']; omega
  simp only [oxFromRecovered, oxToRecovered, List.length_cons, List.length_append, lr, ls, hyn,
    List.take_append_of_le_length (show 32 ≤ (be32 r).length by omega),
    List.take_of_length_le (show (be32 r).length ≤ 32 by omega),
    List.drop_append_of_le_length (show 32 ≤ (be32 r).length by omega),
    List.drop_of_length_le (show (be32 r).length ≤ 32 by omega), List.nil_append, fromBE_be32]
  simp [hy]

/-- `fromRecoveredBytes` rejects every first byte other than 0 and 1. -/
theorem oxFromRecovered_rejects {y : UInt8} {rest : Bytes} (hy : 1 < y.toNat) :
    oxFromRecovered (y :: rest) = none := by
  simp [oxFromRecovered]; omega

/-- `Signature.toCompactBytes`: `r ‖ s`. -/
def oxToCompact (r s : Nat) : Bytes := be32 r ++ be32 s

/-- EIP-2098 compact form: `r ‖ (yParity << 255 | s)`, for `s < 2^255`. -/
def eip2098 (r s y : Nat) : Bytes := be32 r ++ be32 (y * 2 ^ 255 + s)

/-- **Round trip of `toCompactBytes`/`fromCompactBytes`** (without
`yParity`). -/
theorem oxCompact_roundtrip {r s : Nat} (hr : r < 2 ^ 256) (hs : s < 2 ^ 256) :
    fromBE ((oxToCompact r s).take 32) = r ∧ fromBE ((oxToCompact r s).drop 32) = s ∧
      (oxToCompact r s).length = 64 := by
  have lr := length_be32 hr
  have ls := length_be32 hs
  simp only [oxToCompact, List.take_append_of_le_length (show 32 ≤ (be32 r).length by omega),
    List.take_of_length_le (show (be32 r).length ≤ 32 by omega),
    List.drop_append_of_le_length (show 32 ≤ (be32 r).length by omega),
    List.drop_of_length_le (show (be32 r).length ≤ 32 by omega), List.nil_append, fromBE_be32,
    List.length_append, lr, ls]
  simp

/-- Ox's 64-byte compact form is EIP-2098's only when `yParity = 0`: for
`yParity = 1` the two differ, so Ox's compact bytes do not carry `yParity`. -/
theorem oxCompact_ne_eip2098 (r s : Nat) :
    oxToCompact r s = eip2098 r s 0 ∧ oxToCompact r s ≠ eip2098 r s 1 := by
  refine ⟨by simp [oxToCompact, eip2098], fun h => ?_⟩
  simp only [oxToCompact, eip2098, List.append_cancel_left_eq] at h
  have := congrArg fromBE h
  simp only [fromBE_be32] at this
  omega

/-- `Signature.toTuple`: `[yParity ? 0x01 : 0x, trimLeft(r), trimLeft(s)]`,
with `r`, `s` given as 64 hex digits. The leaf writer turns digits into bytes
with `packNibbles`. -/
def oxToTuple (r s y : Nat) (kr ks : Nat) : List Item :=
  [.bytes (if y = 1 then [1] else []),
   .bytes (packNibbles (trimLeftNibbles (List.replicate kr 0 ++ nibbles r))),
   .bytes (packNibbles (trimLeftNibbles (List.replicate ks 0 ++ nibbles s)))]

/-- **`toTuple` writes the spec's `[y_parity, r, s]`** (`BE` of each), for
any zero padding of `r` and `s`. -/
theorem oxToTuple_eq_items {r s y kr ks : Nat} (hy : y ≤ 1) :
    oxToTuple r s y kr ks = (Sig.mk y r s).items := by
  have hy' : (if y = 1 then [(1 : UInt8)] else []) = toBE y := by
    rcases (show y = 0 ∨ y = 1 by omega) with rfl | rfl
    · simp [toBE_zero]
    · rw [toBE_pos (by decide), show 1 / 256 = 0 by rfl, toBE_zero]; rfl
  simp only [oxToTuple, Sig.items, ofNat, trimLeft_padded, hy']
  rw [← oxQuantity_eq_toBE r, ← oxQuantity_eq_toBE s]
  rfl

/-- `Signature.assert` on numeric `r`, `s`: both below `2^256`, and
`yParity` absent or in `{0, 1}`. -/
def OxAssert (r s : Nat) (y : Option Nat) : Prop :=
  r < 2 ^ 256 ∧ s < 2 ^ 256 ∧ (y = none ∨ y = some 0 ∨ y = some 1)

instance (r s : Nat) (y : Option Nat) : Decidable (OxAssert r s y) := by
  unfold OxAssert; infer_instance

/-- Every signature EIP-2 accepts passes `Signature.assert`. -/
theorem oxAssert_weaker {r s y : Nat} (h : ValidRS r s) (hy : y ≤ 1) : OxAssert r s (some y) := by
  unfold ValidRS secp256k1n at h
  unfold OxAssert
  refine ⟨by omega, by omega, ?_⟩
  rcases (show y = 0 ∨ y = 1 by omega) with rfl | rfl <;> simp

/-- `Signature.assert` also accepts `r = 0`, `s = 0`, `r ≥ n` and high `s`,
which `recover_sender` rejects: it checks ranges for the 256-bit container,
not signature validity (`Secp256k1.verify` enforces low `s`; see the report). -/
theorem oxAssert_accepts_invalid :
    (OxAssert 0 1 (some 0) ∧ ¬ ValidRS 0 1) ∧
    (OxAssert 1 0 (some 0) ∧ ¬ ValidRS 1 0) ∧
    (OxAssert secp256k1n 1 (some 0) ∧ ¬ ValidRS secp256k1n 1) ∧
    (OxAssert 1 (secp256k1n / 2 + 1) (some 1) ∧ ¬ ValidRS 1 (secp256k1n / 2 + 1)) := by
  unfold OxAssert ValidRS secp256k1n
  refine ⟨⟨⟨?_, ?_, ?_⟩, ?_⟩, ⟨⟨?_, ?_, ?_⟩, ?_⟩, ⟨⟨?_, ?_, ?_⟩, ?_⟩, ⟨⟨?_, ?_, ?_⟩, ?_⟩⟩ <;>
    first | omega | simp

/-- `Signature.assert` rejects `yParity ∉ {0, 1}` (the fix of #638). -/
theorem oxAssert_rejects_yParity {r s y : Nat} (hy : 1 < y) : ¬ OxAssert r s (some y) := by
  unfold OxAssert; simp; omega

end OxProofs.Signature
