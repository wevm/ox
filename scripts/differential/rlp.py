"""Decodes and encodes RLP with ethereum/execution-specs' `ethereum_rlp`.

Reads one request per line on stdin: `d <hex>` decodes the bytes, `e <json>`
encodes a JSON tree of hex strings and lists. Writes one JSON line per request:
the decoded tree, the encoded hex, or `null` when `ethereum_rlp` raises.
"""

import json
import sys

from ethereum_rlp import rlp


def to_tree(value):
    if isinstance(value, (bytes, bytearray)):
        return "0x" + bytes(value).hex()
    return [to_tree(item) for item in value]


def from_tree(value):
    if isinstance(value, str):
        return bytes.fromhex(value[2:])
    return [from_tree(item) for item in value]


sys.setrecursionlimit(100_000)
out = sys.stdout
for line in sys.stdin:
    kind, payload = line.rstrip("\n").split(" ", 1)
    try:
        if kind == "d":
            result = to_tree(rlp.decode(bytes.fromhex(payload[2:])))
        else:
            result = "0x" + rlp.encode(from_tree(json.loads(payload))).hex()
    except Exception:
        result = None
    out.write(json.dumps(result) + "\n")
