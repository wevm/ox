import OxProofs.Json
import OxProofs.Primitives.Hex
import OxProofs.Primitives.Base64
import OxProofs.Primitives.Base58
import OxProofs.Primitives.Value

/-!
# Conformance vectors for `Hex`, `Bytes`, `Base64`, `Base58`, `Value`

Every expected value here is computed by a spec in this directory, never typed
in. The inputs sit on both sides of each boundary the specs draw: integer
ranges per size and signedness, hex digit and prefix validity (including code
units above Latin-1, which once decoded as digits), Base64 padding and pad
bits, Base58 leading zeros and excluded letters, and decimal rounding.
-/

namespace OxProofs.Primitives

private def str (cs : List Char) : Json := .str (String.ofList cs)

private def optStr : Option (List Char) → Json
  | some cs => str cs
  | none => .null

private def optBytes : Option (List UInt8) → Json
  | some bs => .str (hexOf bs)
  | none => .null

private def intStr (v : Int) : Json := .str (toString v)

/-- `Hex.fromNumber` / `Bytes.fromNumber` around every range boundary. -/
private def fromNumberVectors : List Json :=
  let sized := [1, 2, 3, 4, 5, 6, 7, 8, 16, 20, 31, 32].flatMap fun (w : Nat) =>
    let m : Int := 2 ^ (8 * w - 1)
    let unsigned := [0, 1, 2 * m - 1, 2 * m, -1].map fun v => (v, some w, false)
    let signed := [-m, -m - 1, m - 1, m, -1, 0, 1].map fun v => (v, some w, true)
    unsigned ++ signed
  let unsized := [(0 : Int), 1, 15, 16, 255, 256, 2 ^ 53 - 1, 2 ^ 53, 2 ^ 256, -1].flatMap fun v =>
    [(v, (none : Option Nat), false), (v, none, true)]
  (sized ++ unsized).map fun (v, size, signed) =>
    .obj [("hex", optStr (Hex.fromNumber v size signed)),
      ("signed", .bool signed),
      ("size", match size with | some w => .num w | none => .null),
      ("value", intStr v)]

private def hexDigits (s : String) : List Nat :=
  (s.toList.drop 2).filterMap fun c => Hex.digitValue c.toNat

/-- `Hex.toBigInt` with and without `signed`, including odd digit counts. -/
private def toBigIntVectors : List Json :=
  let inputs := ["0x0", "0x00", "0x1", "0x7", "0x8", "0xf", "0x7f", "0x80", "0xff", "0x100",
    "0x123", "0x7ff", "0x800", "0xfff", "0x7fff", "0x8000", "0xffff", "0x80000", "0x7fffffff",
    "0x80000000", "0x1fffffffffffff", "0x20000000000000",
    "0x" ++ String.ofList (List.replicate 64 'f'),
    "0x8" ++ String.ofList (List.replicate 63 '0'),
    "0x7" ++ String.ofList (List.replicate 63 'f')]
  inputs.flatMap fun s => [false, true].map fun signed =>
    .obj [("hex", .str s), ("signed", .bool signed),
      ("value", intStr (Hex.toBigInt (hexDigits s) signed))]

/-- `Hex.toBytes` / `Bytes.fromHex` acceptance, on both of Ox's decoding
tiers (up to 32 bytes it loops; beyond, it uses `Buffer`). -/
private def decodeVectors : List Json :=
  let long := String.ofList (List.replicate 66 '0')
  let inputs := ["0x", "0x00", "0xdeadBEEF", "0xABCDEF", "0x0123456789abcdefABCDEF", "0x0",
    "0xabc", "0xgg", "0x0g", "0xg0", "0X00", "00", "", "x00", "0x 0", "0x-1", "0x+1", "0x0x",
    "0x\uc2300", "0x0\uc230", "0x\u01000", "0x\u00ff0", "0x\u0030\u0660",
    "0x" ++ long, "0x" ++ long ++ "g0", "0x" ++ long ++ "\uc2300", "0x" ++ long ++ "0",
    "0x" ++ long ++ "AB", "0x" ++ String.ofList (List.replicate 64 '0'),
    "0x" ++ String.ofList (List.replicate 62 '0') ++ "\uc2300"]
  inputs.map fun s => .obj [("bytes", optBytes (Hex.decode s.toList)), ("input", .str s)]

