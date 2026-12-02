---------------------- MODULE RpcTransportHttpTraces ----------------------
(***************************************************************************)
(* Trace generator for RpcTransportHttp. Same actions, plus a history     *)
(* `log` of macrotask events (microtasks are deterministic, so the real   *)
(* transport reproduces them by itself) and a `Stop` step that may end a  *)
(* behaviour whenever every call was made and the microtasks drained:     *)
(* events that have not happened by then never happen (a node that never  *)
(* answers, a timer that has not fired yet). Run with `-simulate`: at each *)
(* stopped state the invariant                                             *)
(* `Emit` prints one JSON line (a TLA+ string literal, which is also a     *)
(* JSON string literal) holding the events and the model's outcome per     *)
(* request. gen-traces.sh collects the lines into                          *)
(* test/vectors/tla/rpc-transport-traces.json.                             *)
(***************************************************************************)
EXTENDS RpcTransportHttp, TLC

VARIABLES
  log,     \* macrotask events so far
  stopped

tvars == <<vars, log, stopped>>

Ev(e, r, s, b) == [ev |-> e, r |-> r, status |-> s, body |-> b]

TInit == Init /\ log = <<>> /\ stopped = FALSE


TNext ==
  /\ ~stopped
  /\ \/ Micro /\ UNCHANGED <<log, stopped>>
     \/ mq = <<>> /\ \A r \in Req : pc[r] /= "idle"
        /\ stopped' = TRUE /\ UNCHANGED <<vars, log>>
     \/ \E r \in Req :
          /\ \/ Call(r) /\ log' = Append(log, Ev("call", r, 0, NoBody))
             \/ FetchResolve(r) /\ log' = Append(log, Ev("fetchResolve", r, status'[r], NoBody))
             \/ FetchReject(r) /\ log' = Append(log, Ev(IF aborted[r] THEN "fetchAbort" ELSE "fetchReject", r, 0, NoBody))
             \/ TextResolve(r) /\ log' = Append(log, Ev("textResolve", r, 0, body'[r]))
             \/ TextReject(r) /\ log' = Append(log, Ev(IF aborted[r] THEN "textAbort" ELSE "textReject", r, 0, NoBody))
             \/ Timer(r) /\ log' = Append(log, Ev("timer", r, 0, NoBody))
          /\ UNCHANGED stopped

Q(s) == "\"" \o s \o "\""
N(n) == ToString(n)
B(b) == IF b THEN "true" ELSE "false"

RECURSIVE Join(_, _)
Join(seq, sep) ==
  IF seq = <<>> THEN ""
  ELSE IF Len(seq) = 1 THEN Head(seq)
  ELSE Head(seq) \o sep \o Join(Tail(seq), sep)

MapSeq(seq, F(_)) == [i \in DOMAIN seq |-> F(seq[i])]

ReqSeq == LET RECURSIVE S(_)
              S(set) == IF set = {} THEN <<>>
                        ELSE LET x == CHOOSE x \in set : TRUE IN <<x>> \o S(set \ {x})
          IN S(Req)

BodyJson(b) == "{" \o Join(<<Q("shape") \o ":" \o Q(b.shape), Q("id") \o ":" \o N(b.id),
                             Q("kind") \o ":" \o Q(b.kind)>>, ",") \o "}"

EvJson(e) ==
  "{" \o Join(<<Q("ev") \o ":" \o Q(e.ev), Q("r") \o ":" \o Q(ToString(e.r))>>
              \o (IF e.ev = "fetchResolve" THEN <<Q("status") \o ":" \o N(e.status)>> ELSE <<>>)
              \o (IF e.ev = "textResolve" THEN <<Q("body") \o ":" \o BodyJson(e.body)>> ELSE <<>>), ",") \o "}"

ReqJson(r) ==
  "{" \o Join(<<Q("r") \o ":" \o Q(ToString(r)),
               Q("source") \o ":" \o N(src[r]),
               Q("transport") \o ":" \o Q(ToString(tr[r])),
               Q("id") \o ":" \o N(reqId[r]),
               Q("outcome") \o ":" \o Q(IF settled[r] = "pending" THEN "pending" ELSE result[r].cls),
               Q("resultId") \o ":" \o N(result[r].id),
               Q("callbacks") \o ":" \o N(callbacks[r]),
               Q("armed") \o ":" \o B(armed[r])>>, ",") \o "}"

Json ==
  "{" \o Join(<<Q("timeout") \o ":" \o B(TimeoutEnabled),
               Q("requests") \o ":[" \o Join(MapSeq(ReqSeq, ReqJson), ",") \o "]",
               Q("events") \o ":[" \o Join(MapSeq(log, EvJson), ",") \o "]">>, ",") \o "}"

Emit == stopped => PrintT(Json)

TSpec == TInit /\ [][TNext]_tvars
=============================================================================
