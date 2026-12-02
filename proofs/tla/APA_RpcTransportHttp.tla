------------------------ MODULE APA_RpcTransportHttp -----------------------
(***************************************************************************)
(* Apalache wrapper: an inductive invariant for the settlement and id      *)
(* properties of RpcTransportHttp, for 3 calls on one transport with       *)
(* counter ids, timeout > 0, and the fixed code (Bug = "none").            *)
(*                                                                         *)
(*   Init => IndInv:          apalache-mc check --cinit=ConstInit          *)
(*                              --init=Init --inv=IndInv --length=0        *)
(*   IndInv /\ Next => IndInv': apalache-mc check --cinit=ConstInit        *)
(*                              --init=IndInit --inv=IndInv --length=1     *)
(*   IndInv => properties:    apalache-mc check --cinit=ConstInit          *)
(*                              --init=IndInit --inv=Safety --length=0     *)
(*                                                                         *)
(* IndInit is IndInv with the microtask queue drawn by Gen. IndInv bounds  *)
(* the queue to 3 entries per request, so Gen(3 * |Req|) covers every     *)
(* state that satisfies IndInv: the proof is unbounded in behaviour length *)
(* though bounded in |Req|.                                                *)
(***************************************************************************)
EXTENDS RpcTransportHttp, Apalache

\* @type: (Str) => Bool;
ConstInitWith(bug) ==
  /\ Req = {"r1_OF_REQ", "r2_OF_REQ", "r3_OF_REQ"}
  /\ Transports = {"t1_OF_TR"}
  /\ Sources = {Counter}
  /\ TimeoutEnabled = TRUE
  /\ Bug = bug

ConstInit == ConstInitWith("none")

\* Non-vacuity: the same step check with a broken model must fail.
ConstInitNoIdCheck == ConstInitWith("noIdCheck")
ConstInitNoOneShot == ConstInitWith("noOneShot")

\* @type: (REQ, Str) => Int;
Cnt(r, k) == Cardinality({i \in DOMAIN mq : mq[i].kind = k /\ mq[i].r = r})

\* @type: (Bool) => Int;
B2I(b) == IF b THEN 1 ELSE 0

Safety == AtMostOnce /\ NoCrossedResponse /\ IdsUniqueInFlight

IndInv ==
  /\ TypeOK
  /\ Safety
  /\ \A r \in Req :
       \* Not yet called: nothing has happened for r.
       /\ pc[r] = "idle" =>
            /\ reqId[r] = NoId /\ ~armed[r] /\ ~timedOut[r] /\ ~aborted[r]
            /\ outer[r] = "pending" /\ settled[r] = "pending"
            /\ \A i \in DOMAIN mq : mq[i].r /= r
       \* Ids drawn from the single transport's counter are distinct and
       \* below the counter.
       /\ pc[r] /= "idle" => reqId[r] \in 0..(counter[tr[r]] - 1)
       /\ counter[tr[r]] = Cardinality(Issued)
       \* The microtask queue holds at most one entry of each stage per
       \* request, tied to where fn is.
       /\ Cnt(r, "afterFetch") = B2I(pc[r] = "gotHeaders")
       /\ Cnt(r, "fnResolve") <= B2I(pc[r] = "read")
       /\ Cnt(r, "fnReject") <= B2I(pc[r] = "failed")
       \* One settlement token: withTimeout's promise settled at most once,
       \* and its settlement flows to exactly one caller callback.
       /\ Cnt(r, "outerSettled") + Cnt(r, "settle") + B2I(settled[r] /= "pending")
            = B2I(outer[r] /= "pending")
       /\ callbacks[r] = B2I(settled[r] /= "pending")
       /\ timedOut[r] => outer[r] /= "pending" /\ ~armed[r]
       \* A rejection carries an error class, never the success class.
       /\ outerErr[r] /= "ok"
       /\ outer[r] = "rejected" => outerErr[r] \in Classes
       \* Only a fully read exchange resolves withTimeout's promise.
       /\ pc[r] \in {"gotHeaders", "reading", "read"} => status[r] \in {200, 500}
       /\ pc[r] = "read" => body[r].shape /= "none"
       /\ outer[r] = "resolved" => pc[r] = "read"
  /\ \A r, s \in Issued : r /= s => reqId[r] /= reqId[s]
  /\ \A i \in DOMAIN mq :
       /\ mq[i].kind = "settle" /\ mq[i].err = "ok" => mq[i].id = reqId[mq[i].r]
       /\ mq[i].kind = "fnReject" => mq[i].err \in {"Network", "AbortError"}
       /\ mq[i].kind = "settle" => mq[i].err \in Classes
  /\ Len(mq) <= 3 * Cardinality(Req)

IndInit ==
  /\ src \in [Req -> Sources]
  /\ tr \in [Req -> Transports]
  /\ counter \in [Transports -> 0..MaxId]
  /\ pc \in [Req -> PcVals]
  /\ reqId \in [Req -> IdVals]
  /\ armed \in [Req -> BOOLEAN]
  /\ timedOut \in [Req -> BOOLEAN]
  /\ aborted \in [Req -> BOOLEAN]
  /\ status \in [Req -> {0, 200, 500}]
  /\ body \in [Req -> [shape : {"none", "empty", "malformed", "notRpc", "rpc"},
                       id : IdVals, kind : {"none", "result", "error"}]]
  /\ outer \in [Req -> {"pending", "resolved", "rejected"}]
  /\ outerErr \in [Req -> Classes \cup {"none"}]
  /\ settled \in [Req -> {"pending", "ok", "err"}]
  /\ result \in [Req -> [cls : Classes \cup {"none"}, exch : Req, id : IdVals]]
  /\ callbacks \in [Req -> 0..2]
  /\ mq = Gen(9)
  /\ IndInv
=============================================================================
