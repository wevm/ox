import OxProofs.Abi.Spec

/-!
Byte-level lemmas for the ABI model: big-endian words, padding, and reading a
byte string located at a position of a larger input.
-/

namespace OxProofs.Abi

theorem be_length (k n : Nat) : (be k n).length = k := by
  induction k generalizing n with
  | zero => rfl
  | succ k ih => simp [be, ih]

theorem fromBE_append (xs ys : Bytes) :
    fromBE (xs ++ ys) = ys.foldl (fun acc b => acc * 256 + b.toNat) (fromBE xs) := by
  simp [fromBE, List.foldl_append]

theorem fromBE_be (k n : Nat) : fromBE (be k n) = n % 256 ^ k := by
  induction k generalizing n with
  | zero => simp [be, fromBE, Nat.mod_one]
  | succ k ih =>
    rw [be, fromBE_append, ih]
    simp only [List.foldl_cons, List.foldl_nil]
    rw [Nat.pow_succ, Nat.mul_comm (256 ^ k) 256, Nat.mod_mul]
    have : (UInt8.ofNat (n % 256)).toNat = n % 256 := by
      simp
    rw [this]
    omega

theorem word_length (n : Nat) : (word n).length = 32 := be_length 32 n

theorem pow256 : (256 : Nat) ^ 32 = 2 ^ 256 := by decide

theorem fromBE_word (n : Nat) : fromBE (word n) = n % 2 ^ 256 := by
  rw [word, fromBE_be, pow256]

theorem fromBE_word_of_lt {n : Nat} (h : n < 2 ^ 256) : fromBE (word n) = n := by
  rw [fromBE_word, Nat.mod_eq_of_lt h]

theorem padRight_length (bs : Bytes) :
    (padRight bs).length = bs.length + (32 - bs.length % 32) % 32 := by
  simp [padRight]

theorem padRight_length_mod (bs : Bytes) : (padRight bs).length % 32 = 0 := by
  rw [padRight_length]
  have := Nat.mod_lt bs.length (show 32 > 0 by decide)
  by_cases h : bs.length % 32 = 0
  · rw [h]; omega
  · rw [Nat.mod_eq_of_lt (show 32 - bs.length % 32 < 32 by omega)]
    omega

/-- `xs` occurs in `buf` starting at position `p`. -/
def Loc (buf : Bytes) (p : Nat) (xs : Bytes) : Prop :=
  ∃ pre post, buf = pre ++ xs ++ post ∧ pre.length = p

theorem Loc.append {buf : Bytes} {p : Nat} {xs ys : Bytes} (h : Loc buf p (xs ++ ys)) :
    Loc buf p xs ∧ Loc buf (p + xs.length) ys := by
  obtain ⟨pre, post, rfl, rfl⟩ := h
  exact ⟨⟨pre, ys ++ post, by simp, rfl⟩, ⟨pre ++ xs, post, by simp, by simp⟩⟩

theorem Loc.left {buf : Bytes} {p : Nat} {xs ys : Bytes} (h : Loc buf p (xs ++ ys)) :
    Loc buf p xs := h.append.1

theorem Loc.right {buf : Bytes} {p : Nat} {xs ys : Bytes} (h : Loc buf p (xs ++ ys)) :
    Loc buf (p + xs.length) ys := h.append.2

theorem Loc.le {buf : Bytes} {p : Nat} {xs : Bytes} (h : Loc buf p xs) :
    p + xs.length ≤ buf.length := by
  obtain ⟨pre, post, rfl, rfl⟩ := h
  simp

theorem Loc.readN {buf : Bytes} {p : Nat} {xs : Bytes} (h : Loc buf p xs) :
    readN buf p xs.length = some xs := by
  have hle := h.le
  obtain ⟨pre, post, rfl, rfl⟩ := h
  simp only [OxProofs.Abi.readN, hle, ite_true]
  simp

theorem Loc.wordAt {buf : Bytes} {p n : Nat} (h : Loc buf p (word n)) (hn : n < 2 ^ 256) :
    wordAt buf p = some n := by
  have := h.readN
  rw [word_length] at this
  simp [OxProofs.Abi.wordAt, this, fromBE_word_of_lt hn]

theorem readN_some {buf : Bytes} {q n : Nat} {bs : Bytes} (h : readN buf q n = some bs) :
    q + n ≤ buf.length ∧ bs = (buf.drop q).take n := by
  unfold OxProofs.Abi.readN at h
  split at h
  · exact ⟨by assumption, (Option.some.inj h).symm⟩
  · cases h

theorem readN_length {buf : Bytes} {q n : Nat} {bs : Bytes} (h : readN buf q n = some bs) :
    bs.length = n := by
  obtain ⟨hle, rfl⟩ := readN_some h
  simp; omega

theorem wordAt_lt {buf : Bytes} {q n : Nat} (h : wordAt buf q = some n) : n < 2 ^ 256 := by
  unfold OxProofs.Abi.wordAt at h
  cases hr : readN buf q 32 with
  | none => simp [hr] at h
  | some bs =>
    simp [hr] at h
    subst h
    have hl := readN_length hr
    have key : ∀ (xs : Bytes) (acc : Nat), acc < 256 ^ 0 * (1 : Nat) + 0 ∨ True →
        xs.foldl (fun acc b => acc * 256 + b.toNat) acc < (acc + 1) * 256 ^ xs.length := by
      intro xs
      induction xs with
      | nil => intro acc _; simp
      | cons b xs ih =>
        intro acc _
        simp only [List.foldl_cons, List.length_cons]
        have hb := b.toNat_lt
        have := ih (acc * 256 + b.toNat) (Or.inr trivial)
        calc _ < (acc * 256 + b.toNat + 1) * 256 ^ xs.length := this
          _ ≤ ((acc + 1) * 256) * 256 ^ xs.length := by
            apply Nat.mul_le_mul_right; omega
          _ = (acc + 1) * 256 ^ (xs.length + 1) := by
            rw [Nat.pow_succ, Nat.mul_comm (256 ^ xs.length) 256, Nat.mul_assoc]
    have := key bs 0 (Or.inr trivial)
    simp only [fromBE] at *
    rw [hl, pow256] at this
    simpa using this

end OxProofs.Abi
