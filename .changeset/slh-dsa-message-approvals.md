---
'ox': patch
---

Added a `message` option to `AccountOperation.selectApprovals`: SLH-DSA owner approvals for a configurable account message (or, with `userAddress`, a configurable keychain message) verify against the signing bytes derived from the message hash.
