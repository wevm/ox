-------------------------- MODULE RpcTransportHttp --------------------------
(***************************************************************************)
(* Concurrent `request` calls on Ox's HTTP JSON-RPC transport, under       *)
(* JavaScript event-loop semantics, against a hostile JSON-RPC node.       *)
(*                                                                         *)
(* Code modelled (read it next to this file):                              *)
(*   src/core/internal/rpcTransport.ts  create: id counter, fast path for  *)
(*       caller-built `{ jsonrpc: '2.0', id: number }` requests,           *)
(*       RpcResponse.parse                                                 *)
(*   src/core/RpcTransport.ts           fromHttp: one fetch per request,   *)
(*       body read inside the timeout, status/JSON checks, and the         *)
(*       response-id check (ResponseIdMismatchError)                       *)
(*   src/core/internal/promise.ts       withTimeout: setTimeout, abort,    *)
(*       resolve/reject, `if (timedOut) return`, `finally clearTimeout`    *)
(*                                                                         *)
(* JavaScript semantics modelled explicitly:                               *)
(*   - `mq` is the microtask queue. Every macrotask (a caller's call, a    *)
(*     network event, a timer) is enabled only when `mq` is empty, i.e.    *)
(*     the queue is drained fully before the next macrotask.               *)
(*   - Timers are macrotasks armed by setTimeout and disarmed by           *)
(*     clearTimeout (`armed`).                                             *)
(*   - Promises settle once: resolve/reject on a settled promise is a      *)
(*     no-op (`outer` is withTimeout's promise, `settled` the promise      *)
(*     returned by `request`). `callbacks` counts how often the caller's   *)
(*     then/catch handler ran, which is what a caller observes.            *)
(*   - `fetch` and `response.text()` settle by external events chosen by   *)
(*     the node (no fairness: the node may never answer). An aborted       *)
(*     signal lets them reject with AbortError, but a fetchFn may ignore   *)
(*     the signal, so this is not forced either.                           *)
(*                                                                         *)
(* Abstractions: the exact number of microtask hops between steps is      *)
(* collapsed (requests share no state after their id is drawn, so hop      *)
(* counts cannot change an outcome); time is abstracted, so any armed      *)
(* timer may fire next (an over-approximation of FIFO timers);             *)
(* `fetchOptions` is a static object (no `await fetchOptions(...)`), no    *)
(* external caller signal; a body is one of a few equivalence classes.    *)
(***************************************************************************)
EXTENDS Integers, Sequences, FiniteSets

CONSTANTS
  \* @type: Set(REQ);
  Req,
  \* @type: Set(TR);
  Transports,
  \* Where a call takes its JSON-RPC id from: `Counter` (the transport's own
  \* counter) or an explicit id n >= 0 (a caller-built request on the fast
  \* path, e.g. from `RpcRequest.createStore({ id })`).
  \* @type: Set(Int);
  Sources,
  \* `timeout > 0` (TRUE) or `timeout: 0` (FALSE, withTimeout's fast path).
  \* @type: Bool;
  TimeoutEnabled,
  \* "none", or a deliberately broken variant used to show that each
  \* property is not vacuous: "noIdCheck" (Ox before the response-id check),
  \* "noOneShot", "noClearTimeout", "noTimedOutGuard".
  \* @type: Str;
  Bug

Counter == -1
NullId == -2   \* JSON `"id": null`
NoId == -3     \* not yet assigned / no id in the body

ASSUME Bug \in {"none", "noIdCheck", "noOneShot", "noClearTimeout", "noTimedOutGuard"}

VARIABLES
  \* @type: REQ -> Int;
  src,       \* id source per call (fixed at Init)
  \* @type: REQ -> TR;
  tr,        \* transport per call (fixed at Init)
  \* @type: TR -> Int;
  counter,   \* `let id = 0` in create
  \* @type: REQ -> Str;
  pc,        \* where withTimeout's `fn` is
  \* @type: REQ -> Int;
  reqId,     \* JSON-RPC id sent in the request body
  \* @type: REQ -> Bool;
  armed,     \* setTimeout armed and not cleared or fired
  \* @type: REQ -> Bool;
  timedOut,  \* withTimeout's `timedOut` flag
  \* @type: REQ -> Bool;
  aborted,   \* AbortController aborted
  \* @type: REQ -> Int;
  status,    \* HTTP status, 0 before headers
  \* @type: REQ -> { shape: Str, id: Int, kind: Str };
  body,      \* response body, as an equivalence class
  \* @type: REQ -> Str;
  outer,     \* withTimeout's promise: "pending" | "resolved" | "rejected"
  \* @type: REQ -> Str;
  outerErr,
  \* @type: REQ -> Str;
  settled,   \* request's promise: "pending" | "ok" | "err"
  \* @type: REQ -> { cls: Str, exch: REQ, id: Int };
  result,    \* what the caller observed
  \* @type: REQ -> Int;
  callbacks, \* times the caller's then/catch handler ran
  \* @type: Seq({ kind: Str, r: REQ, err: Str, id: Int });
  mq         \* microtask queue

vars == <<src, tr, counter, pc, reqId, armed, timedOut, aborted, status, body,
          outer, outerErr, settled, result, callbacks, mq>>

PcVals == {"idle", "fetching", "gotHeaders", "reading", "read", "failed"}
NoBody == [shape |-> "none", id |-> NoId, kind |-> "none"]
Empty == [shape |-> "empty", id |-> NoId, kind |-> "none"]           \* ''
Malformed == [shape |-> "malformed", id |-> NoId, kind |-> "none"]   \* 'bad'
NotRpc == [shape |-> "notRpc", id |-> NoId, kind |-> "none"]         \* '{}'
Rpc(i, k) == [shape |-> "rpc", id |-> i, kind |-> k]                \* {"id":i,...}
\* Ids stay below MaxId (a literal so that Apalache sees a constant range).
MaxId == 8
IdVals == (0..MaxId) \cup {NoId, NullId}
ASSUME \A s \in Sources : s = Counter \/ s \in 0..MaxId
ASSUME Cardinality(Req) <= MaxId
Classes == {"ok", "Timeout", "Network", "Http", "Malformed", "Parse", "Rpc", "IdMismatch"}

\* @type: (Str, REQ, Str, Int) => { kind: Str, r: REQ, err: Str, id: Int };
Mt(k, r, e, i) == [kind |-> k, r |-> r, err |-> e, id |-> i]

Issued == {r \in Req : pc[r] /= "idle"}
InFlight == {r \in Issued : settled[r] = "pending"}

\* Response bodies the node may send: anything, including the id of any
\* issued request (its own, another one's = mislabeled or duplicate) or null.
Bodies == {Empty, Malformed, NotRpc} \cup
          {Rpc(i, k) : i \in {reqId[s] : s \in Issued} \cup {NullId},
                       k \in {"result", "error"}}

Init ==
  /\ src \in [Req -> Sources]
  /\ tr \in [Req -> Transports]
  /\ counter = [t \in Transports |-> 0]
  /\ pc = [r \in Req |-> "idle"]
  /\ reqId = [r \in Req |-> NoId]
  /\ armed = [r \in Req |-> FALSE]
  /\ timedOut = [r \in Req |-> FALSE]
  /\ aborted = [r \in Req |-> FALSE]
  /\ status = [r \in Req |-> 0]
  /\ body = [r \in Req |-> NoBody]
  /\ outer = [r \in Req |-> "pending"]
  /\ outerErr = [r \in Req |-> "none"]
  /\ settled = [r \in Req |-> "pending"]
  /\ result = [r \in Req |-> [cls |-> "none", exch |-> r, id |-> NoId]]
  /\ callbacks = [r \in Req |-> 0]
  /\ mq = <<>>

Macro == mq = <<>>

(* Promise settlement. `pending` is the one-shot guard. *)
\* @type: (Str) => Bool;
CanSettle(s) == s = "pending" \/ Bug = "noOneShot"

(* `transport.request(...)`: synchronously draws the id, arms the timer,  *)
(* and calls fetchFn, which returns a pending promise.                    *)
Call(r) ==
  /\ Macro
  /\ pc[r] = "idle"
  /\ IF src[r] = Counter
       THEN /\ reqId' = [reqId EXCEPT ![r] = counter[tr[r]]]
            /\ counter' = [counter EXCEPT ![tr[r]] = @ + 1]
       ELSE /\ reqId' = [reqId EXCEPT ![r] = src[r]]
            /\ UNCHANGED counter
  /\ pc' = [pc EXCEPT ![r] = "fetching"]
  /\ armed' = [armed EXCEPT ![r] = TimeoutEnabled]
  /\ UNCHANGED <<src, tr, timedOut, aborted, status, body, outer, outerErr,
                 settled, result, callbacks, mq>>

(* Network: response headers arrive; `await fetchFn(...)` continues.      *)
FetchResolve(r) ==
  /\ Macro
  /\ pc[r] = "fetching"
  /\ \E s \in {200, 500} : status' = [status EXCEPT ![r] = s]
  /\ pc' = [pc EXCEPT ![r] = "gotHeaders"]
  /\ mq' = <<Mt("afterFetch", r, "none", NoId)>>
  /\ UNCHANGED <<src, tr, counter, reqId, armed, timedOut, aborted, body,
                 outer, outerErr, settled, result, callbacks>>

\* @type: (REQ) => Str;
RejectReason(r) == IF aborted[r] THEN "AbortError" ELSE "Network"

(* Network error, or the fetch honouring an aborted signal.               *)
FetchReject(r) ==
  /\ Macro
  /\ pc[r] = "fetching"
  /\ pc' = [pc EXCEPT ![r] = "failed"]
  /\ mq' = <<Mt("fnReject", r, RejectReason(r), NoId)>>
  /\ UNCHANGED <<src, tr, counter, reqId, armed, timedOut, aborted, status,
                 body, outer, outerErr, settled, result, callbacks>>

(* Network: the body arrives; `await response.text()` continues.          *)
TextResolve(r) ==
  /\ Macro
  /\ pc[r] = "reading"
  /\ \E b \in Bodies : body' = [body EXCEPT ![r] = b]
  /\ pc' = [pc EXCEPT ![r] = "read"]
  /\ mq' = <<Mt("fnResolve", r, "none", NoId)>>
  /\ UNCHANGED <<src, tr, counter, reqId, armed, timedOut, aborted, status,
                 outer, outerErr, settled, result, callbacks>>

(* The body stream errors, or honours an aborted signal.                  *)
TextReject(r) ==
  /\ Macro
  /\ pc[r] = "reading"
  /\ pc' = [pc EXCEPT ![r] = "failed"]
  /\ mq' = <<Mt("fnReject", r, RejectReason(r), NoId)>>
  /\ UNCHANGED <<src, tr, counter, reqId, armed, timedOut, aborted, status,
                 body, outer, outerErr, settled, result, callbacks>>

(* withTimeout's setTimeout callback: timedOut = true; abort(); reject(). *)
Timer(r) ==
  /\ Macro
  /\ armed[r]
  /\ armed' = [armed EXCEPT ![r] = FALSE]
  /\ timedOut' = [timedOut EXCEPT ![r] = TRUE]
  /\ aborted' = [aborted EXCEPT ![r] = TRUE]
  /\ IF CanSettle(outer[r])
       THEN /\ outer' = [outer EXCEPT ![r] = "rejected"]
            /\ outerErr' = [outerErr EXCEPT ![r] = "Timeout"]
            /\ mq' = <<Mt("outerSettled", r, "none", NoId)>>
       ELSE UNCHANGED <<outer, outerErr, mq>>
  /\ UNCHANGED <<src, tr, counter, pc, reqId, status, body, settled, result,
                 callbacks>>

(* Microtask: after `await fetchFn(...)`, call `response.text()`.         *)
AfterFetch(r) ==
  /\ pc' = [pc EXCEPT ![r] = "reading"]
  /\ mq' = Tail(mq)
  /\ UNCHANGED <<src, tr, counter, reqId, armed, timedOut, aborted, status,
                 body, outer, outerErr, settled, result, callbacks>>

ClearTimeout(r) ==
  armed' = [armed EXCEPT ![r] = IF Bug = "noClearTimeout" THEN @ ELSE FALSE]

(* Microtask: `resolve(await fn(...))` then `finally clearTimeout`.       *)
(* With `timeout: 0` the fn promise is returned directly.                 *)
FnResolve(r) ==
  /\ IF CanSettle(outer[r])
       THEN /\ outer' = [outer EXCEPT ![r] = "resolved"]
            /\ mq' = Append(Tail(mq), Mt("outerSettled", r, "none", NoId))
       ELSE /\ mq' = Tail(mq)
            /\ UNCHANGED outer
  /\ ClearTimeout(r)
  /\ UNCHANGED <<src, tr, counter, pc, reqId, timedOut, aborted, status, body,
                 outerErr, settled, result, callbacks>>

(* Microtask: `catch (err) { if (timedOut) return; reject(...) }` and     *)
(* `finally clearTimeout`. AbortError becomes TimeoutError.               *)
FnReject(r, e) ==
  /\ IF CanSettle(outer[r])
        /\ (~TimeoutEnabled \/ ~timedOut[r] \/ Bug = "noTimedOutGuard")
       THEN /\ outer' = [outer EXCEPT ![r] = "rejected"]
            /\ outerErr' = [outerErr EXCEPT ![r] =
                 IF TimeoutEnabled /\ e = "AbortError" THEN "Timeout" ELSE e]
            /\ mq' = Append(Tail(mq), Mt("outerSettled", r, "none", NoId))
       ELSE /\ mq' = Tail(mq)
            /\ UNCHANGED <<outer, outerErr>>
  /\ ClearTimeout(r)
  /\ UNCHANGED <<src, tr, counter, pc, reqId, timedOut, aborted, status, body,
                 settled, result, callbacks>>

(* What fromHttp then create/RpcResponse.parse make of a resolved         *)
(* exchange, in code order: empty/non-JSON body, HTTP status, response-id *)
(* check (fromHttp), then RpcResponse.parse.                              *)
\* @type: (REQ) => Str;
Outcome(r) ==
  LET b == body[r] IN
  IF b.shape \in {"empty", "malformed"}
    THEN IF status[r] = 200 THEN "Malformed" ELSE "Http"
  ELSE IF status[r] /= 200 THEN "Http"
  ELSE IF Bug /= "noIdCheck" /\ b.shape = "rpc" /\ b.id /= reqId[r]
          /\ ~(b.id = NullId /\ b.kind = "error")
    THEN "IdMismatch"
  ELSE IF b.shape = "notRpc" THEN "Parse"
  ELSE IF b.kind = "error" THEN "Rpc"
  ELSE "ok"

(* Microtask: fromHttp/create continue after `await withTimeout(...)`.    *)
OuterSettled(r) ==
  /\ mq' = Append(Tail(mq),
       IF outer[r] = "rejected"
         THEN Mt("settle", r, outerErr[r], NoId)
         ELSE Mt("settle", r, Outcome(r), body[r].id))
  /\ UNCHANGED <<src, tr, counter, pc, reqId, armed, timedOut, aborted, status,
                 body, outer, outerErr, settled, result, callbacks>>

(* Microtask: the promise returned by `request` settles; the caller's     *)
(* handler runs.                                                          *)
Settle(r, cls, i) ==
  /\ IF CanSettle(settled[r])
       THEN /\ settled' = [settled EXCEPT ![r] = IF cls = "ok" THEN "ok" ELSE "err"]
            /\ result' = [result EXCEPT ![r] = [cls |-> cls, exch |-> r, id |-> i]]
            /\ callbacks' = [callbacks EXCEPT ![r] = @ + 1]
       ELSE UNCHANGED <<settled, result, callbacks>>
  /\ mq' = Tail(mq)
  /\ UNCHANGED <<src, tr, counter, pc, reqId, armed, timedOut, aborted, status,
                 body, outer, outerErr>>

Micro ==
  /\ mq /= <<>>
  /\ LET m == Head(mq) IN
       CASE m.kind = "afterFetch" -> AfterFetch(m.r)
         [] m.kind = "fnResolve" -> FnResolve(m.r)
         [] m.kind = "fnReject" -> FnReject(m.r, m.err)
         [] m.kind = "outerSettled" -> OuterSettled(m.r)
         [] m.kind = "settle" -> Settle(m.r, m.err, m.id)

Next ==
  \/ Micro
  \/ \E r \in Req :
       \/ Call(r)
       \/ FetchResolve(r)
       \/ FetchReject(r)
       \/ TextResolve(r)
       \/ TextReject(r)
       \/ Timer(r)

Fairness == WF_vars(Micro) /\ \A r \in Req : WF_vars(Timer(r))

Spec == Init /\ [][Next]_vars /\ Fairness

MtVals == [kind : {"afterFetch", "fnResolve", "fnReject", "outerSettled", "settle"},
           r : Req, err : Classes \cup {"none", "AbortError"}, id : IdVals]

TypeOK ==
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
  /\ \A i \in DOMAIN mq : mq[i] \in MtVals

(* Each request's promise settles at most once, as the caller sees it.    *)
AtMostOnce == \A r \in Req : callbacks[r] <= 1

(* A request resolves only with the response of its own HTTP exchange,    *)
(* and that response's JSON-RPC id equals the request's id (JSON-RPC 2.0  *)
(* §5: "id ... MUST be the same as the value of the id member in the      *)
(* Request Object").                                                      *)
NoCrossedResponse ==
  \A r \in Req : settled[r] = "ok" => result[r].exch = r /\ result[r].id = reqId[r]

(* The outcome class matches what the node and the timer did.             *)
ResultSound ==
  \A r \in Req :
    LET c == result[r].cls IN
    /\ settled[r] = "ok" =>
         /\ status[r] = 200 /\ body[r] = Rpc(reqId[r], "result")
    /\ settled[r] = "err" =>
         /\ c = "Timeout" => timedOut[r]
         /\ c = "Http" => status[r] = 500
         /\ c = "Malformed" => status[r] = 200 /\ body[r] \in {Empty, Malformed}
         /\ c = "Parse" => status[r] = 200 /\ body[r] = NotRpc
         /\ c = "IdMismatch" => status[r] = 200 /\ body[r].id /= reqId[r]
         /\ c = "Rpc" => status[r] = 200 /\ body[r].kind = "error"
                         /\ body[r].id \in {reqId[r], NullId}
         /\ c = "Network" => ~aborted[r] \/ ~TimeoutEnabled

(* Once a request has settled and the microtasks drained, its timer is    *)
(* not left armed (it was cleared or it fired).                           *)
NoStrayTimer == \A r \in Req : (settled[r] /= "pending" /\ mq = <<>>) => ~armed[r]

(* No two in-flight requests carry the same JSON-RPC id.                  *)
IdsUniqueInFlight ==
  \A r, s \in InFlight : r /= s => reqId[r] /= reqId[s]

(* Every issued request eventually settles (needs timeout > 0).           *)
Settles == \A r \in Req : (pc[r] /= "idle") ~> (settled[r] /= "pending")

=============================================================================
