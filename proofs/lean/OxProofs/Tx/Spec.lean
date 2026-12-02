import OxProofs.Tx.BigEndian

/-!
# Transaction envelopes, as specified

Transcribes the transaction formats of

* EIP-155 (replay-protected legacy signing, `v = chainId * 2 + 35 + yParity`),
* EIP-2718 (typed envelope `TransactionType || TransactionPayload`, first byte
  `≥ 0xc0` means a legacy RLP list),
* EIP-2930 (type `0x01`), EIP-1559 (type `0x02`), EIP-4844 (type `0x03`,
  including the EIP-7594 network wrapper), and EIP-7702 (type `0x04`),

cross-checked against `ethereum/execution-specs`
`src/ethereum/forks/osaka/transactions.py` (commit `b6c78524`): the dataclass
field order and field types (`U64`, `U256`, `Uint`, `Address`, `Bytes0 |
Address`, `Bytes32`), `encode_transaction` / `decode_transaction`, the
`signing_hash_*` functions, `chain_id`, and the pre-checks of `recover_sender`.
Decoding follows `ethereum_rlp.decode_to` (`ethereum/ethereum-rlp` commit
`a3cd3db0`): an integer field is a byte string without a leading zero byte
("non-canonical integer"), and a fixed-width unsigned type rejects more bytes
than its width (`FixedUnsigned.from_be_bytes`).

Serialization is expressed with `OxProofs.Rlp.encode` and `OxProofs.Rlp.ofNat`.
-/

namespace OxProofs.Tx

open OxProofs.Rlp

abbrev Bytes := List UInt8

/-- One EIP-2930 access-list entry: `[address, [storageKey, ...]]`
(execution-specs `Access`). -/
structure AccessEntry where
  address : Bytes
  storageKeys : List Bytes
  deriving Repr, DecidableEq, Inhabited

def AccessEntry.item (e : AccessEntry) : Item :=
  .list [.bytes e.address, .list (e.storageKeys.map .bytes)]

def accessListItem (al : List AccessEntry) : Item := .list (al.map AccessEntry.item)

/-- A typed-transaction signature `(y_parity, r, s)`. -/
structure Sig where
  yParity : Nat
  r : Nat
  s : Nat
  deriving Repr, DecidableEq, Inhabited

def Sig.items (s : Sig) : List Item := [ofNat s.yParity, ofNat s.r, ofNat s.s]

/-- A legacy signature `(v, r, s)`. -/
structure LegacySig where
  v : Nat
  r : Nat
  s : Nat
  deriving Repr, DecidableEq, Inhabited

def LegacySig.items (s : LegacySig) : List Item := [ofNat s.v, ofNat s.r, ofNat s.s]

/-- Legacy transaction fields without the signature (execution-specs
`LegacyTransaction`). -/
structure Legacy where
  nonce : Nat
  gasPrice : Nat
  gas : Nat
  to : Bytes
  value : Nat
  data : Bytes
  deriving Repr, DecidableEq, Inhabited

def Legacy.body (t : Legacy) : List Item :=
  [ofNat t.nonce, ofNat t.gasPrice, ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data]

/-- EIP-2930 fields without the signature (`AccessListTransaction`). -/
structure Eip2930 where
  chainId : Nat
  nonce : Nat
  gasPrice : Nat
  gas : Nat
  to : Bytes
  value : Nat
  data : Bytes
  accessList : List AccessEntry
  deriving Repr, DecidableEq, Inhabited

def Eip2930.body (t : Eip2930) : List Item :=
  [ofNat t.chainId, ofNat t.nonce, ofNat t.gasPrice, ofNat t.gas, .bytes t.to,
   ofNat t.value, .bytes t.data, accessListItem t.accessList]

/-- EIP-1559 fields without the signature (`FeeMarketTransaction`). -/
structure Eip1559 where
  chainId : Nat
  nonce : Nat
  maxPriorityFeePerGas : Nat
  maxFeePerGas : Nat
  gas : Nat
  to : Bytes
  value : Nat
  data : Bytes
  accessList : List AccessEntry
  deriving Repr, DecidableEq, Inhabited

