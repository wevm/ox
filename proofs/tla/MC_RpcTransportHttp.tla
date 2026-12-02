------------------------ MODULE MC_RpcTransportHttp ------------------------
(* TLC wrapper. Requests and transports are interchangeable model values,  *)
(* so `Symmetry` merges states that differ only by renaming them. The id   *)
(* source sets are operators because TLC's .cfg syntax has no negative     *)
(* integers.                                                               *)
EXTENDS RpcTransportHttp, TLC

Symmetry == Permutations(Req) \cup Permutations(Transports)

\* Every call takes its id from the transport counter.
CounterIds == {Counter}
\* Calls may also pass a caller-built request with explicit id 0 (fast path,
\* or a request from `RpcRequest.createStore()` / `createStore({ id: 0 })`).
MixedIds == {Counter, 0}
=============================================================================
