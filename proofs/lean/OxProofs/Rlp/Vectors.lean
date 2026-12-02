import OxProofs.Rlp.Ox
import OxProofs.Json

/-!
# RLP conformance vectors

Inputs chosen to hit every branch of the decoder, each with what the Lean model
of Ox (`oxDecode`) and the specification (`decode`) return for it. The vitest
suite `src/core/_test/Rlp.lean.vectors.test.ts` checks `Rlp.toHex` and
`Rlp.toBytes` against `ox`, and `Rlp.fromHex` against the inputs `spec` accepts.
-/

namespace OxProofs.Rlp.Vectors

open OxProofs

partial def itemJson : Item → Json
  | .bytes b => .str (hexOf b)
  | .list xs => .arr (xs.map itemJson)

def optJson : Option Item → Json
  | none => .null
  | some x => itemJson x

def vector (input : List UInt8) : Json :=
  .obj [("input", .str (hexOf input)), ("ox", optJson (oxDecode input)),
    ("spec", optJson (decode input))]

def bytesOf (n : Nat) (f : Nat → Nat) : List UInt8 :=
  (List.range n).map fun i => UInt8.ofNat (f i)

def nest : Nat → Item
  | 0 => .list []
  | n + 1 => .list [nest n]

/-- Valid items at every length boundary of both prefix forms. -/
def items : List Item :=
  let lengths := [0, 1, 2, 54, 55, 56, 57, 255, 256, 257, 1024]
  (List.range 256).map (fun b => .bytes [UInt8.ofNat b]) ++
  lengths.map (fun n => .bytes (bytesOf n fun i => i + 1)) ++
  lengths.map (fun n => .bytes (bytesOf n fun _ => 0)) ++
  [ .list [], .list [.list []], .list [.list [], .list [.list []]],
    .list [.list [], .list [.list []], .list [.list [], .list [.list []]]],
    .list [.bytes (bytesOf 3 (· + 0x61)), .bytes (bytesOf 3 (· + 0x64))],
    .list ((List.range 55).map fun i => .bytes [UInt8.ofNat i]),
    .list ((List.range 56).map fun i => .bytes [UInt8.ofNat i]),
    .list ((List.range 300).map fun i => .bytes [UInt8.ofNat (i % 128)]),
    .list [.bytes (bytesOf 300 id), .list [.bytes (bytesOf 60 id)]],
    nest 1022, nest 1023, nest 1024 ]

/-- Inputs the specification rejects or that probe Ox's limits. -/
def handWritten : List (List UInt8) :=
  -- A single byte below 0x80 behind an explicit one-byte prefix.
  (List.range 0x80).map (fun b => [0x81, UInt8.ofNat b]) ++
  -- Long form for a length that fits the short form.
  (List.range 56).map (fun n => [0xb8, UInt8.ofNat n] ++ bytesOf n (· + 1)) ++
  (List.range 56).map (fun n => [0xf8, UInt8.ofNat n] ++ List.replicate n 0x01) ++
  [ -- Leading zeros in a long length.
    [0xb9, 0x00, 0x38] ++ List.replicate 56 0x01,
    [0xb9, 0x00, 0xff] ++ List.replicate 255 0x01,
    [0xba, 0x00, 0x01, 0x00] ++ List.replicate 256 0x01,
    [0xf9, 0x00, 0x38] ++ List.replicate 56 0x01,
    -- A long length that fits fewer bytes without a leading zero byte.
    [0xb9, 0x01, 0x00] ++ List.replicate 256 0x01,
    [0xb9, 0x00, 0x38],
    -- Five to eight length bytes, which Ox does not read.
    [0xbc, 0x01, 0x00, 0x00, 0x00, 0x00],
    [0xbf, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
    [0xfc, 0x01, 0x00, 0x00, 0x00, 0x00],
    [0xff, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
    -- Lengths past the end of the input, including a 4 GiB claim.
    [0xbb, 0xff, 0xff, 0xff, 0xff],
    [0xfb, 0xff, 0xff, 0xff, 0xff],
    [0xbb, 0x01, 0x00, 0x00, 0x00],
    [0x83, 0x01, 0x02],
    [0xc3, 0x01, 0x02],
    -- An item that overruns its list, and a list that ends inside an item.
    [0xc1, 0x82, 0x01, 0x02],
    [0xc2, 0x82, 0x01, 0x02],
    [0xc1, 0x81, 0x80],
    [0xc2, 0x81, 0x80, 0x00],
    -- Trailing bytes after one item.
    [0x80, 0x00], [0xc0, 0xc0], [0x01, 0x02], [0x82, 0x01, 0x02, 0x03],
    -- The empty input.
    [] ]

/-- Every two-byte input that starts with a prefix at a branch boundary. -/
def twoByte : List (List UInt8) :=
  [0x80, 0x81, 0xb7, 0xb8, 0xbf, 0xc0, 0xc1, 0xf7, 0xf8, 0xff].flatMap fun p =>
    (List.range 256).map fun b => [p, UInt8.ofNat b]

/-- Deterministic pseudo-random inputs biased towards prefix bytes. -/
def random (count : Nat) : List (List UInt8) := Id.run do
  let mut seed : Nat := 0x0c0ffee
  let mut out : List (List UInt8) := []
  let interesting : List Nat := [0x00, 0x01, 0x7f, 0x80, 0x81, 0xb7, 0xb8, 0xb9, 0xbb, 0xbf,
    0xc0, 0xc1, 0xc2, 0xf7, 0xf8, 0xf9, 0xfb, 0xff]
  for _ in [0:count] do
    seed := (seed * 6364136223846793005 + 1442695040888963407) % 2 ^ 64
    let len := (seed / 2 ^ 32) % 12
    let mut bytes : List UInt8 := []
    for _ in [0:len] do
      seed := (seed * 6364136223846793005 + 1442695040888963407) % 2 ^ 64
      let r := seed / 2 ^ 40
      let b := if r % 3 == 0 then interesting.getD (r / 3 % interesting.length) 0 else r % 256
      bytes := bytes ++ [UInt8.ofNat b]
    out := bytes :: out
  return out.reverse

/-- Mutations of each valid encoding: truncated, extended, prefix nudged. -/
def mutations (e : List UInt8) : List (List UInt8) :=
  match e with
  | [] => []
  | p :: r => [e.dropLast, e ++ [0x00], (p + 1) :: r, (p - 1) :: r]

def inputs : List (List UInt8) :=
  let encodings := items.map encode
  (encodings ++ encodings.flatMap mutations ++ handWritten ++ twoByte ++ random 1500).eraseDups

def file : String × List Json := ("rlp.json", inputs.map vector)

end OxProofs.Rlp.Vectors
