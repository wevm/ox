import OxProofs.Rlp.Spec

/-!
# Minimal big-endian integers

Transaction integer fields are RLP byte strings holding `BE(n)`, the minimal
big-endian encoding of `n` (Yellow Paper, Appendix B, eq. (189); execution-specs
`ethereum_rlp` `_deserialize_to_uint` rejects a leading zero byte as
"non-canonical integer"). This file proves, for `OxProofs.Rlp.toBE` and
`OxProofs.Rlp.fromBE`:

* `fromBE (toBE n) = n` (`fromBE_toBE`),
* `toBE n` never starts with a zero byte (`canonical_toBE`),
* a canonical byte string is the `toBE` of its value (`toBE_fromBE`), so `BE`
  is a bijection between naturals and canonical byte strings,
* `toBE n` has at most `k` bytes exactly when `n < 256 ^ k`
  (`length_toBE_le`, `lt_of_length_le`).

These lemmas live under `OxProofs.Tx` so that they do not depend on the RLP
round-trip work happening in `OxProofs/Rlp/`.
-/

namespace OxProofs.Tx

open OxProofs.Rlp

/-- A byte string is a canonical integer encoding when it does not start with a
zero byte (the empty string encodes zero). -/
def Canonical (bs : List UInt8) : Prop := bs.head? ≠ some 0

instance (bs : List UInt8) : Decidable (Canonical bs) :=
  inferInstanceAs (Decidable (bs.head? ≠ some 0))

theorem toBE_zero : toBE 0 = [] := by simp [toBE]

theorem toBE_pos {n : Nat} (h : n ≠ 0) :
    toBE n = toBE (n / 256) ++ [UInt8.ofNat (n % 256)] := by
  rw [toBE]; simp [h]

theorem fromBE_nil : fromBE [] = 0 := rfl

theorem fromBE_append_single (bs : List UInt8) (b : UInt8) :
    fromBE (bs ++ [b]) = fromBE bs * 256 + b.toNat := by
  simp [fromBE, List.foldl_append]

