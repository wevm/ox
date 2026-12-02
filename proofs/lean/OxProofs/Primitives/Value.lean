import OxProofs.Primitives.Base58

/-!
# Value: decimal fixed-point units

`Value.format(v, d)` writes the integer `v` scaled by `10^−d` as an exact
decimal; `Value.from(s, d)` reads a decimal and scales it by `10^d`. The spec
here is exact decimal fixed-point arithmetic: `format` is the exact value with
no trailing fractional zeros and no trailing `.`, and `from` multiplies the
exact rational by `10^d` and rounds to an integer, half away from zero, when
the input has more than `d` fractional digits. (Ox's docs do not state a
rounding mode; half away from zero is what its code does and what viem's
`parseUnits` does.)

Both work on parsed decimals (`Decimal`: sign, integer digits, fraction
digits); turning strings into `Decimal`s (Ox's
`/^-?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/` and `split('.')`) and back is not in
the proofs, and is checked by the vectors.

Proved:
* `oxFrom_eq_spec`: Ox's algorithm (trim trailing zeros, keep `d` fraction
  digits, add one if the next digit is `≥ 5`, carrying into the integer part)
  equals exact rounding half away from zero, for every decimal and `d`.
* `from_format`: `from (format v d) d = v` for every integer `v` and every `d`.
-/

namespace OxProofs.Primitives.Value

open OxProofs.Primitives.Base58 (ofDigits digits ofDigits_append ofDigits_digits ofDigits_zeros
  snoc_induction)

/-- A parsed decimal: `-`, the integer digits, the fraction digits. -/
structure Decimal where
  neg : Bool
  int : List Nat
  frac : List Nat
  deriving Repr, BEq

