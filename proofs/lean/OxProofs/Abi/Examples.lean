import OxProofs.Abi.Spec

/-!
# The Solidity documentation's worked examples

The encodings printed in the ABI spec's "Examples" and "Use of Dynamic Types"
sections (without the 4-byte selectors), checked against the Lean `encode` by
kernel evaluation. This is an independent check that `enc` transcribes the spec.
-/

namespace OxProofs.Abi.Examples

private def hexVal (c : Char) : Nat :=
  if c.toNat ≤ 57 then c.toNat - 48 else c.toNat - 87

/-- Parses lowercase hex digits (no `0x`). -/
def ofHex (s : String) : Bytes :=
  let rec go : List Char → Bytes
    | a :: b :: rest => UInt8.ofNat (hexVal a * 16 + hexVal b) :: go rest
    | _ => []
  go s.toList

def ascii (s : String) : Bytes := s.toList.map fun c => UInt8.ofNat c.toNat

/-- `baz(69, true)`. -/
theorem baz :
    encode [.uint 32, .bool] [.nat 69, .bool true] =
      ofHex ("0000000000000000000000000000000000000000000000000000000000000045" ++
        "0000000000000000000000000000000000000000000000000000000000000001") := by
  decide +kernel

/-- `bar(["abc", "def"])`. -/
theorem bar :
    encode [.array (.fixedBytes 3) 2] [.list [.bytes (ascii "abc"), .bytes (ascii "def")]] =
      ofHex ("6162630000000000000000000000000000000000000000000000000000000000" ++
        "6465660000000000000000000000000000000000000000000000000000000000") := by
  decide +kernel

/-- `sam("dave", true, [1, 2, 3])`. -/
theorem sam :
    encode [.bytes, .bool, .dynArray (.uint 256)]
        [.bytes (ascii "dave"), .bool true, .list [.nat 1, .nat 2, .nat 3]] =
      ofHex ("0000000000000000000000000000000000000000000000000000000000000060" ++
        "0000000000000000000000000000000000000000000000000000000000000001" ++
        "00000000000000000000000000000000000000000000000000000000000000a0" ++
        "0000000000000000000000000000000000000000000000000000000000000004" ++
        "6461766500000000000000000000000000000000000000000000000000000000" ++
        "0000000000000000000000000000000000000000000000000000000000000003" ++
        "0000000000000000000000000000000000000000000000000000000000000001" ++
        "0000000000000000000000000000000000000000000000000000000000000002" ++
        "0000000000000000000000000000000000000000000000000000000000000003") := by
  decide +kernel

end OxProofs.Abi.Examples