/-- Hex and Bytes conformance vectors. -/
def hexVectors : List Json :=
  fromNumberVectors.map (fun j => .obj [("fromNumber", j)]) ++
  toBigIntVectors.map (fun j => .obj [("toBigInt", j)]) ++
  decodeVectors.map (fun j => .obj [("decode", j)])

private def patternBytes (n : Nat) (seed : Nat) : List UInt8 :=
  (List.range n).map fun i => ((i * 37 + seed) % 256).toUInt8

/-- Base64: encodings in all four variants, then decoding verdicts: `rfc` is
the strict RFC 4648 result (the first of standard/padded, URL/padded,
standard/unpadded, URL/unpadded that accepts), `ox` is Ox's lenient model. -/
def base64Vectors : List Json :=
  let encodes := ((List.range 10).map (patternBytes · 0) ++
      [[0xfb, 0xff], [0xfb, 0xff, 0xbf], [0xff, 0xff, 0xff], [0x00], [0x00, 0x00],
       patternBytes 64 5, patternBytes 100 11]).map fun bs =>
    .obj [("encode", .obj [("bytes", .str (hexOf bs)),
      ("std", str (Base64.encode false true bs)),
      ("stdNoPad", str (Base64.encode false false bs)),
      ("url", str (Base64.encode true true bs)),
      ("urlNoPad", str (Base64.encode true false bs))])]
  let inputs := ["", "Q", "Q=", "Q==", "QQ", "QQ=", "QQ==", "QR==", "QR", "QUI", "QUI=", "QUJ=",
    "QUJD", "QUJD=", "QUJD==", "QUJD===", "QUJDRA", "QUJDRA==", "QUJDRB==", "QUJDRA=", "=QUJD",
    "QU=JD", "Q=JD", "QUJ D", "QUJD\n", "QU+/", "QU-_", "QU+_", "QU-/", "QUJ*", "QUJ\uc230",
    "QUJ\u0141", "====", "QQ===", "AAAA====", "AA==AA==", "aGVsbG8gd29ybGQ=", "aGVsbG8gd29ybGQ",
    "aGVsbG8gd29_77-9ZA==", "+/+/", "-_-_", "////", "____"]
  let decodes := inputs.map fun s =>
    let cs := s.toList
    let rfc := (Base64.decode false true cs).orElse fun _ =>
      (Base64.decode true true cs).orElse fun _ =>
      (Base64.decode false false cs).orElse fun _ => Base64.decode true false cs
    .obj [("decode", .obj [("input", .str s), ("ox", optBytes (Base64.oxDecode cs)),
      ("rfc", optBytes rfc)])]
  encodes ++ decodes

/-- Base58: encodings of byte strings with and without leading zeros, and
decodings of strings with excluded or foreign characters. -/
def base58Vectors : List Json :=
  let bytes : List (List UInt8) := [[], [0], [0, 0], [0, 0, 0, 1], [1], [57], [58], [0, 57], [0, 58],
    [0xff], List.replicate 32 0xff, List.replicate 32 0, (List.replicate 3 0) ++ patternBytes 17 3,
    "hello world".toList.map (·.toNat.toUInt8), patternBytes 64 1, patternBytes 7 0,
    patternBytes 9 200, patternBytes 33 99]
  let encodes := bytes.map fun bs =>
    .obj [("encode", .obj [("bytes", .str (hexOf bs)), ("string", str (Base58.encode bs))])]
  let inputs := ["", "1", "11", "111z", "z", "21", "2g", "0", "O", "I", "l", "1O", "11l", "+",
    "1 1", "\uc230", "3mJr7AoUXx2Wqd", "StV1DL6CwTryKyV", "1111111111111111111114oLvT2"]
  let decodes := inputs.map fun s =>
    .obj [("decode", .obj [("bytes", optBytes (Base58.decode s.toList)), ("string", .str s)])]
  encodes ++ decodes

