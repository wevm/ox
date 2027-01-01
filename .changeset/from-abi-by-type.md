---
"ox": patch
---

Fixed `AbiFunction.fromAbi`, `AbiEvent.fromAbi`, and `AbiError.fromAbi` throwing `AbiItem.NotFoundError` when an item of another type with the same name came first in the ABI, such as an event and a function both named `Foo`.
