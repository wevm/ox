import Std.Tactic.BVDecide
import OxProofs.Keccak.Lanes

/-!
# `@noble/hashes` Keccak-f[1600], the permutation behind Ox's default engine

`Hash.keccak256` defaults to `keccak_256` from `@noble/hashes/sha3.js`
(`src/core/internal/hash.ts`), version 2.2.0. Its structure differs from the
lane model in `Lanes.lean` (which follows Ox's WASM engine) in four places,
each modelled from the source here and proved against the lane model or the
FIPS 202 spec:

1. It derives its tables at load time instead of hard-coding them: one loop
   walks `(x, y) ← (y, (2x + 3y) mod 5)` for `SHA3_PI`, computes
   `((t + 1)(t + 2)/2) mod 64` for `SHA3_ROTL`, and runs a compressed rc LFSR
   (`R = ((R << 1) ^ ((R >> 7) * 0x71)) % 256`, testing bit 1) for the ι
   constants. `nobleTables` is that loop; `nobleIota_eq_rcTable` proves its ι
   constants are the FIPS 202 round constants.
2. It fuses ρ and π into one in-place chain driven by `SHA3_PI`/`SHA3_ROTL`.
   `rhoPiN_eq` proves the chain equals `piL (rhoL L)` on every lane array.
3. It keeps each lane as two `uint32` words (low word first) and rotates with
   `rotlSH/rotlSL/rotlBH/rotlBL`. `rotl_split` proves by `bv_decide` that the
   word-pair rotation is the 64-bit rotation for every amount `1 … 63` except
   32, and `rotl_amounts` that noble never asks for 0 or 32.
4. χ and ι act word-wise; `chi_split` and `xor_split` prove (`bv_decide`) that
   word-wise `^`, `~`, `&` on the two halves is the lane operation.

What is not proved: that noble's word-level loops, assembled over the 50-word
array, are the composition of the per-lane facts above (the lane-indexing of
the θ loop is checked by `nobleTheta_indices`). The model-generated vectors run
against the real noble code cover that assembly.
-/

namespace OxProofs.Keccak.Noble

/-- The table loop at the top of `sha3.js`:
```
for (let round = 0, R = 1n, x = 1, y = 0; round < 24; round++) {
  [x, y] = [y, (2 * x + 3 * y) % 5];
  SHA3_PI.push(2 * (5 * y + x));
  SHA3_ROTL.push((((round + 1) * (round + 2)) / 2) % 64);
  let t = 0n;
  for (let j = 0; j < 7; j++) {
    R = ((R << 1n) ^ ((R >> 7n) * 0x71n)) % 256n;
    if (R & 2n) t ^= 1n << ((1n << BigInt(j)) - 1n);
  }
  _SHA3_IOTA.push(t);
}
```
Returns `(SHA3_PI, SHA3_ROTL, _SHA3_IOTA)`. -/
def nobleTables : List Nat × List Nat × List Nat :=
  let step := fun (acc : (Nat × Nat × Nat) × List Nat × List Nat × List Nat) (round : Nat) =>
    let ((x, y, R), pis, rotls, iotas) := acc
    let (x, y) := (y, (2 * x + 3 * y) % 5)
    let (R, t) := (List.range 7).foldl (fun (R, t) j =>
      let R := ((R <<< 1) ^^^ ((R >>> 7) * 0x71)) % 256
      (R, if R &&& 2 != 0 then t ^^^ (1 <<< ((1 <<< j) - 1)) else t)) (R, 0)
    ((x, y, R), pis ++ [2 * (5 * y + x)], rotls ++ [(round + 1) * (round + 2) / 2 % 64], iotas ++ [t])
  let (_, pis, rotls, iotas) := (List.range 24).foldl step ((1, 0, 1), [], [], [])
  (pis, rotls, iotas)

/-- noble's derived ι constants are the hard-coded table, hence (by
`rcTable_spec`) FIPS 202 Algorithm 6's round constants. -/
theorem nobleIota_eq_rcTable : nobleTables.2.2 = rcTable.toList.map UInt64.toNat := by
  decide

/-- noble's tables as numbers, for reading. -/
theorem nobleTables_eq : nobleTables =
    ([20, 14, 22, 34, 36, 6, 10, 32, 16, 42, 48, 8, 30, 46, 38, 26, 24, 4, 40, 28, 44, 18, 12, 2],
     [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44],
     rcTable.toList.map UInt64.toNat) := by
  decide

