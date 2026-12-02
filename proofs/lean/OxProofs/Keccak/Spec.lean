/-!
# Keccak-f[1600] and Keccak-256, transcribed from FIPS 202

An executable, bit-level transcription of NIST FIPS 202 (August 2015) for the
one width Ethereum uses, `b = 1600` (`w = 64`, `ℓ = 6`):

* §3.1.2 the state array `A[x, y, z]` and its string conversion,
* §3.2.1–§3.2.5 the step mappings θ, ρ, π, χ, ι (Algorithms 1–6), with the ρ
  offsets computed by Algorithm 2's `(x, y)` walk and the ι round constants by
  Algorithm 5's `rc` LFSR -- no precomputed tables,
* §3.3 `Rnd` and Algorithm 7 `KECCAK-p[1600, 24]`,
* §4 Algorithm 8 `SPONGE` with Algorithm 9 `pad10*1`,
* §5.2 `KECCAK[c]`, and Appendix B.1's byte/bit-string conversion.

`keccak256` is `KECCAK[512](M, 256)`: the original Keccak submission that
Ethereum adopted, with no domain-separation suffix. `sha3_256` (§6.1,
`KECCAK[512](M || 01, 256)`) is here only so tests can tell the two apart.

Nothing here is tuned for speed except two things, both proved harmless:
`keccakF` converts the state back to a string after every round so that 24
nested closures are not re-evaluated per bit (`keccakF_eq`, via `tab_eq`), and
ρ reads its offsets from `rhoOffsets`, Algorithm 2's walk evaluated once
(`rhoOffsets_eq`, `rho_eq`).
-/

namespace OxProofs.Keccak.Spec

/-- FIPS 202 §3.1.1–§3.1.2: a state array, `A[x, y, z]` for `0 ≤ x, y < 5` and
`0 ≤ z < w = 64`. Coordinate arithmetic in the step mappings is mod 5 and
mod 64, which `Fin` arithmetic provides. -/
abbrev State := Fin 5 → Fin 5 → Fin 64 → Bool

/-- §3.1.2 "Converting strings to state arrays": `A[x, y, z] = S[w(5y + x) + z]`. -/
def ofBits (S : Array Bool) : State :=
  fun x y z => S.getD (64 * (5 * y.val + x.val) + z.val) false

/-- §3.1.3 "Converting state arrays to strings", the inverse of `ofBits`. -/
def toBits (A : State) : Array Bool :=
  Array.ofFn (n := 1600) fun i =>
    A ⟨i.val / 64 % 5, by omega⟩ ⟨i.val / 320, by omega⟩ ⟨i.val % 64, by omega⟩

/-- Materializes a state. Semantically the identity (`tab_eq`). -/
def tab (A : State) : State := ofBits (toBits A)

theorem tab_eq (A : State) : tab A = A := by
  funext x y z
  have hx := x.isLt
  have hy := y.isLt
  have hz := z.isLt
  have h : 64 * (5 * y.val + x.val) + z.val < 1600 := by omega
  simp only [tab, ofBits, toBits, Array.getD_eq_getD_getElem?, Array.getElem?_ofFn, h,
    ↓reduceDIte, Option.getD_some]
  congr 1 <;> apply Fin.ext <;> simp only <;> omega

/-- §3.2.1 Algorithm 1, θ:
`C[x, z] = A[x, 0, z] ⊕ … ⊕ A[x, 4, z]`,
`D[x, z] = C[(x − 1) mod 5, z] ⊕ C[(x + 1) mod 5, (z − 1) mod w]`,
`A′[x, y, z] = A[x, y, z] ⊕ D[x, z]`. -/
def theta (A : State) : State :=
  let C : Fin 5 → Fin 64 → Bool := fun x z => A x 0 z ^^ A x 1 z ^^ A x 2 z ^^ A x 3 z ^^ A x 4 z
  let D : Fin 5 → Fin 64 → Bool := fun x z => C (x - 1) z ^^ C (x + 1) (z - 1)
  fun x y z => A x y z ^^ D x z

/-- §3.2.2 Algorithm 2, steps 2–3: the lane coordinates visited at `t`,
starting from `(x, y) = (1, 0)` and stepping `(x, y) ← (y, (2x + 3y) mod 5)`. -/
def rhoWalk : Nat → Fin 5 × Fin 5
  | 0 => (1, 0)
  | t + 1 => let (x, y) := rhoWalk t; (y, 2 * x + 3 * y)

