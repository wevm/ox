import Scheme.Spec

open leanSphincs leanSphincs.Spec leanSphincs.Model OracleComp OracleSpec

def keccakF : QueryImpl RandomPermutationOracles Id
  | .inl n => (0 : Fin (n + 1))
  | .inr (.forward x) => Keccak.keccakF1600 x
  | .inr (.inverse y) => y

def run {α : Type} (x : Perm α) : α := Id.run (simulateQ keccakF x)

def nibble (c : Char) : Option UInt8 :=
  if '0' ≤ c ∧ c ≤ '9' then some (c.toNat - '0'.toNat).toUInt8
  else if 'a' ≤ c ∧ c ≤ 'f' then some (c.toNat - 'a'.toNat + 10).toUInt8
  else none

partial def parseHex : List Char → Option Bytes
  | [] => some []
  | a :: b :: rest => do
      let hi ← nibble a
      let lo ← nibble b
      let tail ← parseHex rest
      pure ((hi * 16 + lo) :: tail)
  | _ => none

def toHex (x : Bytes) : String :=
  String.join (x.map fun b ↦
    let s := (Nat.toDigits 16 b.toNat).asString
    if s.length = 1 then "0" ++ s else s)

def hexArg (s : String) : IO Bytes :=
  match parseHex s.toList with
  | some x => pure x
  | none => throw (IO.userError s!"bad hex: {s}")

/-- One request per line: `keygen <seed> <b>`, `sign <seed> <b> <message>`,
`verify <pk> <message> <signature>`. The signer keeps the last key it built. -/
partial def loop (stdin : IO.FS.Stream) (stdout : IO.FS.Stream)
    (cache : Option (Bytes × Nat × Bytes × SecretKey)) : IO Unit := do
  let line ← stdin.getLine
  if line.isEmpty then return
  let key (seed : Bytes) (b : Nat) : IO (Bytes × SecretKey) := do
    match cache with
    | some (s, b', pk, sk) => if s == seed ∧ b' == b then return (pk, sk) else return run (keygen seed b)
    | none => return run (keygen seed b)
  match (line.trimAscii.toString.splitOn " ") with
  | ["keygen", seed, b] =>
      let seed ← hexArg seed
      let b := b.toNat!
      let (pk, sk) ← key seed b
      stdout.putStrLn (toHex pk); stdout.flush
      loop stdin stdout (some (seed, b, pk, sk))
  | ["sign", seed, b, m] =>
      let seed ← hexArg seed
      let b := b.toNat!
      let (pk, sk) ← key seed b
      let m ← hexArg m
      match run (sign sk m) with
      | some sig => stdout.putStrLn (toHex sig)
      | none => stdout.putStrLn "none"
      stdout.flush
      loop stdin stdout (some (seed, b, pk, sk))
  | ["verify", pk, m, sig] =>
      let ok := run (verify (← hexArg pk) (← hexArg m) (← hexArg sig))
      stdout.putStrLn (if ok then "true" else "false"); stdout.flush
      loop stdin stdout cache
  | _ => throw (IO.userError s!"bad request: {line}")

def main : IO Unit := do
  loop (← IO.getStdin) (← IO.getStdout) none