/-- The rotation amounts noble uses (ρ's, and θ's 1) avoid the two amounts its
split rotation cannot express, 0 and 32. -/
theorem rotl_amounts : ∀ s ∈ 1 :: nobleTables.2.1, 0 < s ∧ s < 64 ∧ s ≠ 32 := by
  decide

/-- The fused ρ-π chain of `keccakP`, at lane granularity:
```
let curH = s[2], curL = s[3];             // lane 1
for (let t = 0; t < 24; t++) {
  const shift = SHA3_ROTL[t];
  const Th = rotlH(curH, curL, shift), Tl = rotlL(curH, curL, shift);
  const PI = SHA3_PI[t];
  curH = s[PI]; curL = s[PI + 1];
  s[PI] = Th; s[PI + 1] = Tl;
}
```
`SHA3_PI` holds word indices, so lane `PI / 2`. -/
def rhoPiN (L : Lanes) : Lanes :=
  chain (nobleTables.1.zip nobleTables.2.1) L[1] L
where
  chain : List (Nat × Nat) → UInt64 → Lanes → Lanes
    | [], _, L => L
    | (pi, shift) :: rest, cur, L => chain rest (L[pi / 2]!) (L.set! (pi / 2) (rotl cur shift))

/-- noble's fused ρ-π chain is ρ followed by π, on every lane array. -/
theorem rhoPiN_eq (L : Lanes) : rhoPiN L = piL (rhoL L) := by
  rw [rhoPiN, nobleTables_eq, piL_eq]
  apply Vector.ext
  intro i hi
  rcases i with _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | _ | i
  all_goals first
    | omega
    | simp [rhoPiN.chain, piSrc, rhoL, rhoTable]

/-- A lane held as noble's two words, low word first (`state32[2i]`,
`state32[2i + 1]` of the little-endian `u32` view). -/
def join (lo hi : UInt32) : UInt64 := (hi.toUInt64 <<< 32) ||| lo.toUInt64

/-- `_u64.js`: `rotlSH`, `rotlBH` and `sha3.js`'s `rotlH`, the rotated low
word. JS shift counts are taken mod 32, as `UInt32` shifts are. -/
def rotlH (h l s : UInt32) : UInt32 :=
  if s > 32 then (l <<< (s - 32)) ||| (h >>> (64 - s)) else (h <<< s) ||| (l >>> (32 - s))

/-- `_u64.js`: `rotlSL`, `rotlBL` and `sha3.js`'s `rotlL`, the rotated high word. -/
def rotlL (h l s : UInt32) : UInt32 :=
  if s > 32 then (h <<< (s - 32)) ||| (l >>> (64 - s)) else (l <<< s) ||| (h >>> (32 - s))

/-- noble's split rotation is `ROTL64` for every amount it can be asked for. -/
theorem rotl_split (lo hi s : UInt32) (h0 : 0 < s) (h1 : s < 64) (h2 : s ≠ 32) :
    join (rotlH lo hi s) (rotlL lo hi s) = rotl (join lo hi) s.toNat := by
  have hs : s.toNat < 64 := by simpa [UInt32.lt_iff_toNat_lt] using h1
  have e1 : s.toNat.toUInt64 = s.toUInt64 := by
    apply UInt64.toNat_inj.mp; simp
  have e2 : (64 - s.toNat).toUInt64 = 64 - s.toUInt64 := by
    apply UInt64.toNat_inj.mp; simp [UInt64.toNat_sub]; omega
  simp only [join, rotlH, rotlL, rotl, e1, e2]
  bv_decide

/-- χ and ι on the two words of a lane are χ and ι on the lane. -/
theorem chi_split (a0 a1 b0 b1 c0 c1 : UInt32) :
    join (a0 ^^^ (~~~b0 &&& c0)) (a1 ^^^ (~~~b1 &&& c1))
      = join a0 a1 ^^^ (~~~(join b0 b1) &&& join c0 c1) := by
  simp only [join]
  bv_decide

theorem xor_split (a0 a1 b0 b1 : UInt32) :
    join (a0 ^^^ b0) (a1 ^^^ b1) = join a0 a1 ^^^ join b0 b1 := by
  simp only [join]
  bv_decide

end OxProofs.Keccak.Noble
