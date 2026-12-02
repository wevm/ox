/-!
# RLP, as specified

Recursive-Length Prefix encoding as defined in the Ethereum Yellow Paper,
Appendix B, and in `ethereum/execution-specs` (`ethereum_rlp/rlp.py`). This file
transcribes the standard, not Ox: `encode` is the Yellow Paper's `RLP` function
and `decode` follows `execution-specs`' `decode`, which rejects every
non-canonical form.

Byte strings are `List UInt8`. The Yellow Paper bounds every payload length by
`2^64`; `WF` states that bound.
-/

namespace OxProofs.Rlp

/-- An RLP item: a byte string or a list of items (Yellow Paper, Appendix B,
the set `𝕋 = 𝕃 ∪ 𝔹`). -/
inductive Item where
  | bytes (b : List UInt8)
  | list (items : List Item)
  deriving Repr, Inhabited

/-- `BE(x)`: the minimal big-endian byte string of a natural number. `BE(0)` is
empty. -/
def toBE (n : Nat) : List UInt8 :=
  if n = 0 then [] else toBE (n / 256) ++ [UInt8.ofNat (n % 256)]
termination_by n
decreasing_by omega

/-- Reads a big-endian byte string as a natural number. -/
def fromBE (bs : List UInt8) : Nat :=
  bs.foldl (fun acc b => acc * 256 + b.toNat) 0

/-- The prefix of a payload of `len` bytes: `offset + len` when `len < 56`,
otherwise `offset + 55 + ‖BE(len)‖` followed by `BE(len)`. `offset` is `0x80`
for byte strings and `0xc0` for lists. -/
def prefixFor (offset len : Nat) : List UInt8 :=
  if len < 56 then [UInt8.ofNat (offset + len)]
  else UInt8.ofNat (offset + 55 + (toBE len).length) :: toBE len

mutual
/-- `RLP(x)` from the Yellow Paper, equations (190) to (196). -/
def encode : Item → List UInt8
  | .bytes b =>
    match b with
    | [x] => if x.toNat < 128 then [x] else prefixFor 0x80 1 ++ [x]
    | _ => prefixFor 0x80 b.length ++ b
  | .list items =>
    prefixFor 0xc0 (encodeList items).length ++ encodeList items

/-- The concatenated encodings of a list's items, `s(x)` in the Yellow Paper. -/
def encodeList : List Item → List UInt8
  | [] => []
  | x :: xs => encode x ++ encodeList xs
end

mutual
/-- Every payload is shorter than `2^64` bytes, the Yellow Paper's domain. -/
def WF : Item → Prop
  | .bytes b => b.length < 2 ^ 64
  | .list items => (encodeList items).length < 2 ^ 64 ∧ WFList items

/-- Every item of a list is `WF`. -/
def WFList : List Item → Prop
  | [] => True
  | x :: xs => WF x ∧ WFList xs
end

/-- An unsigned integer as an RLP byte string: `BE(n)`, so zero is the empty
string and no encoding has a leading zero byte (execution-specs `Uint`). -/
def ofNat (n : Nat) : Item := .bytes (toBE n)

mutual
/-- Decodes one item from the front of `input` and returns it with the bytes
after it. Transcribes `execution-specs` `decode_to_bytes` and
`decode_to_sequence`: it rejects a single byte below `0x80` behind a prefix, a
long length that fits the short form, and a long length with a leading zero.
`fuel` bounds the recursion; `decode` supplies enough of it. -/
def decodeItem : Nat → List UInt8 → Option (Item × List UInt8)
  | 0, _ => none
  | _, [] => none
  | fuel + 1, p :: rest =>
    if p.toNat < 0x80 then some (.bytes [p], rest)
    else if p.toNat ≤ 0xb7 then
      let len := p.toNat - 0x80
      if rest.length < len then none
      else if len = 1 ∧ (rest.headD 0).toNat < 0x80 then none
      else some (.bytes (rest.take len), rest.drop len)
    else if p.toNat ≤ 0xbf then
      let lol := p.toNat - 0xb7
      if rest.length < lol then none
      else if (rest.headD 0).toNat = 0 then none
      else
        let len := fromBE (rest.take lol)
        let rest := rest.drop lol
        if len < 56 then none
        else if rest.length < len then none
        else some (.bytes (rest.take len), rest.drop len)
    else if p.toNat ≤ 0xf7 then
      let len := p.toNat - 0xc0
      if rest.length < len then none
      else (decodeList fuel (rest.take len)).map fun items => (.list items, rest.drop len)
    else
      let lol := p.toNat - 0xf7
      if rest.length < lol then none
      else if (rest.headD 0).toNat = 0 then none
      else
        let len := fromBE (rest.take lol)
        let rest := rest.drop lol
        if len < 56 then none
        else if rest.length < len then none
        else (decodeList fuel (rest.take len)).map fun items => (.list items, rest.drop len)

/-- Decodes a whole list body into its items. -/
def decodeList : Nat → List UInt8 → Option (List Item)
  | 0, _ => none
  | _, [] => some []
  | fuel + 1, input =>
    match decodeItem fuel input with
    | none => none
    | some (x, rest) => (decodeList fuel rest).map (x :: ·)
end

/-- Decodes a complete RLP payload: exactly one item and no trailing bytes. -/
def decode (input : List UInt8) : Option Item :=
  match decodeItem (2 * input.length + 1) input with
  | some (x, []) => some x
  | _ => none

end OxProofs.Rlp
