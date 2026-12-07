---
'ox': patch
---

Added optional [fastslhdsa](https://github.com/gakonst/fastslhdsa) support to the `ox/node` SLH-DSA modules, whose `engine()` and `install()` now prefer it over `node:crypto` when the `fastslhdsa` peer dependency is installed, with a `threads` option (a count or `'auto'`) for multi-threaded signing.