def Eip1559.body (t : Eip1559) : List Item :=
  [ofNat t.chainId, ofNat t.nonce, ofNat t.maxPriorityFeePerGas, ofNat t.maxFeePerGas,
   ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data, accessListItem t.accessList]

/-- EIP-4844 fields without the signature (`BlobTransaction`). -/
structure Eip4844 where
  chainId : Nat
  nonce : Nat
  maxPriorityFeePerGas : Nat
  maxFeePerGas : Nat
  gas : Nat
  to : Bytes
  value : Nat
  data : Bytes
  accessList : List AccessEntry
  maxFeePerBlobGas : Nat
  blobVersionedHashes : List Bytes
  deriving Repr, DecidableEq, Inhabited

def Eip4844.body (t : Eip4844) : List Item :=
  [ofNat t.chainId, ofNat t.nonce, ofNat t.maxPriorityFeePerGas, ofNat t.maxFeePerGas,
   ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data, accessListItem t.accessList,
   ofNat t.maxFeePerBlobGas, .list (t.blobVersionedHashes.map .bytes)]

/-- An EIP-7702 authorization tuple
`[chain_id, address, nonce, y_parity, r, s]` (execution-specs
`fork_types.Authorization`: `U256, Address, U64, U8, U256, U256`). -/
structure Authorization where
  chainId : Nat
  address : Bytes
  nonce : Nat
  yParity : Nat
  r : Nat
  s : Nat
  deriving Repr, DecidableEq, Inhabited

def Authorization.item (a : Authorization) : Item :=
  .list [ofNat a.chainId, .bytes a.address, ofNat a.nonce, ofNat a.yParity, ofNat a.r, ofNat a.s]

/-- EIP-7702: the authority signs `keccak(MAGIC || rlp([chain_id, address,
nonce]))` with `MAGIC = 0x05`. This is the keccak input. -/
def Authorization.signingPreimage (a : Authorization) : Bytes :=
  0x05 :: Rlp.encode (.list [ofNat a.chainId, .bytes a.address, ofNat a.nonce])

/-- EIP-7702 fields without the signature (`SetCodeTransaction`). -/
structure Eip7702 where
  chainId : Nat
  nonce : Nat
  maxPriorityFeePerGas : Nat
  maxFeePerGas : Nat
  gas : Nat
  to : Bytes
  value : Nat
  data : Bytes
  accessList : List AccessEntry
  authorizationList : List Authorization
  deriving Repr, DecidableEq, Inhabited

def Eip7702.body (t : Eip7702) : List Item :=
  [ofNat t.chainId, ofNat t.nonce, ofNat t.maxPriorityFeePerGas, ofNat t.maxFeePerGas,
   ofNat t.gas, .bytes t.to, ofNat t.value, .bytes t.data, accessListItem t.accessList,
   .list (t.authorizationList.map Authorization.item)]

/-- A signed transaction as it appears on the wire. -/
inductive Tx where
  | legacy (t : Legacy) (sig : LegacySig)
  | eip2930 (t : Eip2930) (sig : Sig)
  | eip1559 (t : Eip1559) (sig : Sig)
  | eip4844 (t : Eip4844) (sig : Sig)
  | eip7702 (t : Eip7702) (sig : Sig)
  deriving Repr, DecidableEq

/-- The RLP item of a transaction: the legacy list, or the typed payload. -/
def Tx.item : Tx → Item
  | .legacy t s => .list (t.body ++ s.items)
  | .eip2930 t s => .list (t.body ++ s.items)
  | .eip1559 t s => .list (t.body ++ s.items)
  | .eip4844 t s => .list (t.body ++ s.items)
  | .eip7702 t s => .list (t.body ++ s.items)

/-- EIP-2718 `TransactionType` of a typed transaction; `none` for legacy. -/
def Tx.typeByte : Tx → Option UInt8
  | .legacy .. => none
  | .eip2930 .. => some 0x01
  | .eip1559 .. => some 0x02
  | .eip4844 .. => some 0x03
  | .eip7702 .. => some 0x04

