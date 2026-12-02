import OxProofs.Erc6492
import OxProofs.Abi.Vectors

/-!
# ERC-6492 conformance vectors

For each input: Ox's `validate` (the spec's detection), what Ox's `unwrap`
returns (`unwrapOx`, which is also the ERC's reference decoding of the body), and
what Ox's shipped validator contract decodes from the whole signature
(`unwrapValidator`). Wrapped cases also carry the parts and the
model's `wrap`. Checked by `src/erc6492/_test/SignatureErc6492.lean.vectors.test.ts`.
-/

namespace OxProofs.Erc6492.Vectors

open OxProofs OxProofs.Abi

def partsJson : Option (List Val) → Json
  | some [.nat to, .bytes data, .bytes sig] =>
    .obj [("data", .str (hexOf data)), ("signature", .str (hexOf sig)), ("to", .str (hexOf (be 20 to)))]
  | _ => .null

def inputCase (name : String) (w : Bytes) : Json :=
  .obj [("input", .str (hexOf w)), ("name", .str name), ("unwrap", partsJson (unwrapOx w)),
    ("unwrapValidator", partsJson (unwrapValidator w)), ("validate", .bool (validate w))]

def wrapCase (name : String) (to : Nat) (data sig : Bytes) : Json :=
  let w := wrap to data sig
  .obj [("input", .str (hexOf w)), ("name", .str name),
    ("parts", partsJson (some [.nat to, .bytes data, .bytes sig])), ("unwrap", partsJson (unwrapOx w)),
    ("unwrapValidator", partsJson (unwrapValidator w)), ("validate", .bool (validate w))]

def sig65 : Bytes := Abi.Vectors.bytesOf 64 (· + 1) ++ [0x1b]

def w := Abi.Vectors.w

def file : String × List Json := ("erc6492.json", [
  wrapCase "factory call and ECDSA signature" 0xcafebabecafebabecafebabecafebabecafebabe
    (Abi.Vectors.bytesOf 68 (· * 7)) sig65,
  wrapCase "empty calldata and signature" 0 [] [],
  wrapCase "long signature" 0xffffffffffffffffffffffffffffffffffffffff [0xde, 0xad]
    (Abi.Vectors.bytesOf 300 id),
  inputCase "magic bytes only" magic,
  inputCase "shorter than the magic bytes" (magic.drop 1),
  inputCase "empty" [],
  inputCase "plain ECDSA signature" sig65,
  inputCase "magic bytes not at the end" (magic ++ [0]),
  inputCase "last byte of the magic bytes changed" (wrap 1 [1] [2] |>.dropLast |>.concat 0x93),
  inputCase "garbage body" (Abi.Vectors.bytesOf 40 id ++ magic),
  inputCase "body shorter than a word" ([1, 2, 3] ++ magic),
  inputCase "dirty address in the body" (w (2 ^ 160) ++ w 0x60 ++ w 0x80 ++ w 0 ++ w 0 ++ magic),
  inputCase "offset past the body" (w 1 ++ w 0x60 ++ w 0x1000 ++ w 0 ++ magic),
  inputCase "non-canonical: both bytes share one tail" (w 1 ++ w 0x60 ++ w 0x60 ++ w 1 ++
    padRight [0xaa] ++ magic),
  inputCase "tail read from the magic bytes" (w 1 ++ w 0x60 ++ w 0x60 ++ w 32 ++ magic)
])

end OxProofs.Erc6492.Vectors
