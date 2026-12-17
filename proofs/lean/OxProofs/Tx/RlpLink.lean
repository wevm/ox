import OxProofs.Rlp.Proofs
import OxProofs.Tx.Proofs

/-!
# Discharging `RlpRoundTrip`

`OxProofs/Rlp/Proofs.lean` proves the RLP round trip
(`OxProofs.Rlp.decode_encode`), so the envelope theorems that took it as a
hypothesis hold outright.
-/

namespace OxProofs.Tx

theorem rlpRoundTrip : RlpRoundTrip := fun _ h => OxProofs.Rlp.decode_encode h

/-- Decoding the canonical encoding of an in-range transaction gives it back. -/
theorem decode_encode_tx {tx : Tx} (hv : tx.Valid) (hwf : OxProofs.Rlp.WF tx.item) :
    decode tx.encode = some tx :=
  OxProofs.Tx.decode_encode rlpRoundTrip hv hwf

/-- Two in-range transactions with the same encoding are equal. -/
theorem encode_tx_injective {a b : Tx} (ha : a.Valid) (hb : b.Valid)
    (hwa : OxProofs.Rlp.WF a.item) (hwb : OxProofs.Rlp.WF b.item) (h : a.encode = b.encode) :
    a = b :=
  OxProofs.Tx.encode_injective rlpRoundTrip ha hb hwa hwb h

/-- EIP-155 replay protection without hypotheses on RLP. -/
theorem legacy155_replay_protection {t₁ t₂ : Legacy} {c₁ c₂ : Nat}
    (hw₁ : OxProofs.Rlp.WF (.list (t₁.body ++ [OxProofs.Rlp.ofNat c₁, OxProofs.Rlp.ofNat 0,
      OxProofs.Rlp.ofNat 0])))
    (hw₂ : OxProofs.Rlp.WF (.list (t₂.body ++ [OxProofs.Rlp.ofNat c₂, OxProofs.Rlp.ofNat 0,
      OxProofs.Rlp.ofNat 0])))
    (h : t₁.signingPreimage155 c₁ = t₂.signingPreimage155 c₂) : t₁ = t₂ ∧ c₁ = c₂ :=
  signingPreimage155_injective rlpRoundTrip hw₁ hw₂ h

/-- EIP-1559 signing payloads determine the transaction, chain ID included. -/
theorem eip1559_replay_protection {t₁ t₂ : Eip1559}
    (hw₁ : OxProofs.Rlp.WF (.list t₁.body)) (hw₂ : OxProofs.Rlp.WF (.list t₂.body))
    (h : t₁.signingPreimage = t₂.signingPreimage) : t₁ = t₂ :=
  eip1559_signingPreimage_injective rlpRoundTrip hw₁ hw₂ h

end OxProofs.Tx