/-- Reading back `BE(n)` gives `n`. -/
theorem fromBE_toBE (n : Nat) : fromBE (toBE n) = n := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    by_cases h : n = 0
    · subst h; simp [toBE_zero, fromBE_nil]
    · rw [toBE_pos h, fromBE_append_single, ih (n / 256) (by omega)]
      simp only [UInt8.toNat_ofNat']
      omega

theorem toBE_eq_nil_iff (n : Nat) : toBE n = [] ↔ n = 0 := by
  constructor
  · intro h; have := fromBE_toBE n; rw [h, fromBE_nil] at this; omega
  · intro h; subst h; exact toBE_zero

/-- `BE` is injective. -/
theorem toBE_injective {m n : Nat} (h : toBE m = toBE n) : m = n := by
  have := congrArg fromBE h; simpa [fromBE_toBE] using this

/-- `BE(n)` has no leading zero byte. -/
theorem canonical_toBE (n : Nat) : Canonical (toBE n) := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    by_cases h : n = 0
    · subst h; simp [Canonical, toBE_zero]
    · rw [toBE_pos h]
      by_cases h' : n / 256 = 0
      · rw [h', toBE_zero]
        simp only [Canonical, List.nil_append, List.head?_cons, ne_eq, Option.some.injEq]
        intro he
        have : n % 256 = 0 := by simpa using congrArg UInt8.toNat he
        omega
      · have ih' := ih (n / 256) (by omega)
        have hne : toBE (n / 256) ≠ [] := by rw [ne_eq, toBE_eq_nil_iff]; exact h'
        obtain ⟨x, xs, hx⟩ := List.exists_cons_of_ne_nil hne
        simp only [Canonical, hx, List.cons_append, List.head?_cons] at ih' ⊢
        exact ih'

/-- Induction from the right end of a list. -/
theorem snocInduction {P : List UInt8 → Prop} (nil : P [])
    (snoc : ∀ init b, P init → P (init ++ [b])) (l : List UInt8) : P l := by
  rw [← List.reverse_reverse l]
  generalize l.reverse = r
  induction r with
  | nil => simpa using nil
  | cons b r ih => rw [List.reverse_cons]; exact snoc _ _ ih

private theorem le_foldl (xs : List UInt8) (a : Nat) :
    a ≤ xs.foldl (fun acc b => acc * 256 + b.toNat) a := by
  induction xs generalizing a with
  | nil => simp
  | cons x xs ih =>
    simp only [List.foldl_cons]
    exact Nat.le_trans (by omega) (ih _)

private theorem fromBE_pos {bs : List UInt8} (hc : Canonical bs) (hne : bs ≠ []) :
    fromBE bs ≠ 0 := by
  obtain ⟨x, xs, rfl⟩ := List.exists_cons_of_ne_nil hne
  simp only [Canonical, List.head?_cons, ne_eq, Option.some.injEq] at hc
  have hx : x.toNat ≠ 0 := by
    intro h; apply hc; exact UInt8.toNat_inj.mp (by simpa using h)
  have := le_foldl xs (0 * 256 + x.toNat)
  simp only [fromBE, List.foldl_cons]
  omega

/-- A canonical byte string is `BE` of its value. -/
theorem toBE_fromBE {bs : List UInt8} (hc : Canonical bs) : toBE (fromBE bs) = bs := by
  induction bs using snocInduction with
  | nil => simp [fromBE_nil, toBE_zero]
  | snoc init b ih =>
    rw [fromBE_append_single]
    by_cases hi : init = []
    · subst hi
      simp only [Canonical, List.nil_append, List.head?_cons, ne_eq, Option.some.injEq] at hc
      have hb : b.toNat ≠ 0 := by
        intro h; apply hc; exact UInt8.toNat_inj.mp (by simpa using h)
      have hb' : b.toNat < 256 := b.toNat_lt
      rw [fromBE_nil, toBE_pos (by omega)]
      have : (0 * 256 + b.toNat) / 256 = 0 := by omega
      rw [this, toBE_zero]
      simp only [List.nil_append, List.cons.injEq, and_true]
      apply UInt8.toNat_inj.mp
      simp only [UInt8.toNat_ofNat']
      omega
    · have hci : Canonical init := by
        obtain ⟨x, xs, rfl⟩ := List.exists_cons_of_ne_nil hi
        simpa [Canonical] using hc
      have hpos := fromBE_pos hci hi
      have hb' : b.toNat < 256 := b.toNat_lt
      rw [toBE_pos (by omega)]
      have h1 : (fromBE init * 256 + b.toNat) / 256 = fromBE init := by omega
      have h2 : (fromBE init * 256 + b.toNat) % 256 = b.toNat := by omega
      rw [h1, h2, ih hci]
      simp

/-- Any byte string reads back below `256 ^ length`. -/
theorem fromBE_lt (bs : List UInt8) : fromBE bs < 256 ^ bs.length := by
  induction bs using snocInduction with
  | nil => simp [fromBE_nil]
  | snoc init b ih =>
    rw [fromBE_append_single, List.length_append, List.length_singleton, Nat.pow_succ]
    have := b.toNat_lt
    have : (fromBE init + 1) * 256 ≤ 256 ^ init.length * 256 := Nat.mul_le_mul_right _ ih
    omega

/-- `BE(n)` fits in `k` bytes when `n < 256 ^ k`. -/
theorem length_toBE_le {n k : Nat} (h : n < 256 ^ k) : (toBE n).length ≤ k := by
  induction k generalizing n with
  | zero => simp at h; subst h; simp [toBE_zero]
  | succ k ih =>
    by_cases hn : n = 0
    · subst hn; simp [toBE_zero]
    · rw [toBE_pos hn, List.length_append, List.length_singleton]
      have : n / 256 < 256 ^ k := by
        rw [Nat.pow_succ] at h; exact Nat.div_lt_of_lt_mul (by rw [Nat.mul_comm]; exact h)
      have := ih this
      omega

/-- Conversely, `BE(n)` fits in `k` bytes only when `n < 256 ^ k`. -/
theorem lt_of_length_le {n k : Nat} (h : (toBE n).length ≤ k) : n < 256 ^ k := by
  have := fromBE_lt (toBE n)
  rw [fromBE_toBE] at this
  exact Nat.lt_of_lt_of_le this (Nat.pow_le_pow_right (by decide) h)

/-- `toBE` fits in `k` bytes exactly when the value is below `256 ^ k`. -/
theorem length_toBE_le_iff (n k : Nat) : (toBE n).length ≤ k ↔ n < 256 ^ k :=
  ⟨lt_of_length_le, length_toBE_le⟩

end OxProofs.Tx