/-- Remove trailing zeros (Ox's `trimTrailingZeros`). -/
def trimZeros (l : List Nat) : List Nat := (l.reverse.dropWhile (· = 0)).reverse

/-- `d` decimal digits of `r`, zero-padded on the left (`padStart(d, '0')`). -/
def fixed : Nat → Nat → List Nat
  | 0, _ => []
  | d + 1, r => fixed d (r / 10) ++ [r % 10]

/-- `Value.format(v, d)`: `−` for negatives, the integer part (`0` if none),
and the `d`-digit fraction without trailing zeros. -/
def format (v : Int) (d : Nat) : Decimal :=
  let a := v.natAbs
  let q := a / 10 ^ d
  { neg := decide (v < 0)
    int := if q = 0 then [0] else digits 10 (by decide) q
    frac := trimZeros (fixed d (a % 10 ^ d)) }

/-- The magnitude `|x|·10^d`, rounded half away from zero: with `k` fraction
digits and `N` the value of all digits, `N·10^(d−k)` when `k ≤ d`, otherwise
`⌊N / 10^(k−d)⌋` plus one if the remainder is at least half of `10^(k−d)`. -/
def magnitude (int frac : List Nat) (d : Nat) : Nat :=
  let n := ofDigits 10 (int ++ frac)
  let k := frac.length
  if k ≤ d then n * 10 ^ (d - k)
  else
    let D := 10 ^ (k - d)
    n / D + (if 2 * (n % D) ≥ D then 1 else 0)

/-- The spec of `Value.from(s, d)`. -/
def fromSpec (x : Decimal) (d : Nat) : Int :=
  if x.neg then -(magnitude x.int x.frac d : Int) else magnitude x.int x.frac d

/-- `Value.from` as Ox writes it, on parsed digits: trim trailing zeros; with
`d = 0` add one if the first fraction digit is `≥ 5`; with more than `d`
fraction digits keep `d` and add one (with carry) if the next is `≥ 5`;
otherwise pad the fraction to `d` digits. -/
def oxFrom (x : Decimal) (d : Nat) : Int :=
  let frac := trimZeros x.frac
  let m : Nat :=
    if d = 0 then
      ofDigits 10 x.int + (if frac.length > 0 ∧ frac.getD 0 0 ≥ 5 then 1 else 0)
    else if frac.length > d then
      ofDigits 10 (x.int ++ frac.take d) + (if frac.getD d 0 ≥ 5 then 1 else 0)
    else ofDigits 10 (x.int ++ frac ++ List.replicate (d - frac.length) 0)
  if x.neg then -(m : Int) else m

theorem ofDigits_append' (l m : List Nat) :
    ofDigits 10 (l ++ m) = ofDigits 10 l * 10 ^ m.length + ofDigits 10 m := by
  induction m using snoc_induction with
  | nil => simp [ofDigits]
  | append_singleton m a ih =>
    rw [← List.append_assoc, ofDigits_append, ih, ofDigits_append, List.length_append]
    simp only [List.length_singleton, Nat.pow_succ, Nat.mul_add]
    rw [Nat.mul_comm 10 (ofDigits 10 l * 10 ^ m.length), Nat.mul_assoc]
    omega

theorem ofDigits_replicate (l : List Nat) (n : Nat) :
    ofDigits 10 (l ++ List.replicate n 0) = ofDigits 10 l * 10 ^ n := by
  rw [ofDigits_append']
  have : ofDigits 10 (List.replicate n 0) = 0 := by
    have := ofDigits_zeros 10 n []
    simpa [ofDigits] using this
  simp [this]

theorem ofDigits_lt (l : List Nat) (h : ∀ d ∈ l, d < 10) : ofDigits 10 l < 10 ^ l.length := by
  induction l using snoc_induction with
  | nil => simp [ofDigits]
  | append_singleton l a ih =>
    have ha := h a (by simp)
    have := ih (fun d hd => h d (by simp [hd]))
    rw [ofDigits_append, List.length_append, List.length_singleton, Nat.pow_succ]
    omega

theorem trimZeros_spec (l : List Nat) :
    l = trimZeros l ++ List.replicate (l.length - (trimZeros l).length) 0 := by
  have h := (List.takeWhile_append_dropWhile (p := fun x => decide (x = 0)) (l := l.reverse))
  have hz : l.reverse.takeWhile (· = 0) = List.replicate (l.reverse.takeWhile (· = 0)).length 0 := by
    apply List.eq_replicate_iff.mpr
    refine ⟨rfl, fun x hx => ?_⟩
    have := List.all_eq_true.mp List.all_takeWhile x hx
    simpa using this
  have hl : l = (l.reverse.dropWhile (· = 0)).reverse ++ (l.reverse.takeWhile (· = 0)).reverse := by
    rw [← List.reverse_append, h, List.reverse_reverse]
  have hlen : l.length = (trimZeros l).length + (l.reverse.takeWhile (· = 0)).length := by
    conv => lhs; rw [hl]
    simp [trimZeros]
  conv => lhs; rw [hl]
  unfold trimZeros
  rw [hz, List.reverse_replicate]
  congr 2
  unfold trimZeros at hlen
  simp at hlen ⊢
  omega

theorem trimZeros_length (l : List Nat) : (trimZeros l).length ≤ l.length := by
  have := congrArg List.length (trimZeros_spec l)
  simp at this
  omega

theorem fixed_length (d r : Nat) : (fixed d r).length = d := by
  induction d generalizing r with
  | zero => rfl
  | succ d ih => simp [fixed, ih]

theorem ofDigits_fixed (d r : Nat) (h : r < 10 ^ d) : ofDigits 10 (fixed d r) = r := by
  induction d generalizing r with
  | zero => simp at h; subst h; rfl
  | succ d ih =>
    rw [fixed, ofDigits_append, ih (r / 10) (by rw [Nat.pow_succ] at h; omega)]
    omega

/-- The rounding-digit fact behind Ox's "look at the next digit" rule: with a
next digit `a` and any tail `b` below one unit of the next place `p`, the
remainder `a·p + b` is at least half of `10·p` exactly when `a ≥ 5`. -/
theorem half_iff (a b p : Nat) (ha : a < 10) (hb : b < p) :
    2 * (a * p + b) ≥ 10 * p ↔ a ≥ 5 := by
  rcases a with _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | a <;>
    (try simp only [Nat.add_mul, Nat.one_mul, Nat.zero_mul]) <;> omega

private theorem magnitude_short (I F : List Nat) (d : Nat) (h : (trimZeros F).length ≤ d) :
    magnitude I F d = ofDigits 10 (I ++ trimZeros F) * 10 ^ (d - (trimZeros F).length) := by
  have hF := trimZeros_spec F
  have hN : ofDigits 10 (I ++ F) = ofDigits 10 (I ++ trimZeros F) *
      10 ^ (F.length - (trimZeros F).length) := by
    conv => lhs; rw [hF]
    rw [← List.append_assoc, ofDigits_replicate]
  have hk := trimZeros_length F
  unfold magnitude
  simp only [hN]
  split
  · rw [Nat.mul_assoc, ← Nat.pow_add]; congr 2; omega
  · have e : F.length - (trimZeros F).length = (d - (trimZeros F).length) + (F.length - d) := by
      omega
    rw [e, Nat.pow_add, ← Nat.mul_assoc, Nat.mul_div_cancel _ (Nat.pow_pos (by decide : 0 < 10)),
      Nat.mul_mod_left]
    simp

private theorem magnitude_long (I F : List Nat) (d : Nat) (hF10 : ∀ x ∈ F, x < 10)
    (h : d < (trimZeros F).length) :
    magnitude I F d = ofDigits 10 (I ++ F.take d) + (if F.getD d 0 ≥ 5 then 1 else 0) := by
  have hk := trimZeros_length F
  have hd : d < F.length := by omega
  obtain ⟨a, T, hT⟩ : ∃ a T, F.drop d = a :: T := by
    cases h' : F.drop d with
    | nil => simp at h'; omega
    | cons a T => exact ⟨a, T, rfl⟩
  have hFsplit : F = F.take d ++ (a :: T) := by rw [← hT, List.take_append_drop]
  have h0 : F[d]? = some a := by
    have := congrArg (·[0]?) hT
    simpa [List.getElem?_drop] using this
  have ha : F.getD d 0 = a := by simp [List.getD_eq_getElem?_getD, h0]
  have haT : a < 10 ∧ ∀ x ∈ T, x < 10 := by
    refine ⟨hF10 a ?_, fun x hx => hF10 x ?_⟩
    · rw [hFsplit]; simp
    · rw [hFsplit]; simp [hx]
  have hTlen : (a :: T).length = F.length - d := by rw [← hT, List.length_drop]
  have hTlt := ofDigits_lt T haT.2
  have hN : ofDigits 10 (I ++ F) =
      ofDigits 10 (I ++ F.take d) * 10 ^ (F.length - d) + (a * 10 ^ T.length + ofDigits 10 T) := by
    conv => lhs; rw [hFsplit]
    have hs : ofDigits 10 (a :: T) = a * 10 ^ T.length + ofDigits 10 T := by
      have := ofDigits_append' [a] T
      simpa [ofDigits] using this
    rw [← List.append_assoc, ofDigits_append' _ (a :: T), hTlen, hs]
  have hD : 10 ^ (F.length - d) = 10 * 10 ^ T.length := by
    simp at hTlen; rw [← hTlen, Nat.pow_succ, Nat.mul_comm]
  have hrem : a * 10 ^ T.length + ofDigits 10 T < 10 ^ (F.length - d) := by
    rw [hD]
    have : a * 10 ^ T.length ≤ 9 * 10 ^ T.length := Nat.mul_le_mul_right _ (by omega)
    omega
  have hDpos : 0 < 10 ^ (F.length - d) := Nat.pow_pos (by decide : 0 < 10)
  have half := half_iff a (ofDigits 10 T) (10 ^ T.length) haT.1 hTlt
  unfold magnitude
  simp only []
  rw [if_neg (by omega), hN, ha]
  generalize ofDigits 10 (I ++ F.take d) = X at *
  generalize a * 10 ^ T.length + ofDigits 10 T = R at *
  have hdiv : (X * 10 ^ (F.length - d) + R) / 10 ^ (F.length - d) = X := by
    rw [Nat.mul_comm, Nat.add_comm, Nat.add_mul_div_left _ _ hDpos, Nat.div_eq_of_lt hrem,
      Nat.zero_add]
  have hmod : (X * 10 ^ (F.length - d) + R) % 10 ^ (F.length - d) = R := by
    rw [Nat.mul_comm, Nat.add_comm, Nat.add_mul_mod_self_left, Nat.mod_eq_of_lt hrem]
  rw [hdiv, hmod, hD]
  by_cases h5 : a ≥ 5
  · rw [if_pos (half.mpr h5), if_pos h5]
  · rw [if_neg (fun e => h5 (half.mp e)), if_neg h5]

theorem take_trimZeros (F : List Nat) (d : Nat) (h : d ≤ (trimZeros F).length) :
    (trimZeros F).take d = F.take d := by
  conv => rhs; rw [trimZeros_spec F]
  rw [List.take_append_of_le_length h]

theorem getD_trimZeros (F : List Nat) (d : Nat) (h : d < (trimZeros F).length) :
    (trimZeros F).getD d 0 = F.getD d 0 := by
  conv => rhs; rw [trimZeros_spec F]
  simp [List.getD_eq_getElem?_getD, List.getElem?_append_left h]

/-- Ox's rounding is exact rounding half away from zero. -/
theorem oxFrom_eq_spec (x : Decimal) (d : Nat) (h10 : ∀ c ∈ x.frac, c < 10) :
    oxFrom x d = fromSpec x d := by
  have hm : (if d = 0 then
        ofDigits 10 x.int + (if (trimZeros x.frac).length > 0 ∧ (trimZeros x.frac).getD 0 0 ≥ 5
          then 1 else 0)
      else if (trimZeros x.frac).length > d then
        ofDigits 10 (x.int ++ (trimZeros x.frac).take d) +
          (if (trimZeros x.frac).getD d 0 ≥ 5 then 1 else 0)
      else ofDigits 10 (x.int ++ trimZeros x.frac ++
        List.replicate (d - (trimZeros x.frac).length) 0)) = magnitude x.int x.frac d := by
    by_cases hl : d < (trimZeros x.frac).length
    · rw [magnitude_long _ _ _ h10 hl]
      split
      · rename_i h0; subst h0; rw [getD_trimZeros _ _ hl]; simp [hl]
      · rw [take_trimZeros _ _ (Nat.le_of_lt hl), getD_trimZeros _ _ hl]
    · rw [magnitude_short _ _ _ (by omega), ofDigits_replicate]
      split
      · rename_i h0; subst h0
        have : (trimZeros x.frac).length = 0 := by omega
        simp [List.length_eq_zero_iff.mp this, ofDigits]
      · rfl
  unfold oxFrom fromSpec
  simp only [hm]

/-- Formatting then parsing is the identity, for every integer and every
number of decimals. -/
theorem from_format (v : Int) (d : Nat) : fromSpec (format v d) d = v := by
  let a := v.natAbs
  have hr : a % 10 ^ d < 10 ^ d := Nat.mod_lt _ (Nat.pow_pos (by decide : 0 < 10))
  have hfix := trimZeros_spec (fixed d (a % 10 ^ d))
  rw [fixed_length] at hfix
  have hk := trimZeros_length (fixed d (a % 10 ^ d))
  rw [fixed_length] at hk
  have hint : ofDigits 10 (if a / 10 ^ d = 0 then [0] else digits 10 (by decide) (a / 10 ^ d))
      = a / 10 ^ d := by
    split
    · rename_i h; rw [h]; rfl
    · exact ofDigits_digits 10 (by decide) _
  have hmag : magnitude (format v d).int (format v d).frac d = a := by
    simp only [format]
    unfold magnitude
    rw [if_pos hk, ofDigits_append', hint, Nat.add_mul, Nat.mul_assoc, ← Nat.pow_add,
      Nat.add_sub_cancel' hk, ← ofDigits_replicate, ← hfix, ofDigits_fixed _ _ hr]
    exact Nat.div_add_mod' a (10 ^ d)
  unfold fromSpec
  rw [hmag]
  simp only [format, decide_eq_true_eq]
  split <;> omega

end OxProofs.Primitives.Value
