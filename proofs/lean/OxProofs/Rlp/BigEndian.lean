import OxProofs.Rlp.Spec

/-!
# Minimal big-endian integers

Facts about `toBE` and `fromBE` that the RLP length prefixes and every integer
field of a transaction rely on: `BE` round-trips, never starts with a zero byte,
and fits in `k` bytes exactly when the value is below `256^k`.
-/

namespace OxProofs.Rlp

theorem toNat_ofNat_of_lt {k : Nat} (h : k < 256) : (UInt8.ofNat k).toNat = k := by
  simp; omega

theorem toBE_zero : toBE 0 = [] := by simp [toBE]

theorem toBE_pos {n : Nat} (h : n ≠ 0) :
    toBE n = toBE (n / 256) ++ [UInt8.ofNat (n % 256)] := by
  rw [toBE]; simp [h]

/-- Appending one byte to a nonzero big-endian value appends it to `BE`. -/
theorem toBE_mul_add {m : Nat} (b : UInt8) (h : m ≠ 0) :
    toBE (m * 256 + b.toNat) = toBE m ++ [b] := by
  have hb := UInt8.toNat_lt b
  rw [toBE_pos (by omega)]
  have h1 : (m * 256 + b.toNat) / 256 = m := by omega
  have h2 : (m * 256 + b.toNat) % 256 = b.toNat := by omega
  rw [h1, h2]
  simp

theorem fromBE_cons (b : UInt8) (bs : List UInt8) :
    fromBE (b :: bs) = bs.foldl (fun acc b => acc * 256 + b.toNat) b.toNat := by
  simp [fromBE]

theorem toBE_foldl {acc : Nat} (bs : List UInt8) (h : acc ≠ 0) :
    toBE (bs.foldl (fun acc b => acc * 256 + b.toNat) acc) = toBE acc ++ bs := by
  induction bs generalizing acc with
  | nil => simp
  | cons b bs ih =>
    simp only [List.foldl_cons]
    rw [ih (by omega), toBE_mul_add b h]
    simp

/-- `BE` inverts `fromBE` on byte strings without a leading zero. -/
theorem toBE_fromBE {bs : List UInt8} (hne : bs ≠ []) (hz : (bs.headD 0).toNat ≠ 0) :
    toBE (fromBE bs) = bs := by
  match bs, hne with
  | b :: bs, _ =>
    simp at hz
    rw [fromBE_cons, toBE_foldl bs hz]
    have : toBE b.toNat = [b] := by
      have := toBE_mul_add (m := 0) b
      rw [toBE_pos hz]
      have h1 : b.toNat / 256 = 0 := by have := UInt8.toNat_lt b; omega
      have h2 : UInt8.ofNat (b.toNat % 256) = b := by
        apply UInt8.toNat_inj.mp; simp
      rw [h1, h2, toBE_zero]; rfl
    rw [this]; rfl

theorem fromBE_toBE (n : Nat) : fromBE (toBE n) = n := by
  induction n using Nat.strongRecOn with
  | ind n ih =>
    by_cases h : n = 0
    · subst h; simp [toBE_zero, fromBE]
    · rw [toBE_pos h]
      simp only [fromBE, List.foldl_append, List.foldl_cons, List.foldl_nil]
      have := ih (n / 256) (by omega)
      simp only [fromBE] at this
      rw [this]
      simp; omega

theorem toBE_ne_nil {n : Nat} (h : n ≠ 0) : toBE n ≠ [] := by
  rw [toBE_pos h]; simp

theorem toBE_headD {n : Nat} (h : n ≠ 0) : ((toBE n).headD 0).toNat ≠ 0 := by
  induction n using Nat.strongRecOn with
  | ind n ih =>
    rw [toBE_pos h]
    by_cases h' : n / 256 = 0
    · rw [h', toBE_zero]; simp; omega
    · have := ih (n / 256) (by omega) h'
      have hne := toBE_ne_nil h'
      match hl : toBE (n / 256), hne with
      | c :: cs, _ => rw [hl] at this; simpa using this

theorem length_toBE_le {n k : Nat} (h : n < 256 ^ k) : (toBE n).length ≤ k := by
  induction k generalizing n with
  | zero => simp at h; subst h; simp [toBE_zero]
  | succ k ih =>
    by_cases hn : n = 0
    · subst hn; simp [toBE_zero]
    · rw [toBE_pos hn]
      have : n / 256 < 256 ^ k := by
        rw [Nat.pow_succ] at h
        exact Nat.div_lt_of_lt_mul (by rw [Nat.mul_comm]; exact h)
      simp; have := ih this; omega

theorem length_toBE_pos {n : Nat} (h : n ≠ 0) : 1 ≤ (toBE n).length := by
  rw [toBE_pos h]; simp

theorem foldl_lt (bs : List UInt8) (acc : Nat) :
    bs.foldl (fun acc b => acc * 256 + b.toNat) acc < (acc + 1) * 256 ^ bs.length := by
  induction bs generalizing acc with
  | nil => simp
  | cons b bs ih =>
    simp only [List.foldl_cons, List.length_cons]
    have h1 := ih (acc * 256 + b.toNat)
    have hb := UInt8.toNat_lt b
    have h2 : (acc * 256 + b.toNat + 1) * 256 ^ bs.length ≤ (acc + 1) * 256 ^ (bs.length + 1) := by
      rw [Nat.pow_succ, ← Nat.mul_assoc, Nat.mul_right_comm]
      apply Nat.mul_le_mul_right
      omega
    omega

theorem fromBE_lt (bs : List UInt8) : fromBE bs < 256 ^ bs.length := by
  have := foldl_lt bs 0; simpa [fromBE] using this

end OxProofs.Rlp