/-- §3.2.2 Algorithm 2: lane `(x, y)` visited at step `t` is rotated by
`(t + 1)(t + 2)/2`; lane `(0, 0)` is not rotated (step 1). -/
def rhoOffset (x y : Fin 5) : Nat :=
  match (List.range 24).find? (fun t => rhoWalk t == (x, y)) with
  | some t => (t + 1) * (t + 2) / 2
  | none => 0

/-- `rhoOffset` evaluated once for all 25 lanes (index `5y + x`), so executing
ρ does not rerun the walk per bit. `rhoOffsets_eq` shows it is `rhoOffset`. -/
def rhoOffsets : Array Nat :=
  Array.ofFn (n := 25) fun i => rhoOffset ⟨i.val % 5, by omega⟩ ⟨i.val / 5, by omega⟩

theorem rhoOffsets_eq : ∀ x y : Fin 5, rhoOffsets.getD (5 * y.val + x.val) 0 = rhoOffset x y := by
  decide

/-- §3.2.2 Algorithm 2, ρ: `A′[x, y, z] = A[x, y, (z − (t + 1)(t + 2)/2) mod w]`. -/
def rho (A : State) : State :=
  fun x y z => A x y (z - Fin.ofNat 64 (rhoOffsets.getD (5 * y.val + x.val) 0))

/-- ρ stated with `rhoOffset` directly. -/
theorem rho_eq (A : State) (x y : Fin 5) (z : Fin 64) :
    rho A x y z = A x y (z - Fin.ofNat 64 (rhoOffset x y)) := by
  simp only [rho, rhoOffsets_eq]

/-- §3.2.3 Algorithm 3, π: `A′[x, y, z] = A[(x + 3y) mod 5, x, z]`. -/
def pi (A : State) : State :=
  fun x y z => A (x + 3 * y) x z

/-- §3.2.4 Algorithm 4, χ:
`A′[x, y, z] = A[x, y, z] ⊕ ((A[(x + 1) mod 5, y, z] ⊕ 1) · A[(x + 2) mod 5, y, z])`. -/
def chi (A : State) : State :=
  fun x y z => A x y z ^^ (!A (x + 1) y z && A (x + 2) y z)

/-- §3.2.5 Algorithm 5, steps 3a–3f: one LFSR step on `R = R[0] … R[7]`:
`R = 0 ‖ R`, then `R[0], R[4], R[5], R[6] ⊕= R[8]`, then `R = Trunc₈(R)`. -/
def rcStep (R : List Bool) : List Bool :=
  let R := false :: R
  let r8 := R.getD 8 false
  (R.take 8).mapIdx fun i b => if i = 0 ∨ i = 4 ∨ i = 5 ∨ i = 6 then b ^^ r8 else b

/-- §3.2.5 Algorithm 5, `rc(t)`: `1` if `t mod 255 = 0`; otherwise `R[0]` after
`t mod 255` LFSR steps from `R = 10000000`. -/
def rc (t : Nat) : Bool :=
  if t % 255 = 0 then true
  else (Nat.repeat rcStep (t % 255) [true, false, false, false, false, false, false, false]).getD 0 false

/-- §3.2.5 Algorithm 6, steps 2–3: bit `z` of the round constant for round
`ir`; `RC[2^j − 1] = rc(j + 7·ir)` for `0 ≤ j ≤ ℓ = 6`, all other bits 0. -/
def RC (ir : Nat) (z : Fin 64) : Bool :=
  (List.range 7).any fun j => z.val == 2 ^ j - 1 && rc (j + 7 * ir)

/-- §3.2.5 Algorithm 6, ι: `A′[0, 0, z] = A[0, 0, z] ⊕ RC[z]`, other lanes unchanged. -/
def iota (ir : Nat) (A : State) : State :=
  fun x y z => if x = 0 ∧ y = 0 then A x y z ^^ RC ir z else A x y z

/-- §3.3: `Rnd(A, ir) = ι(χ(π(ρ(θ(A)))), ir)`. -/
def rnd (ir : Nat) (A : State) : State :=
  iota ir (chi (pi (rho (theta A))))

