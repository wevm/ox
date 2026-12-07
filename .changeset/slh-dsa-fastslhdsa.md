---
'ox': patch
---

Added `FastSlhDsa` to `ox/node`, whose `engine()`, `install()`, and `uninstall()` cover all four SLH-DSA modules with the optional [fastslhdsa](https://github.com/gakonst/fastslhdsa) peer dependency, with a `threads` option (a count or `'auto'`) for multi-threaded signing.
