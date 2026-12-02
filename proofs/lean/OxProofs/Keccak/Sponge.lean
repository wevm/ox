import OxProofs.Keccak.Lanes

/-!
# Byte-level Keccak-256 sponge, as Ox's engines write it

`wasm/src/hashes.c` and `@noble/hashes/sha3.js` both absorb 136-byte blocks by
XORing them into the state as little-endian lanes (`load64_le`, or noble's
`u32` view of the state bytes), pad the final block with `0x01` at the first
free byte and `0x80` into the last rate byte (`0x81` when they coincide), and
read the digest as the first 32 state bytes, little-endian.

This model is not proved equal to `Spec.keccak256`; the vector generator runs
both on every vector and refuses to write a file if they differ.
-/

namespace OxProofs.Keccak

/-- `load64_le(block + 8i)`. -/
def load64 (block : List UInt8) (i : Nat) : UInt64 :=
  (List.range 8).foldl (fun acc k => acc ||| ((block.getD (8 * i + k) 0).toUInt64 <<< (8 * k).toUInt64)) 0

/-- `keccak256_absorb`: XOR the 17 rate lanes. -/
def absorb (L : Lanes) (block : List UInt8) : Lanes :=
  Vector.ofFn fun i => if i.val < 17 then L[i] ^^^ load64 block i.val else L[i]

/-- `keccak256_finalize`'s last block: the buffered bytes, zero-filled to 136,
then `block[buffered] = 0x01; block[135] |= 0x80`. -/
def finalBlock (rest : List UInt8) : List UInt8 :=
  let block := (rest ++ List.replicate (136 - rest.length) 0).set rest.length 0x01
  block.set 135 (block.getD 135 0 ||| 0x80)

/-- Keccak-256 as `ox_keccak256` and noble's `keccak_256` compute it. -/
def keccak256L (msg : List UInt8) : List UInt8 :=
  let full := msg.length / 136
  let blocks := (List.range full).map fun b => (msg.drop (136 * b)).take 136
  let last := finalBlock (msg.drop (136 * full))
  let L := (blocks ++ [last]).foldl (fun L b => keccakFL (absorb L b)) (Vector.replicate 25 0)
  (List.range 32).map fun j => (L[j / 8]! >>> (8 * (j % 8)).toUInt64).toUInt8

end OxProofs.Keccak
