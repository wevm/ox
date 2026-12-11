---
"ox": patch
---

Fixed `Siwe.parseMessage` to parse only RFC 3339 date-times, and `Siwe.validateMessage` to return `false` when the message `uri` or a resource is not an RFC 3986 URI, or when `issuedAt`, `expirationTime`, `notBefore`, or `time` is not a valid date.
