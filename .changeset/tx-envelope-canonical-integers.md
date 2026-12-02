---
'ox': patch
---

`TxEnvelope*.deserialize` rejected integer fields with a leading zero byte, `uint256` fields longer than 32 bytes (`uint64` for the EIP-7702 and authorization `nonce`), integer fields given as RLP lists, and access-list entries that are not `[address, storageKeys]` pairs, as the execution specs do, instead of decoding them to a transaction whose serialization and hash differ from the input.
