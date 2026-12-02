import OxProofs.Erc8010
import OxProofs.Abi.Vectors

/-!
# ERC-8010 conformance vectors

For each input: Ox's `validate` (the spec's detection) and what Ox's `unwrap`
returns (`unwrapOx`: the inner signature and the context's values, or `null`).
Wrapped cases also carry the parts and the model's `wrap`. Checked by
`src/erc8010/_test/SignatureErc8010.lean.vectors.test.ts`.
-/

namespace OxProofs.Erc8010.Vectors

open OxProofs OxProofs.Abi

def num (n : Nat) : Json := .str (toString n)

def unwrapJson : Option (Bytes × List Val) → Json
  | some (sig, [.list [.nat chainId, .nat delegation, .nat nonce, .nat yParity, .nat r, .nat s],
      .nat to, .bytes data]) =>
    .obj [("authorization", .obj [("address", .str (hexOf (be 20 delegation))),
        ("chainId", num chainId), ("nonce", num nonce), ("r", .str (hexOf (be 32 r))),
        ("s", .str (hexOf (be 32 s))), ("yParity", num yParity)]),
      ("data", .str (hexOf data)), ("signature", .str (hexOf sig)), ("to", .str (hexOf (be 20 to)))]
  | _ => .null

def inputCase (name : String) (w : Bytes) : Json :=
  .obj [("input", .str (hexOf w)), ("name", .str name), ("unwrap", unwrapJson (unwrapOx w)),
    ("validate", .bool (validate w))]

def auth (chainId delegation nonce yParity r s : Nat) : List Val :=
  [.nat chainId, .nat delegation, .nat nonce, .nat yParity, .nat r, .nat s]

def wrapCase (name : String) (sig : Bytes) (a : List Val) (to : Nat) (data : Bytes) : Json :=
  let w := wrap sig a to data
  .obj [("input", .str (hexOf w)), ("name", .str name),
    ("parts", unwrapJson (some (sig, [.list a, .nat to, .bytes data]))),
    ("unwrap", unwrapJson (unwrapOx w)), ("validate", .bool (validate w))]

def r0 : Nat := 0x4355c47d63924e8a72e509b65029052eb6c299d53a04e167c5775fd466751c9d
def s0 : Nat := 0x07299936d304c153f6443dfa05f40ff007d72911b6f72307f996231605b91562
def sig65 : Bytes := Abi.Vectors.bytesOf 64 (· + 1) ++ [0x1b]
def w := Abi.Vectors.w

def file : String × List Json := ("erc8010.json", [
  wrapCase "with init data" sig65 (auth 1 0xbebebebebebebebebebebebebebebebebebebebe 42 1 r0 s0)
    0xcafebabecafebabecafebabecafebabecafebabe [0xde, 0xad, 0xbe, 0xef],
  wrapCase "without init data" sig65 (auth 0 0x1111111111111111111111111111111111111111 0 0 r0 s0)
    0xcafebabecafebabecafebabecafebabecafebabe [],
  wrapCase "empty inner signature" [] (auth 10 0x2222222222222222222222222222222222222222 7 1 r0 s0)
    0x3333333333333333333333333333333333333333 (Abi.Vectors.bytesOf 100 id),
  inputCase "magic bytes only" magic,
  inputCase "empty" [],
  inputCase "plain ECDSA signature" sig65,
  inputCase "context length past the start" (w 0x1000 ++ magic),
  inputCase "context length 2^256 - 1" (sig65 ++ w (2 ^ 256 - 1) ++ magic),
  inputCase "context length 0" (sig65 ++ w 0 ++ magic),
  inputCase "garbage context" (sig65 ++ Abi.Vectors.bytesOf 64 id ++ w 64 ++ magic),
  inputCase "uint8 yParity out of range"
    (sig65 ++ w 1 ++ w 2 ++ w 3 ++ w 256 ++ w 4 ++ w 5 ++ w 6 ++ w 0x100 ++ w 0 ++ w 288 ++ magic),
  inputCase "context length one word past an empty signature"
    (let ctx := encode contextOx [.list (auth 1 2 3 0 r0 s0), .nat 4, .bytes [1]]
     ctx ++ w (ctx.length + 32) ++ magic),
  inputCase "magic bytes not at the end"
    ((wrap sig65 (auth 1 2 3 0 r0 s0) 4 []) ++ [0])
])

end OxProofs.Erc8010.Vectors