/-- The canonical (network-less) encoding: `rlp(tx)` for legacy, and
`TransactionType || rlp(payload)` for typed transactions (EIP-2718;
execution-specs `encode_transaction`). The transaction hash is the keccak of
these bytes (`get_transaction_hash`). -/
def Tx.encode (tx : Tx) : Bytes :=
  match tx.typeByte with
  | none => Rlp.encode tx.item
  | some b => b :: Rlp.encode tx.item

/-- `signing_hash_pre155`: keccak input of a pre-EIP-155 legacy signature. -/
def Legacy.signingPreimagePre155 (t : Legacy) : Bytes := Rlp.encode (.list t.body)

/-- `signing_hash_155`: keccak input of an EIP-155 signature, the six fields
followed by `chainId, 0, 0`. -/
def Legacy.signingPreimage155 (t : Legacy) (chainId : Nat) : Bytes :=
  Rlp.encode (.list (t.body ++ [ofNat chainId, ofNat 0, ofNat 0]))

/-- `signing_hash_2930`. -/
def Eip2930.signingPreimage (t : Eip2930) : Bytes := 0x01 :: Rlp.encode (.list t.body)
/-- `signing_hash_1559`. -/
def Eip1559.signingPreimage (t : Eip1559) : Bytes := 0x02 :: Rlp.encode (.list t.body)
/-- `signing_hash_4844`. -/
def Eip4844.signingPreimage (t : Eip4844) : Bytes := 0x03 :: Rlp.encode (.list t.body)
/-- `signing_hash_7702`. -/
def Eip7702.signingPreimage (t : Eip7702) : Bytes := 0x04 :: Rlp.encode (.list t.body)

/-- EIP-155: `v = chainId * 2 + 35 + yParity`. -/
def v155 (chainId yParity : Nat) : Nat := chainId * 2 + 35 + yParity

/-- execution-specs `chain_id` for a legacy transaction: `some none` for
`v ∈ {27, 28}`, `some (some c)` for an EIP-155 `v` with `c ≤ 2^64 - 1`, and
`none` ("bad v") otherwise. -/
def legacyChainId (v : Nat) : Option (Option Nat) :=
  if v = 27 ∨ v = 28 then some none
  else if v < 35 then none
  else if (v - 35) / 2 > 2 ^ 64 - 1 then none
  else some (some ((v - 35) / 2))

/-- The recovery parity of a legacy `v`, as `recover_sender` computes it. -/
def legacyYParity (v : Nat) : Nat := if v = 27 ∨ v = 28 then v - 27 else (v - 35) % 2

/-- The keccak input a legacy signature commits to, chosen by `v`. -/
def Legacy.signingPreimage (t : Legacy) (v : Nat) : Option Bytes :=
  match legacyChainId v with
  | some none => some t.signingPreimagePre155
  | some (some c) => some (t.signingPreimage155 c)
  | none => none

/-- The secp256k1 group order `n`. -/
def secp256k1n : Nat := 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141

/-- `recover_sender`'s pre-checks (EIP-2 for `s`): `0 < r < n`,
`0 < s ≤ n / 2`. -/
def ValidRS (r s : Nat) : Prop := 0 < r ∧ r < secp256k1n ∧ 0 < s ∧ s ≤ secp256k1n / 2

instance (r s : Nat) : Decidable (ValidRS r s) := by unfold ValidRS; infer_instance

/-- Whether a transaction's signature fields pass `recover_sender`'s checks
before the curve operation: `ValidRS`, `y_parity ∈ {0, 1}` for typed
transactions, and a legacy `v` that `chain_id` accepts. -/
def Tx.SigFieldsValid : Tx → Prop
  | .legacy _ s => ValidRS s.r s.s ∧ (legacyChainId s.v).isSome
  | .eip2930 _ s | .eip1559 _ s | .eip4844 _ s | .eip7702 _ s =>
    ValidRS s.r s.s ∧ s.yParity ≤ 1

instance (tx : Tx) : Decidable tx.SigFieldsValid := by
  cases tx <;> (unfold Tx.SigFieldsValid; infer_instance)

/-! ## Decoding (`ethereum_rlp.decode_to`) -/

