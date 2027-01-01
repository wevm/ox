---
"ox": patch
---

Fixed `AbiEvent.extractLogs` with `strict: false` assigning the wrong values when an indexed input without a topic came after non-indexed inputs. It read such inputs from the start of the data instead of at their position in the ABI.