private def digitList (s : String) : Option (List Nat) :=
  s.toList.mapM fun c => if c.isDigit then some (c.toNat - 48) else none

/-- Parses what `/^-?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/` accepts into a
`Decimal`. -/
def parseDecimal (s : String) : Option Value.Decimal := do
  let (neg, body) := match s.toList with
    | '-' :: rest => (true, rest)
    | cs => (false, cs)
  let (int, frac) ← match body.splitOn '.' with
    | [i] => some (i, [])
    | [i, f] => some (i, f)
    | _ => none
  if int.isEmpty ∧ frac.isEmpty then none
  let int ← digitList (String.ofList int)
  let frac ← digitList (String.ofList frac)
  pure { neg, int, frac }

private def renderDecimal (x : Value.Decimal) : String :=
  let digits := fun (l : List Nat) => String.ofList (l.map fun d => Char.ofNat (48 + d))
  (if x.neg then "-" else "") ++ digits x.int ++ (if x.frac.isEmpty then "" else "." ++ digits x.frac)

/-- Value: `from` around rounding and truncation, and `format`. -/
def valueVectors : List Json :=
  let froms := [("1", 0), ("1.5", 0), ("2.5", 0), ("1.4", 0), ("-1.5", 0), ("-2.5", 0), ("-1.4", 0),
    ("0.5", 0), ("-0.5", 0), ("0.49", 0), (".5", 0), ("5.", 0), ("-.5", 0), ("-0", 0), ("-0.0", 2),
    ("0.45", 1), ("0.44999", 1), ("0.999", 2), ("9.999", 2), ("-9.995", 2), ("-9.994", 2),
    ("-0.0001", 3), ("-0.0005", 3), ("000123.4500", 4), ("123.4500000", 2), ("1.4999999999999999999", 0),
    ("1.5000000000000000001", 0), ("0.1234567890123456789", 18), ("0.1234567890123456785", 18),
    ("0.1234567890123456784", 18), ("1.000000000000000000000001", 18), ("1.000000000000000000500000", 18),
    ("99999999999999999999.9999999999999999995", 18), ("420", 9), ("420.69", 9), ("-420.69", 9),
    ("0.000000001", 9), ("0.0000000005", 9), ("0.0000000004", 9), ("1", 77), ("0.5", 1),
    ("", 0), (".", 0), ("-", 0), ("-.", 0), ("--1", 0), ("1.2.3", 0), (" 1", 0), ("1 ", 0), ("+1", 0),
    ("1e18", 0), ("0x10", 0), ("1,5", 0), ("١", 0)]
  let fromVecs := froms.map fun (s, d) =>
    .obj [("from", .obj [("decimals", .num d), ("input", .str s),
      ("value", match parseDecimal s with
        | some x => intStr (Value.fromSpec x d)
        | none => .null)])]
  let formats := [(0 : Int), 1, -1, 5, -5, 10, 100, 123456789, -123456789, 10 ^ 18, -(10 ^ 18),
    10 ^ 18 + 1, 10 ^ 9 - 1, 2 ^ 256, -(2 ^ 255), 1000000000000000000000].flatMap fun v =>
      [0, 1, 6, 9, 18, 30].map fun d => (v, d)
  let formatVecs := formats.map fun (v, d) =>
    .obj [("format", .obj [("decimals", .num d), ("output", .str (renderDecimal (Value.format v d))),
      ("value", intStr v)])]
  fromVecs ++ formatVecs

end OxProofs.Primitives
