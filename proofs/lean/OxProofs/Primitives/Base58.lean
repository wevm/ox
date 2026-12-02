/-!
# Base58 (Bitcoin alphabet)

There is no RFC; the reference is Bitcoin Core's `src/base58.cpp` (the
alphabet `123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz`, which
omits `0`, `O`, `I`, `l`), whose `EncodeBase58` writes one `1` per leading zero
byte followed by the base-58 digits of the remaining big-endian integer, and
whose `DecodeBase58` inverts it (rejecting any other character). The IETF draft
`draft-msporny-base58` states the same algorithm.

Proved: `decode_encode`, the full round-trip on every byte string, including
the leading-zero part and the bignum part (`digits_ofDigits`: base-`b` digits
invert positional evaluation on digit lists without a leading zero).

Ox (`src/core/Base58.ts`, `src/core/internal/base58.ts`) computes the same
digits in chunks of nine (`58^9 < 2^53`); that chunking is not modelled, and the
vectors check it.
-/

namespace OxProofs.Primitives.Base58

/-- Positional value of big-endian base-`b` digits. -/
def ofDigits (b : Nat) (ds : List Nat) : Nat := ds.foldl (fun acc d => b * acc + d) 0

/-- Base-`b` digits of `n`, most significant first; none for 0. -/
def digits (b : Nat) (hb : 2 ≤ b) (n : Nat) : List Nat :=
  if n = 0 then [] else digits b hb (n / b) ++ [n % b]
termination_by n
decreasing_by exact Nat.div_lt_self (by omega) (by omega)

theorem ofDigits_append (b : Nat) (ds : List Nat) (d : Nat) :
    ofDigits b (ds ++ [d]) = b * ofDigits b ds + d := by
  simp [ofDigits, List.foldl_append]

theorem ofDigits_zeros (b z : Nat) (ds : List Nat) :
    ofDigits b (List.replicate z 0 ++ ds) = ofDigits b ds := by
  induction z with
  | zero => rfl
  | succ z ih =>
    simp only [ofDigits, List.replicate_succ, List.cons_append, List.foldl_cons, Nat.mul_zero,
      Nat.add_zero] at ih ⊢
    exact ih

theorem digits_lt (b : Nat) (hb : 2 ≤ b) (n : Nat) : ∀ d ∈ digits b hb n, d < b := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    intro d hd
    rw [digits] at hd
    split at hd
    · simp at hd
    · simp only [List.mem_append, List.mem_singleton] at hd
      rcases hd with hd | rfl
      · exact ih (n / b) (Nat.div_lt_self (by omega) (by omega)) d hd
      · exact Nat.mod_lt _ (by omega)

theorem ofDigits_digits (b : Nat) (hb : 2 ≤ b) (n : Nat) : ofDigits b (digits b hb n) = n := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    rw [digits]
    split
    · simp_all [ofDigits]
    · rw [ofDigits_append, ih (n / b) (Nat.div_lt_self (by omega) (by omega))]
      exact Nat.div_add_mod n b

/-- A digit list has no leading zero. -/
def NoLeadingZero (ds : List Nat) : Prop := ds.head? ≠ some 0

theorem digits_noLeadingZero (b : Nat) (hb : 2 ≤ b) (n : Nat) :
    NoLeadingZero (digits b hb n) := by
  induction n using Nat.strongRecOn with
  | _ n ih =>
    unfold NoLeadingZero
    rw [digits]
    split
    · simp
    · rename_i hn
      by_cases hq : n / b = 0
      · rw [digits, if_pos hq]
        simp only [List.nil_append, List.head?_cons, ne_eq, Option.some.injEq]
        have : n < b := by
          rcases Nat.lt_or_ge n b with h | h
          · exact h
          · have := Nat.div_pos h (by omega); omega
        rw [Nat.mod_eq_of_lt this]; exact hn
      · have := ih (n / b) (Nat.div_lt_self (by omega) (by omega))
        unfold NoLeadingZero at this
        cases h : digits b hb (n / b) with
        | nil => rw [digits, if_neg hq] at h; simp at h
        | cons d ds => rw [h] at this; simpa using this

theorem snoc_induction {P : List Nat → Prop} (nil : P [])
    (append_singleton : ∀ l a, P l → P (l ++ [a])) : ∀ l, P l := by
  intro l
  rw [← List.reverse_reverse l]
  generalize l.reverse = r
  induction r with
  | nil => exact nil
  | cons a r ih => simp only [List.reverse_cons]; exact append_singleton _ _ ih

