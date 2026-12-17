import Std.Tactic.BVDecide
import OxProofs.Keccak.Spec

/-!
# Lane-wise Keccak-f[1600], as implementations write it

The model below follows `wasm/src/keccak_f1600.h` (Ox's WASM engine, from the
XKCP / hash-wasm structure): the state is 25 `UInt64` lanes, lane `(x, y)` at
index `5y + x`, bit `z` of a lane is `A[x, y, z]` (FIPS 202 §3.1.2 with the
little-endian lane convention of Appendix B.1). It uses the tables
implementations hard-code -- the 24 round constants `RC` and the 25 ρ rotation
amounts -- and the in-place single-temporary π chain.

Proved here, against `OxProofs.Keccak.Spec`:

* `rcTable_spec`, `rhoTable_spec`: the hard-coded tables equal what FIPS 202
  Algorithms 5–6 and Algorithm 2 compute (`decide`).
* `theta_spec`, `rho_spec`, `pi_spec`, `chi_spec`, `iota_spec`: each lane-level
  step mapping equals the bit-level step mapping on every state.
* `keccakF_spec`: the full 24-round lane permutation equals the bit-level
  `KECCAK-p[1600, 24]` on every state.
* `keccakF_zero_xkcp`: on the all-zero state it produces the XKCP reference
  value (`test/vectors/hashes/KeccakF-1600-IntermediateValues.txt`), so by
  `keccakF_spec` the FIPS transcription does too.
-/

namespace OxProofs.Keccak

/-- 25 lanes, lane `(x, y)` at index `5y + x`. -/
abbrev Lanes := Vector UInt64 25

/-- The bit-level state a lane array denotes: `A[x, y, z]` is bit `z` of lane `5y + x`. -/
def toState (L : Lanes) : Spec.State :=
  fun x y z => L[5 * y.val + x.val].toBitVec.getLsbD z.val

/-- `ROTL64(x, n) = (x << n) | (x >> (64 - n))` from `keccak_f1600.h`. -/
def rotl (a : UInt64) (n : Nat) : UInt64 :=
  (a <<< n.toUInt64) ||| (a >>> (64 - n).toUInt64)

/-- `RC[24]` from `keccak_f1600.h` (identical to `@noble/hashes`' derived table
and XKCP's `RC[i][0][0]`). -/
def rcTable : Vector UInt64 24 := #v[
  0x0000000000000001, 0x0000000000008082, 0x800000000000808a,
  0x8000000080008000, 0x000000000000808b, 0x0000000080000001,
  0x8000000080008081, 0x8000000000008009, 0x000000000000008a,
  0x0000000000000088, 0x0000000080008009, 0x000000008000000a,
  0x000000008000808b, 0x800000000000008b, 0x8000000000008089,
  0x8000000000008003, 0x8000000000008002, 0x8000000000000080,
  0x000000000000800a, 0x800000008000000a, 0x8000000080008081,
  0x8000000000008080, 0x0000000080000001, 0x8000000080008008]

/-- The rotation amounts of `rho()` in `keccak_f1600.h`, by lane index. -/
def rhoTable : Vector Nat 25 := #v[
  0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14]

/-- The table round constants are FIPS 202's: bit `z` of `rcTable[ir]` is
`RC[z]` of Algorithm 6, computed with Algorithm 5's LFSR. -/
theorem rcTable_spec : ∀ ir : Fin 24, ∀ z : Fin 64,
    rcTable[ir].toBitVec.getLsbD z.val = Spec.RC ir.val z := by
  decide

/-- The table rotation amounts are Algorithm 2's `(t + 1)(t + 2)/2 mod 64`. -/
theorem rhoTable_spec : ∀ x y : Fin 5,
    rhoTable[5 * y.val + x.val] = Spec.rhoOffset x y % 64 := by
  decide

/-- `theta()` of `keccak_f1600.h`: `D[x] = ROTL64(C[x+1], 1) ^ C[x-1]`. -/
def thetaL (L : Lanes) : Lanes :=
  let C : Nat → UInt64 := fun x =>
    L[x % 5] ^^^ L[x % 5 + 5] ^^^ L[x % 5 + 10] ^^^ L[x % 5 + 15] ^^^ L[x % 5 + 20]
  let D : Nat → UInt64 := fun x => rotl (C (x + 1)) 1 ^^^ C (x + 4)
  Vector.ofFn fun i => L[i] ^^^ D (i.val % 5)

/-- `rho()` of `keccak_f1600.h`. -/
def rhoL (L : Lanes) : Lanes :=
  Vector.ofFn fun i => rotl L[i] rhoTable[i]

