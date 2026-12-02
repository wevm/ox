# RLP test vectors

The `RLPTests` fixtures from [ethereum/tests](https://github.com/ethereum/tests)
at tag `v17.2` (MIT licensed), vendored verbatim. They are what clients use to
check their RLP codecs, written independently of Ox, and include the invalid
encodings (non-canonical lengths, leading zeros, overflowing lengths, list
boundary errors) a decoder must reject.

`src/core/_test/Rlp.vectors.test.ts` checks that `Rlp.fromBytes` produces every
`out` from its `in` and `Rlp.toHex` decodes it back, and that every invalid
`out` is rejected. In `in`, a string is its UTF-8 bytes, a number or a
`#`-prefixed decimal is its minimal big-endian bytes, and an array is a list.

| File                  | Cases | Upstream path                              |
| --------------------- | ----- | ------------------------------------------ |
| `rlptest.json`        | 28    | `RLPTests/rlptest.json`                    |
| `invalidRLPTest.json` | 26    | `RLPTests/invalidRLPTest.json`             |
| `randomRLPTest.json`  | 1     | `RLPTests/RandomRLPTests/example.json`     |

To refresh them, download the same paths from a newer tag and update the
checksums:

```sh
tag=v17.2
base=https://raw.githubusercontent.com/ethereum/tests/$tag/RLPTests
curl -sSfL $base/rlptest.json -o rlptest.json
curl -sSfL $base/invalidRLPTest.json -o invalidRLPTest.json
curl -sSfL $base/RandomRLPTests/example.json -o randomRLPTest.json
sha256sum *.json
```

## Checksums

```
f90bf5745d21bfa7fbfeabaf5b6d1c66bae10051b1c0a054eecd424d488385d7  invalidRLPTest.json
1000fba8f0b749abb16af29a44ef0ab13b54b5ef35a93088d2c6988c8adfbe7f  randomRLPTest.json
dd11055db749a21d8ee7aae7810ac30d19a89e2c6dadba9967f7bd567ad5fc00  rlptest.json
```
