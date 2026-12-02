# TLA+ models

Ox has little concurrency. There is no batching, no WebSocket or IPC transport,
and no request queue anywhere in `src/`. The only stateful, concurrent logic is
the HTTP JSON-RPC transport: concurrent `request` calls, each with its own
`fetch`, timeout timer and abort signal, plus an id counter. So there is one
small model, `RpcTransportHttp.tla`, rather than one model per module.

```sh
pnpm proofs:tla      # bash proofs/tla/check.sh
```

## Install

Everything goes under `$HOME/.local`. `check.sh` reads `JAVA`, `TLA2TOOLS`
and `APALACHE` to find the tools, and runs TLC only if `SKIP_APALACHE=1` is
set.

```sh
cd ~/.local
# Java 17 or later, e.g. Temurin 21
mkdir -p jdk && curl -sSfL https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse | tar -xz -C jdk --strip-components=1
# TLC (CI pins the stable 1.7.4 release; the rolling 1.8.0 build also works)
mkdir -p tla && curl -sSfL -o tla/tla2tools.jar https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar
echo "936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88  tla/tla2tools.jar" | sha256sum -c
# Apalache 0.63.0
curl -sSfL -o apalache.tgz https://github.com/apalache-mc/apalache/releases/download/v0.63.0/apalache.tgz
echo "0d135c7a5756a0bb47174a6767ca05dbebbc6ad3e2254f0f19fa574ea86d4da8  apalache.tgz" | sha256sum -c
mkdir -p apalache && tar -xzf apalache.tgz -C apalache --strip-components=1
```

## What is modelled

**Ox code:**
- `src/core/internal/rpcTransport.ts` (`create`): the id counter, and the fast path that forwards a caller-built `{ jsonrpc: '2.0', id }`;
- `src/core/RpcTransport.ts` (`fromHttp`): status and JSON checks, the body read inside the timeout, and the response-id check;
- `src/core/internal/promise.ts` (`withTimeout`).

**Sources:**
- JSON-RPC 2.0 §4–5 (response `id` matching, `null` id on errors);
- the ECMAScript job queue: all microtasks run before the next macrotask, and promises settle once;
- HTML timers (`setTimeout`/`clearTimeout` are macrotasks).

**JavaScript semantics, modelled explicitly:**
- a microtask queue that is drained before every macrotask;
- timers armed and cleared as macrotasks;
- one-shot promise settlement, plus a count of how often the caller's handler ran;
- `fetch` and `response.text()` as external events, and abort.

**The hostile node:** for each request it may
- answer late or never, or ignore the abort;
- return status 200 or 500;
- send an empty, malformed or non-JSON-RPC body;
- send a response whose `id` is its own, another request's, or `null`.

Requests and transports are symmetry sets.

### Properties

| Property | Meaning |
| --- | --- |
| `AtMostOnce` | Every request's promise settles at most once, as the caller observes it. |
| `Settles` | Liveness: every issued request eventually settles, given a positive timeout and weak fairness on microtasks and timers. |
| `NoCrossedResponse`, `ResultSound` | A request resolves only with a response from its own HTTP exchange whose JSON-RPC `id` equals its request id, and rejects with the error class its response calls for. |
| `NoStrayTimer` | No timer is left armed after its request settles. |
| `IdsUniqueInFlight` | No two in-flight requests share an id. This holds only with counter ids on one transport (see the results). |

### Results

Bounds are stated in each `.cfg`. These are TLC runs from `check.sh`; the
coverage run takes every action at least once.

| Config | Bounds | Result |
| --- | --- | --- |
| `RpcTransportHttp.cfg` (with `-coverage 1`) | 3 calls, 1 transport, counter ids | holds, 1,221,943 distinct states, depth 25 |
| `_mixed.cfg` | 3 calls, 2 transports, counter ids plus explicit id 0 | safety holds, 5,265,898 distinct states, depth 25 |
| `_liveness.cfg` | 2 calls, no symmetry | `Settles` holds, 47,124 distinct states, depth 17 |
| `_no_timedout_guard.cfg` | 3 calls | holds: `if (timedOut) return` in `withTimeout` is redundant, because promises are one-shot |

Configs whose first line says `EXPECT VIOLATION` are broken variants. They show
each property is not vacuous, and `check.sh` fails if they pass.

| Config | Breaks | Fails on |
| --- | --- | --- |
| `_bug_no_id_check` | no response-id check (Ox before this change) | `NoCrossedResponse`, after 8 states |
| `_bug_no_one_shot` | promises without the one-shot guard | `AtMostOnce` (a timeout, then a late response) |
| `_bug_no_clear_timeout` | no `clearTimeout` in `finally` | `NoStrayTimer` |
| `_no_timeout_liveness` | `timeout: 0` (real behaviour: no timer at all) | `Settles` |
| `_ids_mixed` | a caller-built id 0 next to the counter's 0 | `IdsUniqueInFlight` |
| `_ids_two_transports` | two transports, each counting from 0 | `IdsUniqueInFlight` |

**Apalache** (`APA_RpcTransportHttp.tla`, 3 calls) checks that `IndInv` is
inductive: it holds at `Init` (`--length=0`) and is preserved by every step
(`--init=IndInit --length=1`). `IndInv` covers settlement, the id check and
unique counter ids. The same step check fails with `noIdCheck` and with
`noOneShot`.

### Tying the model to the code

- **`src/core/_test/RpcTransport.scheduler.test.ts`:** fast-check's `fc.scheduler()` runs 300 real promise interleavings of 1–4 concurrent calls against a scheduled fake `fetchFn`, with the model's adversary and timers as scheduled tasks. It asserts the same properties.
- **`src/core/_test/RpcTransport.traces.test.ts`:** replays 300 TLC behaviours (`test/vectors/tla/rpc-transport-traces.json`) against the real transport. For each request it compares the model's outcome, handler count, sent id and timer state with the real ones. `gen-traces.sh` regenerates the file with TLC `-simulate`, seed 7 and one worker. The committed traces were made with the TLC 1.8.0 build of 2026-12-01; another TLC version may produce different, equally valid traces.

Breaking the code (removing the id check, `clearTimeout`, or the timer's
`reject`) fails both suites. Removing `if (timedOut) return` passes both,
which matches TLC.

### Findings

- **Bug, fixed:** Ox resolved a response whose JSON-RPC `id` did not match the request's id, including `id: null` on a success response. It now throws `RpcTransport.ResponseIdMismatchError`.
- **Id collisions are not prevented, and are harmless over HTTP:** a caller-built id, `RpcRequest.createStore({ id })` or a second transport can reuse an id the counter also uses. Each HTTP exchange is bound to its own promise, so a duplicate id cannot route a response to the wrong call. The `_mixed` run confirms that safety holds with collisions allowed.

### EIP-1193 events: no model

`Provider.createEmitter` binds eventemitter3's methods and `Provider.from` only
wraps `request`; Ox adds no state of its own. A property test in
`Provider.test.ts` compares `createEmitter` with `node:events` on random
programs instead. It found two differences between eventemitter3 5.0.1 and
Node, which are upstream behaviour and are reported here rather than changed:

- `removeListener(fn)` removes every registration of `fn`; Node removes one.
- A listener that re-emits its own event runs a pending `once` listener twice.

### Abstraction gaps

- The exact number of microtask hops is collapsed; the trace replay ties the order to the real code.
- Time is abstract, so any armed timer may fire next. This over-approximates FIFO timers.
- `fetchOptions` given as a function, and a caller's own abort signal, are not modelled.
- A body is one of a few equivalence classes.
- Liveness is checked for 2 calls only.