/-- An unsigned integer field: a byte string with no leading zero byte, and at
most `maxBytes` bytes when the type is fixed-width (`U64`: 8, `U256`: 32,
`U8`: 1; `Uint`: unbounded). -/
def readUint (maxBytes : Option Nat) : Item → Option Nat
  | .bytes b =>
    if b.head? = some 0 then none
    else match maxBytes with
      | none => some (fromBE b)
      | some k => if b.length ≤ k then some (fromBE b) else none
  | .list _ => none

abbrev readU8 := readUint (some 1)
abbrev readU64 := readUint (some 8)
abbrev readU256 := readUint (some 32)
abbrev readUintAny := readUint none

def readBytes : Item → Option Bytes
  | .bytes b => some b
  | .list _ => none

/-- A fixed-size byte string (`Address`: 20, `Bytes32`/`VersionedHash`: 32). -/
def readFixed (k : Nat) : Item → Option Bytes
  | .bytes b => if b.length = k then some b else none
  | .list _ => none

/-- `to : Bytes0 | Address`. -/
def readTo : Item → Option Bytes
  | .bytes b => if b.length = 0 ∨ b.length = 20 then some b else none
  | .list _ => none

def readBytesList (k : Nat) : Item → Option (List Bytes)
  | .list xs => xs.mapM (readFixed k)
  | .bytes _ => none

def readAccessEntry : Item → Option AccessEntry
  | .list [a, ks] => do
    let address ← readFixed 20 a
    let storageKeys ← readBytesList 32 ks
    pure ⟨address, storageKeys⟩
  | _ => none

def readAccessList : Item → Option (List AccessEntry)
  | .list xs => xs.mapM readAccessEntry
  | .bytes _ => none

def readAuthorization : Item → Option Authorization
  | .list [c, a, n, y, r, s] => do
    let chainId ← readU256 c
    let address ← readFixed 20 a
    let nonce ← readU64 n
    let yParity ← readU8 y
    let r ← readU256 r
    let s ← readU256 s
    pure ⟨chainId, address, nonce, yParity, r, s⟩
  | _ => none

def readAuthorizationList : Item → Option (List Authorization)
  | .list xs => xs.mapM readAuthorization
  | .bytes _ => none

def readSig (y r s : Item) : Option Sig := do
  pure ⟨← readU256 y, ← readU256 r, ← readU256 s⟩

def decodeLegacy : List Item → Option Tx
  | [n, gp, g, to, val, d, v, r, s] => do
    let nonce ← readU256 n
    let gasPrice ← readUintAny gp
    let gas ← readUintAny g
    let to ← readTo to
    let value ← readU256 val
    let data ← readBytes d
    let v ← readU256 v
    let r ← readU256 r
    let s ← readU256 s
    pure (.legacy ⟨nonce, gasPrice, gas, to, value, data⟩ ⟨v, r, s⟩)
  | _ => none

def decode2930 : List Item → Option Tx
  | [c, n, gp, g, to, val, d, al, y, r, s] => do
    let chainId ← readU64 c
    let nonce ← readU256 n
    let gasPrice ← readUintAny gp
    let gas ← readUintAny g
    let to ← readTo to
    let value ← readU256 val
    let data ← readBytes d
    let accessList ← readAccessList al
    let sig ← readSig y r s
    pure (.eip2930 ⟨chainId, nonce, gasPrice, gas, to, value, data, accessList⟩ sig)
  | _ => none

def decode1559 : List Item → Option Tx
  | [c, n, tip, cap, g, to, val, d, al, y, r, s] => do
    let chainId ← readU64 c
    let nonce ← readU256 n
    let tip ← readUintAny tip
    let cap ← readUintAny cap
    let gas ← readUintAny g
    let to ← readTo to
    let value ← readU256 val
    let data ← readBytes d
    let accessList ← readAccessList al
    let sig ← readSig y r s
    pure (.eip1559 ⟨chainId, nonce, tip, cap, gas, to, value, data, accessList⟩ sig)
  | _ => none

