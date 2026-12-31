---
"ox": patch
---

Fixed `Json.stringify` calling the replacer without the holder object as `this`, which `JSON.stringify` passes and the replacer type declares.
