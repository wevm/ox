---
'ox': patch
---

Added `FastSlhDsa` to `ox/node`, whose `engine()` and `install()` back all four SLH-DSA slots with the optional [fastslhdsa](https://github.com/gakonst/fastslhdsa) peer dependency, with a `threads` option (a count or `'auto'`) for multi-threaded signing.