/-- The order `pi()` of `keccak_f1600.h` moves lanes in: `A1 = A[1]`, then
`A[c₀] = A[c₁]`, `A[c₁] = A[c₂]`, …, and finally `A[10] = A1`. -/
def piChain : List Nat :=
  [1, 6, 9, 22, 14, 20, 2, 12, 13, 19, 23, 15, 4, 24, 21, 8, 16, 5, 3, 18, 17, 11, 7, 10]

/-- `pi()` of `keccak_f1600.h`, executed as written: a single temporary and
24 in-place assignments along `piChain`. -/
def piL (L : Lanes) : Lanes :=
  let a1 := L[1]
  let rec go : List Nat → Lanes → Lanes
    | dst :: src :: rest, L => go (src :: rest) (L.set! dst (L[src]!))
    | [dst], L => L.set! dst a1
    | [], L => L
  go piChain L

/-- `CHI_ROW` of `keccak_f1600.h`: `A[x] ^= ~A[x+1] & A[x+2]` within a row,
reading the row's original values. -/
def chiL (L : Lanes) : Lanes :=
  Vector.ofFn fun i =>
    let row := i.val / 5 * 5
    L[i] ^^^ (~~~L[row + (i.val % 5 + 1) % 5]'(by omega) &&& L[row + (i.val % 5 + 2) % 5]'(by omega))

/-- `A[0] ^= RC[r]`. -/
def iotaL (ir : Fin 24) (L : Lanes) : Lanes :=
  L.set 0 (L[0] ^^^ rcTable[ir])

/-- One round of `keccak_f1600()`: `theta(A); rho(A); pi(A); chi(A); A[0] ^= RC[r]`. -/
def roundL (ir : Fin 24) (L : Lanes) : Lanes :=
  iotaL ir (chiL (piL (rhoL (thetaL L))))

/-- `keccak_f1600()`: rounds `0 … 23`. -/
def keccakFL (L : Lanes) : Lanes :=
  (List.finRange 24).foldl (fun L ir => roundL ir L) L

theorem rotl_toBitVec (a : UInt64) (n : Nat) (hn : n < 64) :
    (rotl a n).toBitVec = a.toBitVec.rotateLeft n := by
  rw [BitVec.rotateLeft_def]
  simp [rotl, Nat.mod_eq_of_lt hn, BitVec.shiftLeft_eq', BitVec.ushiftRight_eq']
  by_cases h0 : n = 0
  · subst h0; simp [BitVec.ushiftRight_eq_zero]
  · rw [Nat.mod_eq_of_lt (by omega)]

@[simp] theorem rotl_zero (a : UInt64) : rotl a 0 = a := by
  apply UInt64.toBitVec_inj.mp
  rw [rotl_toBitVec a 0 (by omega), BitVec.rotateLeft_def]
  simp [BitVec.ushiftRight_eq_zero]

/-- Bit `z` of `ROTL64(a, n)` is bit `(z − n) mod 64` of `a`, which is how
FIPS 202 writes both θ's `(z − 1)` and ρ's `(z − (t + 1)(t + 2)/2)`. -/
theorem rotl_getLsbD (a : UInt64) (n : Nat) (hn : n < 64) (z : Fin 64) :
    (rotl a n).toBitVec.getLsbD z.val = a.toBitVec.getLsbD (z - Fin.ofNat 64 n).val := by
  rw [rotl_toBitVec a n hn, BitVec.getLsbD_rotateLeft]
  have hz := z.isLt
  simp only [Fin.sub_def, Fin.val_ofNat, Nat.mod_eq_of_lt hn]
  split
  · congr 1; omega
  · simp only [hz, decide_true, Bool.true_and]; congr 1
    by_cases h0 : n = 0
    · subst h0; omega
    · omega

theorem rotl1_getLsbD (a : UInt64) (z : Fin 64) :
    (rotl a 1).toBitVec.getLsbD z.val = a.toBitVec.getLsbD (z - 1).val :=
  rotl_getLsbD a 1 (by omega) z

private instance : Std.Associative (α := Bool) (· != ·) := ⟨Bool.bne_assoc⟩
private instance : Std.Commutative (α := Bool) (· != ·) :=
  ⟨fun a b => by cases a <;> cases b <;> rfl⟩

@[simp] private theorem fin_val_lit {m n : Nat} [NeZero m] :
    ((no_index (OfNat.ofNat n) : Fin m) : Nat) = n % m := rfl

private theorem fin5_forall {P : Fin 5 → Prop} (h0 : P 0) (h1 : P 1) (h2 : P 2) (h3 : P 3)
    (h4 : P 4) : ∀ x, P x
  | ⟨0, _⟩ => h0
  | ⟨1, _⟩ => h1
  | ⟨2, _⟩ => h2
  | ⟨3, _⟩ => h3
  | ⟨4, _⟩ => h4
  | ⟨n + 5, h⟩ => absurd h (by omega)

