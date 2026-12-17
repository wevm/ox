import OxProofs.Abi.Ox
import OxProofs.Abi.Packed
import OxProofs.Json

/-!
# ABI conformance vectors

`abi.json`: for each case, the parameters (as Ox's JSON ABI parameters), the
input bytes, what the model of Ox's decoder (`Ox.decode`) returns and what the
spec decoder (`decode`) returns. Cases built from values also carry the values
and the spec's `encode`. `abi-packed.json`: `encodePacked` per the spec and per
Ox. `abi-signatures.json`: canonical signatures and indexed-topic preimages,
which the vitest suite hashes with an independent Keccak.

Checked by `src/core/_test/AbiParameters.lean.vectors.test.ts`.
-/

namespace OxProofs.Abi.Vectors

open OxProofs

def tyType : Ty → String
  | .uint m => s!"uint{m}"
  | .int m => s!"int{m}"
  | .address => "address"
  | .bool => "bool"
  | .fixedBytes m => s!"bytes{m}"
  | .bytes => "bytes"
  | .string => "string"
  | .array t k => tyType t ++ s!"[{k}]"
  | .dynArray t => tyType t ++ "[]"
  | .tuple _ => "tuple"

/-- The canonical type of a signature (spec "Function Selector"). -/
partial def canon : Ty → String
  | .array t k => canon t ++ s!"[{k}]"
  | .dynArray t => canon t ++ "[]"
  | .tuple ts => "(" ++ ",".intercalate (ts.map canon) ++ ")"
  | t => tyType t

def components : Ty → Option (List Ty)
  | .array t _ | .dynArray t => components t
  | .tuple ts => some ts
  | _ => none

partial def tyParam (t : Ty) : Json :=
  match components t with
  | some ts => .obj [("components", .arr (ts.map tyParam)), ("type", .str (tyType t))]
  | none => .obj [("type", .str (tyType t))]

partial def valJson : Ty → Val → Json
  | .address, .nat n => .str (hexOf (be 20 n))
  | _, .nat n => .str (toString n)
  | _, .int i => .str (toString i)
  | _, .bool b => .bool b
  | _, .bytes bs => .str (hexOf bs)
  | .array t _, .list vs | .dynArray t, .list vs => .arr (vs.map (valJson t))
  | .tuple ts, .list vs => .arr ((ts.zip vs).map fun (t, v) => valJson t v)
  | _, .list vs => .arr (vs.map (valJson .bool))

def valsJson (ts : List Ty) : Option (List Val) → Json
  | none => .null
  | some vs => .arr ((ts.zip vs).map fun (t, v) => valJson t v)

def w (n : Nat) : Bytes := word n

def ascii (s : String) : Bytes := s.toList.map fun c => UInt8.ofNat c.toNat

def str (s : String) : Val := .bytes (ascii s)

def nats (ns : List Nat) : Val := .list (ns.map .nat)

def bytesOf (n : Nat) (f : Nat → Nat) : Bytes :=
  (List.range n).map fun i => UInt8.ofNat (f i)

/-- A decoding case: model and spec verdicts for `input`. -/
def decodeCase (name : String) (ts : List Ty) (input : Bytes) : Json :=
  .obj [("decoded", valsJson ts (Ox.decode ts input)), ("input", .str (hexOf input)),
    ("name", .str name), ("params", .arr (ts.map tyParam)),
    ("spec", valsJson ts (decode ts input))]

/-- A decoding case whose spec decoding is too large to write out (`spec` is
`"omitted"`; the spec decoder accepts it). -/
def decodeCaseOx (name : String) (ts : List Ty) (input : Bytes) : Json :=
  .obj [("decoded", valsJson ts (Ox.decode ts input)), ("input", .str (hexOf input)),
    ("name", .str name), ("params", .arr (ts.map tyParam)), ("spec", .str "omitted")]

/-- `bytes[]` whose `n` elements start 33 bytes apart and each run to the end of
the data, so the bytes read grow with `n^2` (the input of Ox's fix #611). -/
def overlapping (n : Nat) : Bytes :=
  let start := 64 + 32 * n
  let len := start + 33 * n
  w 0x20 ++ w n ++ (List.range n).flatMap (fun i => w (start + 33 * i - 64)) ++
    (List.range n).flatMap (fun i => w (len - (start + 33 * i) - 32) ++ [0])

/-- An encoding case: the spec's encoding of `vs`, and the decoding verdicts. -/
def encodeCase (name : String) (ts : List Ty) (vs : List Val) : Json :=
  let input := encode ts vs
  .obj [("decoded", valsJson ts (Ox.decode ts input)), ("input", .str (hexOf input)),
    ("name", .str name), ("params", .arr (ts.map tyParam)),
    ("spec", valsJson ts (decode ts input)), ("values", valsJson ts (some vs))]

def maxU (m : Nat) : Nat := 2 ^ m - 1

/-- Well-typed values covering every clause of `enc`. -/
def encodeCases : List Json := [
  encodeCase "uint bounds" [.uint 8, .uint 8, .uint 16, .uint 48, .uint 56, .uint 256, .uint 256]
    [.nat 0, .nat 255, .nat 65535, .nat (maxU 48), .nat (maxU 56), .nat 0, .nat (maxU 256)],
  encodeCase "int bounds" [.int 8, .int 8, .int 8, .int 24, .int 64, .int 256, .int 256, .int 256]
    [.int (-128), .int 127, .int (-1), .int (-(2 ^ 23)), .int (-(2 ^ 63)), .int (-(2 ^ 255)),
      .int (2 ^ 255 - 1), .int (-1)],
  encodeCase "address, bool" [.address, .address, .address, .bool, .bool]
    [.nat 0, .nat 0xd8da6bf26964af9d7eed9e03e53415d37aa96045, .nat (maxU 160), .bool false,
      .bool true],
  encodeCase "bytesN" [.fixedBytes 1, .fixedBytes 4, .fixedBytes 31, .fixedBytes 32]
    [.bytes [0xab], .bytes [0xde, 0xad, 0xbe, 0xef], .bytes (bytesOf 31 (· + 1)),
      .bytes (bytesOf 32 (· + 0xe0))],
  encodeCase "bytes and string lengths" [.bytes, .bytes, .bytes, .bytes, .string, .string, .string]
    [.bytes [], .bytes [0x12], .bytes (bytesOf 32 id), .bytes (bytesOf 33 id), str "",
      str "hello world", str "the quick brown fox jumps over the lazy dog, twice!"],
  encodeCase "leading NUL bytes in a string" [.string] [.bytes [0, 0, 0x61, 0x62, 0x63]],
  encodeCase "dynamic arrays" [.dynArray (.uint 256), .dynArray (.uint 8), .dynArray .address]
    [nats [1, 2, 3], nats [], .list [.nat 1, .nat (maxU 160)]],
  encodeCase "fixed arrays" [.array (.uint 256) 3, .array .bool 2, .array (.array (.uint 16) 2) 2]
    [nats [7, 8, 9], .list [.bool true, .bool false], .list [nats [1, 2], nats [3, 4]]],
  encodeCase "arrays of dynamic types" [.array .string 2, .dynArray .string, .dynArray .bytes]
    [.list [str "a", str "bc"], .list [str "one", str "two", str "three"],
      .list [.bytes [], .bytes (bytesOf 40 id)]],
  encodeCase "nested dynamic arrays" [.dynArray (.dynArray (.uint 256)), .dynArray (.array .bytes 2)]
    [.list [nats [1, 2], nats [3]], .list [.list [.bytes [1], .bytes [2, 3]]]],
  encodeCase "tuples" [.tuple [.uint 256, .bool], .tuple [.string, .uint 8], .tuple []]
    [.list [.nat 5, .bool true], .list [str "x", .nat 9], .list []],
  encodeCase "nested tuples and arrays of tuples"
    [.dynArray (.tuple [.uint 256, .string]),
      .tuple [.dynArray (.uint 256), .array (.tuple [.bool, .bytes]) 2, .address]]
    [.list [.list [.nat 1, str "one"], .list [.nat 2, str "two"]],
      .list [nats [4, 5], .list [.list [.bool true, .bytes [0xaa]], .list [.bool false, .bytes []]],
        .nat 0xd8da6bf26964af9d7eed9e03e53415d37aa96045]],
  encodeCase "solidity docs: sam(bytes,bool,uint256[])" [.bytes, .bool, .dynArray (.uint 256)]
    [str "dave", .bool true, nats [1, 2, 3]],
  encodeCase "solidity docs: f(uint256,uint32[],bytes10,bytes)"
    [.uint 256, .dynArray (.uint 32), .fixedBytes 10, .bytes]
    [.nat 0x123, nats [0x456, 0x789], str "1234567890", str "Hello, world!"],
  encodeCase "solidity docs: g(uint256[][],string[])"
    [.dynArray (.dynArray (.uint 256)), .dynArray .string]
    [.list [nats [1, 2], nats [3]], .list [str "one", str "two", str "three"]],
  encodeCase "zero-width: uint256[0][] at the end" [.dynArray (.array (.uint 256) 0)]
    [.list [.list [], .list []]],
  encodeCase "zero-width: (uint256[0])[] at the end" [.dynArray (.tuple [.array (.uint 256) 0])]
    [.list [.list [.list []], .list [.list []]]],
  encodeCase "zero-width: (string[0],uint256[0])" [.tuple [.array .string 0, .array (.uint 256) 0]]
    [.list [.list [], .list []]],
  encodeCase "zero-width: uint256[0][] then uint8" [.dynArray (.array (.uint 256) 0), .uint 8]
    [.list [.list [], .list []], .nat 1],
  encodeCase "zero-width: string[0]" [.array .string 0] [.list []],
  encodeCase "zero-width: uint256[0], uint256" [.array (.uint 256) 0, .uint 256] [.list [], .nat 3],
  encodeCase "zero-width: 8000 elements of uint256[0][]" [.dynArray (.array (.uint 256) 0)]
    [.list (List.replicate 8000 (.list []))],
  encodeCase "zero-width only: uint256[0]" [.array (.uint 256) 0] [.list []]
]


/-- Hostile inputs: non-canonical offsets, dirty padding, out-of-range offsets
and lengths, and inputs that would make a naive decoder do unbounded work. -/
def decodeCases : List Json := [
  decodeCase "non-canonical: offset skips a gap" [.string]
    (w 0x40 ++ w 0xdead ++ w 3 ++ padRight (ascii "abc")),
  decodeCase "non-canonical: two offsets share one tail" [.string, .string]
    (w 0x40 ++ w 0x40 ++ w 3 ++ padRight (ascii "abc")),
  decodeCase "non-canonical: offset points back into the head" [.uint 256, .bytes]
    (w 0 ++ w 0),
  decodeCase "non-canonical: trailing bytes" [.uint 256] (w 7 ++ w 0xff),
  decodeCase "non-canonical: dirty padding after bytes" [.bytes]
    (w 0x20 ++ w 1 ++ [0xab] ++ List.replicate 31 0xff),
  decodeCase "non-canonical: unaligned offset" [.string]
    (w 0x21 ++ [0] ++ w 2 ++ padRight (ascii "hi")),
  decodeCase "dirty address" [.address] ([1] ++ List.replicate 11 0 ++ List.replicate 20 0xff),
  decodeCase "clean address" [.address] (List.replicate 12 0 ++ List.replicate 20 0xff),
  decodeCase "dirty uint8" [.uint 8] (w 256),
  decodeCase "dirty uint32" [.uint 32] (w (2 ^ 32)),
  decodeCase "dirty bool" [.bool] (w 2),
  decodeCase "dirty bool high byte" [.bool] (w (2 ^ 255 + 1)),
  decodeCase "int8 not sign-extended" [.int 8] (w 0x80),
  decodeCase "int8 sign-extended" [.int 8] (w (2 ^ 256 - 0x80)),
  decodeCase "int8 sign-extension of a 16-bit value" [.int 8] (w (2 ^ 256 - 0x81)),
  decodeCase "dirty bytes4" [.fixedBytes 4] ([0xde, 0xad, 0xbe, 0xef, 1] ++ List.replicate 27 0),
  decodeCase "bytes1 slot cut short" [.uint 256, .fixedBytes 1] (w 1 ++ [0xab]),
  decodeCase "offset past the end" [.string] (w 0x40 ++ w 0),
  decodeCase "offset 2^256 - 1" [.bytes] (w (2 ^ 256 - 1) ++ w 0),
  decodeCase "length past the end" [.bytes] (w 0x20 ++ w 0x21 ++ w 0),
  decodeCase "length 2^255" [.string] (w 0x20 ++ w (2 ^ 255)),
  decodeCase "array length past the end" [.dynArray (.uint 256)] (w 0x20 ++ w 3 ++ w 1 ++ w 2),
  decodeCase "array length 2^32" [.dynArray (.uint 256)] (w 0x20 ++ w (2 ^ 32)),
  decodeCase "missing static head after a dynamic parameter"
    [.uint 256, .uint 256, .string, .uint 256] (w 3 ++ w 0x77 ++ w 0),
  decodeCase "self-referencing offsets" [.dynArray (.dynArray (.dynArray (.uint 256)))]
    (w 0x20 ++ w 4 ++ w 0 ++ w 0 ++ w 0 ++ w 0),
  decodeCase "empty data" [.uint 256] [],
  decodeCase "empty data, no parameters" [] [],
  decodeCase "data shorter than a word" [.uint 8] [1],
  decodeCase "overlapping tails beyond the read limit" [.dynArray (.dynArray .bytes)]
    (w 0x20 ++ w 100 ++ (List.range 100).flatMap (fun _ => w (100 * 32)) ++
      w 100 ++ (List.range 100).flatMap (fun _ => w (100 * 32)) ++ w 0),
  decodeCaseOx "overlapping tails growing quadratically" [.dynArray .bytes] (overlapping 160),
  decodeCase "overlapping tails within the read limit" [.dynArray .bytes]
    (w 0x20 ++ w 5 ++ (List.range 5).flatMap (fun _ => w (5 * 32)) ++ w 512 ++
      bytesOf 512 id)
]

def file : String × List Json := ("abi.json", encodeCases ++ decodeCases)

/-- Ox's `encodePacked`: as `packed`, except that the elements of a `bytes[]` or
`string[]` are not padded, and nested arrays are flattened (both outside the
spec's supported types). -/
def oxPacked : Ty → Val → Option Bytes
  | .array t _, .list vs | .dynArray t, .list vs =>
    match t with
    | .bytes | .string => some (vs.flatMap fun | .bytes bs => bs | _ => [])
    | t => packed (.dynArray t) (.list vs)
  | t, v => packed t v

def oxEncodePacked : List Ty → List Val → Option Bytes
  | [], [] => some []
  | t :: ts, v :: vs => do
    let x ← oxPacked t v
    let xs ← oxEncodePacked ts vs
    pure (x ++ xs)
  | _, _ => none

def optHex : Option Bytes → Json
  | none => .null
  | some bs => .str (hexOf bs)

def packedCase (ts : List Ty) (vs : List Val) : Json :=
  .obj [("ox", optHex (oxEncodePacked ts vs)), ("spec", optHex (encodePacked ts vs)),
    ("types", .arr (ts.map (.str ∘ tyType))), ("values", valsJson ts (some vs))]

def packedCases : List Json := [
  packedCase [.int 16, .fixedBytes 1, .uint 16, .string]
    [.int (-1), .bytes [0x42], .nat 3, str "Hello, world!"],
  packedCase [.uint 8, .uint 256, .int 8, .int 32, .int 256]
    [.nat 255, .nat (maxU 256), .int (-128), .int (-2), .int (-1)],
  packedCase [.address, .bool, .bool, .fixedBytes 32]
    [.nat 0xd8da6bf26964af9d7eed9e03e53415d37aa96045, .bool true, .bool false,
      .bytes (bytesOf 32 id)],
  packedCase [.string, .string] [str "a", str "bc"],
  packedCase [.string, .string] [str "ab", str "c"],
  packedCase [.bytes, .bytes] [.bytes [], .bytes [1, 2, 3]],
  packedCase [.dynArray (.uint 16), .array .bool 2, .dynArray .address, .array (.int 8) 2]
    [nats [1, 2], .list [.bool true, .bool false], .list [.nat 1],
      .list [.int (-1), .int 1]],
  packedCase [.dynArray (.fixedBytes 2)] [.list [.bytes [0xab, 0xcd]]],
  packedCase [.dynArray .string] [.list [str "hello", str "world"]],
  packedCase [.dynArray .bytes] [.list [.bytes [0xde, 0xad], .bytes [0xbe, 0xef]]]
]

def packedFile : String × List Json := ("abi-packed.json", packedCases)

def sigCase (name : String) (ts : List Ty) : Json :=
  .obj [("name", .str name), ("params", .arr (ts.map tyParam)),
    ("signature", .str (name ++ "(" ++ ",".intercalate (ts.map canon) ++ ")"))]

def topicCase (t : Ty) (v : Val) : Json :=
  .obj [("hashed", .bool !t.isValue), ("param", tyParam t),
    ("preimage", optHex (if t.isValue then some (enc t v) else inPlace t v)),
    ("value", valJson t v)]

def signatureCases : List Json := [
  sigCase "transfer" [.address, .uint 256],
  sigCase "baz" [.uint 32, .bool],
  sigCase "bar" [.array (.fixedBytes 3) 2],
  sigCase "sam" [.bytes, .bool, .dynArray (.uint 256)],
  sigCase "f" [.tuple [.uint 256, .dynArray (.uint 256), .dynArray (.tuple [.uint 256, .uint 256])],
    .tuple [.uint 256, .uint 256], .uint 256],
  sigCase "g" [.dynArray (.array (.tuple [.int 8, .string]) 2), .tuple []]
]

def topicCases : List Json := [
  topicCase (.uint 256) (.nat 42),
  topicCase (.int 16) (.int (-2)),
  topicCase .address (.nat 0xd8da6bf26964af9d7eed9e03e53415d37aa96045),
  topicCase .bool (.bool true),
  topicCase (.fixedBytes 4) (.bytes [0xde, 0xad, 0xbe, 0xef]),
  topicCase .string (str "hello"),
  topicCase .string (str ""),
  topicCase .bytes (.bytes (bytesOf 40 id)),
  topicCase (.tuple [.uint 256, .uint 256]) (nats [1, 2]),
  topicCase (.array (.uint 256) 3) (nats [1, 2, 3]),
  topicCase (.dynArray (.uint 256)) (nats [7, 8]),
  topicCase (.array .string 2) (.list [str "alpha", str "beta"]),
  topicCase (.tuple [.string, .dynArray (.uint 256)]) (.list [str "gm", nats [1, 2]])
]

def signaturesFile : String × List Json :=
  ("abi-signatures.json", [.obj [("signatures", .arr signatureCases), ("topics", .arr topicCases)]])

end OxProofs.Abi.Vectors
