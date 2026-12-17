import OxProofs.Json
import OxProofs.Keccak.Spec
import OxProofs.Keccak.Sponge

/-!
# Keccak-256 conformance vectors

Digests computed by the FIPS 202 transcription (`Spec.keccak256`), for message
lengths around the 136-byte rate: one short of a block, exactly a block, one
over, the same around two and three blocks, and the 55/56 and 64-byte sizes
other hashes' padding is sensitive to. Each vector also carries
`Spec.sha3_256` of the same message, which Ox must not return.

`src/core/_test/Hash.lean.vectors.test.ts` checks every engine path against
them.
-/

namespace OxProofs.Keccak

private def lengths : List Nat :=
  [0, 1, 2, 3, 31, 32, 33, 55, 56, 57, 63, 64, 65, 127, 128, 129, 134, 135, 136, 137, 138,
    200, 270, 271, 272, 273, 407, 408, 409, 543, 544, 545, 1000, 1087, 1088, 1089]

/-- Message bytes `i mod 251`, the pattern the BLAKE3 vectors use. -/
private def pattern (n : Nat) : List UInt8 := (List.range n).map fun i => (i % 251).toUInt8

private def messages : List (String × List UInt8) :=
  lengths.map (fun n => (s!"pattern-{n}", pattern n)) ++
  [("abc", [0x61, 0x62, 0x63]),
   ("ff-135", List.replicate 135 0xff),
   ("ff-136", List.replicate 136 0xff),
   ("00-135", List.replicate 135 0x00),
   ("00-136", List.replicate 136 0x00),
   ("01-1", [0x01]),
   ("80-1", [0x80]),
   ("81-135", List.replicate 135 0x81)]

/-- The vectors. A message on which the byte-level sponge model disagrees with
the FIPS 202 transcription becomes an `error` entry, which fails the suite. -/
def vectors : List Json :=
  messages.map fun (name, msg) =>
    let digest := Spec.keccak256 msg
    if keccak256L msg != digest then
      .obj [("error", .str s!"lane model disagrees with spec"), ("name", .str name)]
    else .obj [
      ("digest", .str (hexOf digest)),
      ("message", .str (hexOf msg)),
      ("name", .str name),
      ("sha3", .str (hexOf (Spec.sha3_256 msg)))]

end OxProofs.Keccak
