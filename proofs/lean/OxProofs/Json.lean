/-!
A minimal JSON writer for the conformance vectors that `lake exe vectors`
writes to `test/vectors/lean/`. Kept local so the proofs do not import `Lean`.
-/

namespace OxProofs

/-- A JSON value. Numbers are written as decimal strings by convention so that
values above `2^53` survive `JSON.parse`; use `.num` only for small counts. -/
inductive Json where
  | null
  | bool (b : Bool)
  | num (n : Nat)
  | str (s : String)
  | arr (xs : List Json)
  | obj (kvs : List (String × Json))
  deriving Inhabited

namespace Json

private def escape (s : String) : String :=
  s.foldl (fun acc c =>
    acc ++ match c with
      | '"' => "\\\""
      | '\\' => "\\\\"
      | '\n' => "\\n"
      | c => c.toString) ""

partial def render : Json → String
  | .null => "null"
  | .bool b => toString b
  | .num n => toString n
  | .str s => "\"" ++ escape s ++ "\""
  | .arr xs => "[" ++ ",".intercalate (xs.map render) ++ "]"
  | .obj kvs =>
    "{" ++ ",".intercalate (kvs.map fun (k, v) => "\"" ++ escape k ++ "\":" ++ render v) ++ "}"

/-- Renders one item per line inside a top-level array, which keeps diffs of the
committed vector files readable. -/
def renderLines (xs : List Json) : String :=
  "[\n" ++ ",\n".intercalate (xs.map render) ++ "\n]\n"

end Json

private def hexDigit (n : Nat) : Char :=
  if n < 10 then Char.ofNat (48 + n) else Char.ofNat (87 + n)

/-- Lowercase `0x`-prefixed hex of a byte string. -/
def hexOf (bs : List UInt8) : String :=
  bs.foldl (fun acc b => acc.push (hexDigit (b.toNat / 16)) |>.push (hexDigit (b.toNat % 16))) "0x"

end OxProofs
