---
'ox': patch
---

`RpcTransport.fromHttp` rejected a JSON-RPC response whose `id` did not match the request `id` (except `id: null` on an error response) with `RpcTransport.ResponseIdMismatchError`, instead of resolving with another request's result.
