---
"ox": patch
---

Fixed `Siwe.validateMessage` to return `false` when the message `uri` or a resource is not an RFC 3986 URI, or when `issuedAt` is not a valid date.