private theorem mem_takeWhile {α : Type} {p : α → Bool} {l : List α} {x : α}
    (h : x ∈ l.takeWhile p) : p x = true :=
  List.all_eq_true.mp List.all_takeWhile x h

private theorem ofDigits_pos (b : Nat) (hb : 0 < b) (ds : List Nat) (d : Nat) (hd : d ≠ 0) :
    0 < ofDigits b (d :: ds) := by
  induction ds using snoc_induction with
  | nil => simp [ofDigits]; omega
  | append_singleton ds e ih =>
    rw [← List.cons_append, ofDigits_append]
    exact Nat.lt_of_lt_of_le (Nat.mul_pos hb ih) (Nat.le_add_right _ _)

/-- Digits invert positional value on digit lists without a leading zero:
the bignum half of the Base58 round-trip (and of minimal big-endian bytes). -/
theorem digits_ofDigits (b : Nat) (hb : 2 ≤ b) (ds : List Nat) (hlt : ∀ d ∈ ds, d < b)
    (hz : NoLeadingZero ds) : digits b hb (ofDigits b ds) = ds := by
  induction ds using snoc_induction with
  | nil => simp [ofDigits, digits]
  | append_singleton ds d ih =>
    have hd : d < b := hlt d (by simp)
    rw [ofDigits_append, digits]
    have hdiv : (b * ofDigits b ds + d) / b = ofDigits b ds := by
      rw [Nat.mul_comm, Nat.add_comm, Nat.add_mul_div_right _ _ (by omega),
        Nat.div_eq_of_lt hd, Nat.zero_add]
    have hmod : (b * ofDigits b ds + d) % b = d := by
      rw [Nat.mul_comm, Nat.add_comm, Nat.add_mul_mod_self_right, Nat.mod_eq_of_lt hd]
    cases ds with
    | nil =>
      have : d ≠ 0 := by unfold NoLeadingZero at hz; simpa using hz
      simp only [ofDigits, List.foldl_nil, Nat.mul_zero, Nat.zero_add] at *
      rw [if_neg this, digits]; simp [Nat.div_eq_of_lt hd, Nat.mod_eq_of_lt hd]
    | cons e es =>
      have he : e ≠ 0 := by unfold NoLeadingZero at hz; simpa using hz
      have hpos := ofDigits_pos b (by omega) es e he
      rw [if_neg (by have := Nat.mul_pos (show 0 < b by omega) hpos; omega), hdiv, hmod,
        ih (fun x hx => hlt x (List.mem_append_left _ hx)) (by unfold NoLeadingZero; simpa using he)]

/-- The Bitcoin alphabet. -/
def alphabet : List Char := "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz".toList

theorem alphabet_omits : ∀ c ∈ ['0', 'O', 'I', 'l'], c ∉ alphabet := by decide

def char (v : Nat) : Char := alphabet.getD v '1'

def value (c : Char) : Option Nat := alphabet.idxOf? c

theorem value_char : ∀ v : Fin 58, value (char v.val) = some v.val := by decide +kernel

theorem char_zero : char 0 = '1' := rfl

theorem char_ne_one : ∀ v : Fin 58, v.val ≠ 0 → char v.val ≠ '1' := by decide

/-- `EncodeBase58`: a `1` per leading zero byte, then the base-58 digits of the
big-endian value. -/
def encode (bs : List UInt8) : List Char :=
  let z := (bs.takeWhile (· = 0)).length
  List.replicate z '1' ++ (digits 58 (by decide) (ofDigits 256 (bs.map UInt8.toNat))).map char

/-- `DecodeBase58`: every character must be in the alphabet; a zero byte per
leading `1`, then the minimal big-endian bytes of the value. -/
def decode (s : List Char) : Option (List UInt8) := do
  let vs ← s.mapM value
  let z := (s.takeWhile (· = '1')).length
  pure (List.replicate z 0 ++ (digits 256 (by decide) (ofDigits 58 vs)).map Nat.toUInt8)

private theorem mapM_value_char (l : List Nat) (h : ∀ v ∈ l, v < 58) :
    (l.map char).mapM value = some l := by
  induction l with
  | nil => rfl
  | cons v l ih =>
    simp only [List.map_cons, List.mapM_cons, value_char ⟨v, h v (by simp)⟩,
      ih (fun t ht => h t (by simp [ht]))]
    rfl