def decode4844 : List Item → Option Tx
  | [c, n, tip, cap, g, to, val, d, al, bf, bh, y, r, s] => do
    let chainId ← readU64 c
    let nonce ← readU256 n
    let tip ← readUintAny tip
    let cap ← readUintAny cap
    let gas ← readUintAny g
    let to ← readFixed 20 to
    let value ← readU256 val
    let data ← readBytes d
    let accessList ← readAccessList al
    let blobFee ← readU256 bf
    let hashes ← readBytesList 32 bh
    let sig ← readSig y r s
    pure (.eip4844 ⟨chainId, nonce, tip, cap, gas, to, value, data, accessList, blobFee, hashes⟩ sig)
  | _ => none

def decode7702 : List Item → Option Tx
  | [c, n, tip, cap, g, to, val, d, al, auths, y, r, s] => do
    let chainId ← readU64 c
    let nonce ← readU64 n
    let tip ← readUintAny tip
    let cap ← readUintAny cap
    let gas ← readUintAny g
    let to ← readFixed 20 to
    let value ← readU256 val
    let data ← readBytes d
    let accessList ← readAccessList al
    let auths ← readAuthorizationList auths
    let sig ← readSig y r s
    pure (.eip7702 ⟨chainId, nonce, tip, cap, gas, to, value, data, accessList, auths⟩ sig)
  | _ => none

/-- Decodes an RLP list payload with `f`. -/
def decodeListWith (f : List Item → Option Tx) (bs : Bytes) : Option Tx :=
  match Rlp.decode bs with
  | some (.list items) => f items
  | _ => none

/-- Decodes a raw transaction (EIP-2718): a first byte `≥ 0xc0` is a legacy
RLP list; `0x01` to `0x04` select the typed payload; anything else is
rejected. -/
def decode : Bytes → Option Tx
  | [] => none
  | b :: rest =>
    if 0xc0 ≤ b.toNat then decodeListWith decodeLegacy (b :: rest)
    else if b = 0x01 then decodeListWith decode2930 rest
    else if b = 0x02 then decodeListWith decode1559 rest
    else if b = 0x03 then decodeListWith decode4844 rest
    else if b = 0x04 then decodeListWith decode7702 rest
    else none

/-! ## EIP-4844 network form (EIP-7594 wrapper) -/

/-- The blob sidecar of the EIP-7594 network wrapper. -/
structure Sidecar where
  blobs : List Bytes
  commitments : List Bytes
  cellProofs : List Bytes
  deriving Repr, DecidableEq, Inhabited

/-- `BYTES_PER_BLOB` (EIP-4844). -/
def bytesPerBlob : Nat := 131072
/-- `CELLS_PER_EXT_BLOB` (EIP-7594). -/
def cellsPerExtBlob : Nat := 128

/-- EIP-7594 network form of a blob transaction:
`0x03 || rlp([tx_payload_body, wrapper_version, blobs, commitments,
cell_proofs])` with `wrapper_version = 1`. -/
def encode4844Network (t : Eip4844) (s : Sig) (sc : Sidecar) : Bytes :=
  0x03 :: Rlp.encode (.list [.list (t.body ++ s.items), .bytes [0x01],
    .list (sc.blobs.map .bytes), .list (sc.commitments.map .bytes),
    .list (sc.cellProofs.map .bytes)])

/-- Decodes the EIP-7594 network form and checks its sizes and cardinalities:
48-byte commitments and proofs, `BYTES_PER_BLOB`-byte blobs, one commitment
and one versioned hash per blob, and `CELLS_PER_EXT_BLOB` proofs per blob. The
check `kzg_to_versioned_hash(commitment) = versioned_hash` needs SHA-256 and is
not modelled. -/
def decode4844Network : Bytes → Option (Tx × Sidecar)
  | 0x03 :: rest =>
    match Rlp.decode rest with
    | some (.list [.list body, .bytes [0x01], blobs, comms, proofs]) => do
      let tx ← decode4844 body
      let blobs ← readBytesList bytesPerBlob blobs
      let comms ← readBytesList 48 comms
      let proofs ← readBytesList 48 proofs
      match tx with
      | .eip4844 t _ =>
        if comms.length = blobs.length ∧ t.blobVersionedHashes.length = blobs.length ∧
            proofs.length = cellsPerExtBlob * blobs.length then
          some (tx, ⟨blobs, comms, proofs⟩)
        else none
      | _ => none
    | _ => none
  | _ => none

end OxProofs.Tx