/-- §3.3 Algorithm 7, `KECCAK-p[1600, 24]` on a string `S` (steps 1 and 3
convert to and from the state array): rounds `ir = 12 + 2ℓ − nᵣ … 12 + 2ℓ − 1`,
which is `0 … 23` for `nᵣ = 24`. The state is converted back to a string after
every round only so that it is materialized once per round when executed;
`keccakF_eq` shows this is literally `Rnd(…Rnd(A, 0)…, 23)`. -/
def keccakF (S : Array Bool) : Array Bool :=
  (List.range 24).foldl (fun S ir => toBits (rnd ir (ofBits S))) S

private theorem foldl_tab (l : List Nat) (S : Array Bool) :
    ofBits (l.foldl (fun S ir => toBits (rnd ir (ofBits S))) S)
      = l.foldl (fun A ir => rnd ir A) (ofBits S) := by
  induction l generalizing S with
  | nil => rfl
  | cons ir l ih =>
    have h := tab_eq (rnd ir (ofBits S))
    simp only [tab] at h
    simp only [List.foldl_cons, ih, h]

theorem keccakF_eq (S : Array Bool) :
    ofBits (keccakF S) = (List.range 24).foldl (fun A ir => rnd ir A) (ofBits S) :=
  foldl_tab _ _

/-- §5.1 Algorithm 9, `pad10*1(x, m)`: `P = 1 ‖ 0^j ‖ 1` with `j = (−m − 2) mod x`. -/
def pad101 (x m : Nat) : List Bool :=
  true :: List.replicate ((x - (m + 2) % x) % x) false ++ [true]

/-- Splits a string into consecutive `n`-bit pieces (§4 Algorithm 8 step 3). -/
def chunks {α : Type} (n : Nat) (l : List α) : List (List α) :=
  if h : n = 0 ∨ l = [] then [] else
    have : l.length - n < l.length := by
      cases l with
      | nil => simp at h
      | cons _ _ => simp; omega
    l.take n :: chunks n (l.drop n)
termination_by l.length
decreasing_by simpa using this

/-- §4 Algorithm 8, `SPONGE[f, pad, r](N, d)` for `b = 1600`, with
`f = KECCAK-p[1600, 24]` (on strings, via §3.1.2–§3.1.3) and `pad = pad10*1`.
`fuel` bounds the squeezing loop of steps 7–10; any `fuel > d / r` suffices. -/
def sponge (r : Nat) (N : List Bool) (d : Nat) : List Bool :=
  let f := keccakF
  let P := N ++ pad101 r N.length
  let S := (chunks r P).foldl
    (fun S Pi => f ((S.zip (Pi ++ List.replicate (1600 - r) false).toArray).map fun (a, b) => a ^^ b))
    (Array.replicate 1600 false)
  let rec squeeze : Nat → List Bool → Array Bool → List Bool
    | 0, Z, _ => Z.take d
    | fuel + 1, Z, S =>
      let Z := Z ++ (S.toList.take r)
      if d ≤ Z.length then Z.take d else squeeze fuel Z (f S)
  squeeze (d / r + 1) [] S

/-- Appendix B.1 `h2b`: each byte contributes its bits least significant first. -/
def bytesToBits (bs : List UInt8) : List Bool :=
  bs.flatMap fun b => (List.range 8).map fun i => b.toNat.testBit i

/-- Appendix B.1 `b2h`, the inverse of `bytesToBits` on whole bytes. -/
def bitsToBytes (bits : List Bool) : List UInt8 :=
  (chunks 8 bits).map fun byte =>
    (byte.zipIdx.foldl (fun (acc : Nat) (p : Bool × Nat) => if p.1 then acc + 2 ^ p.2 else acc)
      0).toUInt8

/-- §5.2 `KECCAK[c](N, d) = SPONGE[KECCAK-p[1600, 24], pad10*1, 1600 − c](N, d)`. -/
def keccakC (c : Nat) (N : List Bool) (d : Nat) : List Bool :=
  sponge (1600 - c) N d

/-- Keccak-256 as Ethereum uses it: `KECCAK[512](M, 256)` on the bits of the
message bytes, with no SHA-3 domain suffix. -/
def keccak256 (msg : List UInt8) : List UInt8 :=
  bitsToBytes (keccakC 512 (bytesToBits msg) 256)

/-- §6.1 `SHA3-256(M) = KECCAK[512](M ‖ 01, 256)`. Not used by Ethereum; kept
so tests can assert Ox does not compute it. -/
def sha3_256 (msg : List UInt8) : List UInt8 :=
  bitsToBytes (keccakC 512 (bytesToBits msg ++ [false, true]) 256)

end OxProofs.Keccak.Spec
