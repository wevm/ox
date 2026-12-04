import OxProofs
import OxProofs.LeanSphincs.Vectors

/-!
Writes the model-generated conformance vectors. Each entry is a file name under
`test/vectors/lean/` and the JSON lines the Lean model computed for it; vitest
suites named `*.lean.vectors.test.ts` check Ox against them.

Run from `proofs/lean` with `lake exe vectors`.
-/

open OxProofs

def files : List (String × List Json) := [
  Rlp.Vectors.file,
  ("tx-envelope.json", Tx.Vectors.txEnvelopeVectors),
  ("authorization.json", Tx.Vectors.authorizationVectors),
  ("signature.json", Tx.Vectors.signatureVectors),
  ("keccak256.json", Keccak.vectors),
  ("hex.json", Primitives.hexVectors),
  ("base64.json", Primitives.base64Vectors),
  ("base58.json", Primitives.base58Vectors),
  ("value.json", Primitives.valueVectors),
  Abi.Vectors.file,
  Abi.Vectors.packedFile,
  Abi.Vectors.signaturesFile,
  TypedData.Vectors.file,
  Erc6492.Vectors.file,
  Erc8010.Vectors.file
]

def main : IO Unit := do
  let dir : System.FilePath := ".." / ".." / "test" / "vectors" / "lean"
  IO.FS.createDirAll dir
  let evm ← IO.FS.lines (".." / ".." / "test" / "vectors" / "lean-sphincs" / "evm.json")
  for (name, lines) in files ++ [LeanSphincs.Vectors.file evm.toList] do
    IO.FS.writeFile (dir / name) (Json.renderLines lines)
    IO.println s!"wrote {name} ({lines.length} vectors)"