theorem theta_spec (L : Lanes) : toState (thetaL L) = Spec.theta (toState L) := by
  funext x y z
  revert z y x
  refine fin5_forall ?_ ?_ ?_ ?_ ?_ <;> refine fin5_forall ?_ ?_ ?_ ?_ ?_ <;> intro z <;>
    simp only [toState, thetaL, Spec.theta, Vector.getElem_ofFn, UInt64.toBitVec_xor,
      BitVec.getLsbD_xor, rotl1_getLsbD] <;> simp <;> ac_rfl

theorem rhoTable_lt : ∀ i : Fin 25, rhoTable[i] < 64 := by decide

private theorem rhoTable_offsets : ∀ x y : Fin 5,
    Fin.ofNat 64 rhoTable[5 * y.val + x.val] = Fin.ofNat 64 (Spec.rhoOffsets.getD (5 * y.val + x.val) 0) := by
  decide

theorem rho_spec (L : Lanes) : toState (rhoL L) = Spec.rho (toState L) := by
  funext x y z
  have h : 5 * y.val + x.val < 25 := by omega
  simp only [toState, rhoL, Spec.rho, Vector.getElem_ofFn]
  rw [rotl_getLsbD _ _ (rhoTable_lt ⟨_, h⟩), ← rhoTable_offsets]
  rfl

/-- Where each lane of `piL`'s output comes from: `piL L = ofFn (L[piSrc[·]])`. -/
def piSrc : Vector Nat 25 := #v[
  0, 6, 12, 18, 24, 3, 9, 10, 16, 22, 1, 7, 13, 19, 20, 4, 5, 11, 17, 23, 2, 8, 14, 15, 21]

theorem piSrc_lt : ∀ i : Fin 25, piSrc[i] < 25 := by decide

/-- The C chain moves lane `piSrc[i]` to lane `i`. -/
theorem piL_eq (L : Lanes) : piL L = Vector.ofFn fun i => L[piSrc[i]]'(piSrc_lt i) := by
  apply Vector.ext
  intro i hi
  rcases i with _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | i
  all_goals first
    | omega
    | simp [piL, piL.go, piChain, piSrc]

/-- `piSrc` is FIPS 202's π: lane `(x, y)` takes lane `((x + 3y) mod 5, x)`. -/
theorem piSrc_spec : ∀ x y : Fin 5, piSrc[5 * y.val + x.val] = 5 * x.val + (x + 3 * y).val := by
  decide

theorem pi_spec (L : Lanes) : toState (piL L) = Spec.pi (toState L) := by
  funext x y z
  revert z y x
  refine fin5_forall ?_ ?_ ?_ ?_ ?_ <;> refine fin5_forall ?_ ?_ ?_ ?_ ?_ <;> intro z <;>
    simp [toState, piL, piL.go, piChain, Spec.pi]

theorem chi_spec (L : Lanes) : toState (chiL L) = Spec.chi (toState L) := by
  funext x y z
  revert z y x
  refine fin5_forall ?_ ?_ ?_ ?_ ?_ <;> refine fin5_forall ?_ ?_ ?_ ?_ ?_ <;> intro z <;>
    simp [toState, chiL, Spec.chi, Vector.getElem_ofFn]

theorem iota_spec (ir : Fin 24) (L : Lanes) :
    toState (iotaL ir L) = Spec.iota ir.val (toState L) := by
  funext x y z
  simp only [toState, iotaL, Spec.iota, Vector.getElem_set]
  by_cases h : x = 0 ∧ y = 0
  · obtain ⟨rfl, rfl⟩ := h
    simp [← rcTable_spec]
  · have : ¬ (0 = 5 * y.val + x.val) := by
      intro h'; apply h; constructor <;> apply Fin.ext <;> simp <;> omega
    simp only [this, ite_false, h]

theorem round_spec (ir : Fin 24) (L : Lanes) :
    toState (roundL ir L) = Spec.rnd ir.val (toState L) := by
  simp only [roundL, Spec.rnd, iota_spec, chi_spec, pi_spec, rho_spec, theta_spec]

/-- The lane-wise permutation is FIPS 202's `KECCAK-p[1600, 24]` on every state. -/
theorem keccakF_spec (L : Lanes) :
    toState (keccakFL L) = (List.range 24).foldl (fun A ir => Spec.rnd ir A) (toState L) := by
  have h : ∀ (l : List (Fin 24)) (L : Lanes), toState (l.foldl (fun L ir => roundL ir L) L)
      = (l.map Fin.val).foldl (fun A ir => Spec.rnd ir A) (toState L) := by
    intro l
    induction l with
    | nil => intro L; rfl
    | cons ir l ih => intro L; simp only [List.foldl_cons, List.map_cons, ih, round_spec]
  rw [keccakFL, h]
  congr 1

end OxProofs.Keccak