private theorem takeWhile_zero_ofDigits (bs : List UInt8) :
    ofDigits 256 (bs.map UInt8.toNat)
      = ofDigits 256 ((bs.dropWhile (· = 0)).map UInt8.toNat) := by
  conv => lhs; rw [← List.takeWhile_append_dropWhile (p := fun b => decide (b = 0)) (l := bs)]
  have : (bs.takeWhile (· = 0)).map UInt8.toNat = List.replicate (bs.takeWhile (· = 0)).length 0 := by
    apply List.eq_replicate_iff.mpr
    refine ⟨by simp, ?_⟩
    intro x hx
    simp only [List.mem_map] at hx
    obtain ⟨b, hb, rfl⟩ := hx
    have := mem_takeWhile hb
    simp only [decide_eq_true_eq] at this
    simp [this]
  rw [List.map_append, this, ofDigits_zeros]

/-- Decoding inverts encoding on every byte string. -/
theorem decode_encode (bs : List UInt8) : decode (encode bs) = some bs := by
  have h58 : (2 : Nat) ≤ 58 := by decide
  let ds := digits 58 (by decide) (ofDigits 256 (bs.map UInt8.toNat))
  have hds : ∀ v ∈ ds, v < 58 := digits_lt 58 h58 _
  have hnz := digits_noLeadingZero 58 h58 (ofDigits 256 (bs.map UInt8.toNat))
  unfold decode encode
  simp only [List.mapM_append]
  have hones : (List.replicate (bs.takeWhile (· = 0)).length '1').mapM value
      = some (List.replicate (bs.takeWhile (· = 0)).length 0) := by
    induction (bs.takeWhile (· = 0)).length with
    | zero => rfl
    | succ n ih => simp only [List.replicate_succ, List.mapM_cons, ih]; rfl
  rw [hones, mapM_value_char _ hds]
  simp only [Option.bind_eq_bind, Option.bind_some, Option.pure_def, Option.some.injEq]
  -- the number of leading `1`s is the number of leading zero bytes
  have hcount : ((List.replicate (bs.takeWhile (· = 0)).length '1' ++ ds.map char).takeWhile
      (· = '1')).length = (bs.takeWhile (· = 0)).length := by
    rw [List.takeWhile_append]
    have hrep : (List.replicate (bs.takeWhile (· = 0)).length '1').takeWhile (· = '1')
        = List.replicate (bs.takeWhile (· = 0)).length '1' := by
      induction (bs.takeWhile (· = 0)).length with
      | zero => rfl
      | succ n ih => simp [List.replicate_succ, List.takeWhile_cons, ih]
    rw [hrep]
    simp only [List.length_replicate, ite_true, List.length_append]
    cases hd : ds with
    | nil => simp
    | cons v vs =>
      have hv : v < 58 := hds v (by rw [hd]; simp)
      have hv0 : v ≠ 0 := by
        unfold NoLeadingZero at hnz
        rw [show digits 58 _ _ = ds from rfl, hd] at hnz
        intro h; apply hnz; simp [h]
      simp [List.map_cons, List.takeWhile_cons, char_ne_one ⟨v, hv⟩ hv0]
  rw [hcount, ofDigits_zeros, ofDigits_digits, takeWhile_zero_ofDigits]
  have hb : ∀ d ∈ (bs.dropWhile (· = 0)).map UInt8.toNat, d < 256 := by
    intro d hd; simp only [List.mem_map] at hd; obtain ⟨b, _, rfl⟩ := hd; exact b.toNat_lt
  have hz : NoLeadingZero ((bs.dropWhile (· = 0)).map UInt8.toNat) := by
    unfold NoLeadingZero
    cases h : bs.dropWhile (· = 0) with
    | nil => simp
    | cons b rest =>
      have := List.head_dropWhile_not (fun b : UInt8 => decide (b = 0)) (l := bs) (by simp [h])
      simp only [h, List.head_cons, decide_eq_true_eq] at this
      simp only [List.map_cons, List.head?_cons, ne_eq, Option.some.injEq]
      intro e
      have : b = 0 := UInt8.toNat_inj.mp e
      simp_all
  rw [digits_ofDigits 256 (by decide) _ hb hz]
  have hzeros : List.replicate (bs.takeWhile (· = 0)).length (0 : UInt8) = bs.takeWhile (· = 0) := by
    symm; apply List.eq_replicate_iff.mpr
    refine ⟨rfl, ?_⟩
    intro b hb
    have := mem_takeWhile hb
    simpa using this
  rw [List.map_map]
  have hid : List.map (Nat.toUInt8 ∘ UInt8.toNat) (bs.dropWhile (· = 0)) = bs.dropWhile (· = 0) := by
    conv => rhs; rw [← List.map_id (bs.dropWhile (· = 0))]
    apply List.map_congr_left; intro b _; simp
  rw [hid, hzeros, List.takeWhile_append_dropWhile]

end OxProofs.Primitives.Base58
