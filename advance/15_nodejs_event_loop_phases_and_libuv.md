# Question 15: The Node.js Event Loop Phases and libuv

## 1. Interview Question

How does the Node.js event loop work internally? Describe the libuv phases, where `setTimeout`, `setImmediate`, I/O callbacks, `process.nextTick`, and promises run, and what the libuv thread pool is used for.

## 2. Short Interview Answer

Node.js runs JavaScript on a single main thread, and its event loop is implemented by **libuv**. Each loop iteration goes through **phases**, each with its own FIFO queue of callbacks: (1) **timers**: expired `setTimeout`/`setInterval` callbacks; (2) **pending callbacks**: some deferred system-level I/O callbacks (such as certain TCP errors); (3) **idle/prepare**: internal use; (4) **poll**: retrieve new I/O events and run their callbacks (most I/O callbacks run here), and **block waiting for I/O** when nothing else is scheduled; (5) **check**: `setImmediate` callbacks; (6) **close callbacks**: `'close'` events such as `socket.on("close")`. **Between every individual callback**, Node drains the **`process.nextTick` queue** and then the **promise microtask queue**. Network I/O uses the operating system's non-blocking mechanisms (**epoll** on Linux, **kqueue** on macOS, **IOCP** on Windows) directly on the main thread. Operations without good non-blocking OS APIs, such as **file system operations, DNS `lookup`, some `crypto` (pbkdf2, scrypt, randomBytes), and `zlib`**, run on the **libuv thread pool** (4 threads by default, configurable with `UV_THREADPOOL_SIZE`), and their completion callbacks return to the main loop. The process exits when there are no more active handles or requests (timers, sockets, pending operations) keeping the loop alive.

## 3. Detailed Explanation

### The phases

```mermaid
flowchart TD
    START(["Start of iteration"]) --> TIMERS["1. timers<br/>setTimeout / setInterval callbacks whose time has come"]
    TIMERS --> PENDING["2. pending callbacks<br/>deferred system I/O callbacks"]
    PENDING --> IDLE["3. idle, prepare<br/>(internal)"]
    IDLE --> POLL["4. poll<br/>get new I/O events, run I/O callbacks;<br/>may block waiting for I/O"]
    POLL --> CHECK["5. check<br/>setImmediate callbacks"]
    CHECK --> CLOSE["6. close callbacks<br/>socket.on('close')..."]
    CLOSE --> ALIVE{"Loop alive?<br/>(active handles/requests)"}
    ALIVE -->|"yes"| START
    ALIVE -->|"no"| EXIT(["process exits"])

    MT["After EACH callback:<br/>1) process.nextTick queue<br/>2) promise microtasks"]
    TIMERS -.-> MT
    POLL -.-> MT
    CHECK -.-> MT

    classDef phase fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef poll fill:#fde68a,stroke:#b45309,color:#000
    classDef micro fill:#bbf7d0,stroke:#15803d,color:#000
    classDef end1 fill:#e5e7eb,stroke:#374151,color:#000
    class TIMERS,PENDING,IDLE,CHECK,CLOSE phase
    class POLL poll
    class MT micro
    class START,ALIVE,EXIT end1
```

**Reading the diagram:** each phase processes its queue, then moves on. The poll phase (yellow) is where most I/O callbacks run and where Node sleeps when idle. The green note shows that `nextTick` and promise microtasks run between **every** callback in every phase (since Node 11), not only between phases.

### Where work actually happens

```mermaid
flowchart LR
    JS["Main thread:<br/>V8 + event loop"] -->|"net, http, pipes"| OS["OS async I/O<br/>(epoll / kqueue / IOCP)"]
    JS -->|"fs, dns.lookup,<br/>crypto.pbkdf2, zlib"| TP["libuv thread pool<br/>(default 4 threads)"]
    OS -->|"readiness events"| POLLQ["poll phase callbacks"]
    TP -->|"completion"| POLLQ
    POLLQ --> JS

    classDef main fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef os fill:#bbf7d0,stroke:#15803d,color:#000
    classDef tp fill:#fde68a,stroke:#b45309,color:#000
    class JS,POLLQ main
    class OS os
    class TP tp
```

**Reading the diagram:** network sockets don't use threads: the OS notifies readiness. File system and some CPU-heavy built-ins use the thread pool; if four slow operations occupy all threads, the fifth must wait, even if it is unrelated.

### `setTimeout(0)` vs `setImmediate`

| Context | Order |
|---|---|
| Main module | **Nondeterministic** (depends on whether 1 ms passed before the loop entered the timers phase) |
| Inside an I/O callback | `setImmediate` first (check phase comes right after poll) |
| Inside a `setImmediate` callback | A new `setImmediate` runs in the **next** iteration |

## 4. Code Examples

### Example 1: Deterministic ordering inside an I/O callback

```javascript
import { readFile } from "node:fs";

readFile(process.argv[1], () => {
  setTimeout(() => console.log("timeout"), 0);
  setImmediate(() => console.log("immediate"));
  process.nextTick(() => console.log("nextTick"));
  Promise.resolve().then(() => console.log("promise"));
});
```

**Expected output**

```text
nextTick
promise
immediate
timeout
```

**Explanation:** the `readFile` callback runs in the poll phase. When it finishes, the nextTick queue and promise queue are drained. The loop then moves to the check phase (`immediate`), and only in the next iteration's timers phase does the timer run.

### Example 2: Microtasks between callbacks of the same phase

```javascript
setTimeout(() => {
  console.log("timeout 1");
  Promise.resolve().then(() => console.log("promise inside timeout 1"));
  process.nextTick(() => console.log("nextTick inside timeout 1"));
}, 0);

setTimeout(() => console.log("timeout 2"), 0);
```

**Expected output (Node.js 11+)**

```text
timeout 1
nextTick inside timeout 1
promise inside timeout 1
timeout 2
```

**Explanation:** since Node 11, microtasks run after each timer callback (matching browsers). In Node 10 and earlier, both timers ran first, then the microtasks.

### Example 3: Thread pool saturation

```javascript
import { pbkdf2 } from "node:crypto";

const start = Date.now();
const hash = (id) =>
  pbkdf2("password", "salt", 200_000, 64, "sha512", () => {
    console.log(`hash ${id} done after ${Date.now() - start}ms`);
  });

for (let i = 1; i <= 6; i++) hash(i);
// With the default 4 threads (timings vary):
// hash 1..4 done after ~X ms
// hash 5..6 done after ~2X ms (waited for a free thread)
```

**Explanation:** the first four hashes run in parallel; the last two queue behind them. File reads queued at the same time would also wait. Increase `UV_THREADPOOL_SIZE` (set before the pool is first used, ideally as an environment variable) for workloads dominated by thread-pool operations, or offload work to worker threads.

### Example 4: What keeps the process alive

```javascript
const interval = setInterval(() => {}, 1000);
interval.unref(); // does not keep the loop alive

const server = { close() {} }; // stand-in for an http.Server

setTimeout(() => console.log("last timer"), 100); // keeps the loop alive for 100ms

process.on("beforeExit", () => console.log("loop is empty, about to exit"));
process.on("exit", (code) => console.log(`exit with code ${code}`));
```

**Expected output**

```text
last timer
loop is empty, about to exit
exit with code 0
```

**Explanation:** Node exits when no ref'd handles (timers, servers, sockets) or pending requests remain. `beforeExit` fires when the loop becomes empty (and can schedule more work); `exit` cannot schedule async work.

### Example 5: Blocking the loop blocks every client

```javascript
import { createServer } from "node:http";

const server = createServer((req, res) => {
  if (req.url === "/block") {
    const end = Date.now() + 2000;
    while (Date.now() < end) {} // ❌ blocks the loop: all other requests wait 2s
    return res.end("blocked for 2s");
  }
  res.end("fast response");
});

// server.listen(3000);
// curl localhost:3000/block & curl localhost:3000/  → the "fast" request also takes ~2s
server.close();
```

**Explanation:** synchronous CPU work runs on the main thread, so no phase can progress. Move heavy CPU work to `worker_threads`, a job queue, or a separate service.

## 5. Real-World Use Cases

- **Diagnosing latency:** slow file operations or `dns.lookup` queuing behind crypto work in the thread pool.
- **Correct scheduling:** `setImmediate` to defer after I/O; `nextTick` for emitting events after construction.
- **Graceful shutdown:** closing servers and clearing timers so the loop can empty.
- **Performance tuning:** `UV_THREADPOOL_SIZE`, worker threads for CPU-bound work.

## 6. Common Interview Follow-Up Questions

**Q: Is Node.js single-threaded?**
A: JavaScript runs on one main thread, but libuv uses a thread pool and the OS for I/O, and `worker_threads` adds JavaScript threads.

**Q: Where do promise callbacks run in Node?**
A: In the microtask queue, drained after each callback (after the nextTick queue).

**Q: What uses the libuv thread pool?**
A: Most `fs` operations, `dns.lookup`, some `crypto` functions, and `zlib`. Network I/O does not.

**Q: Why does the poll phase block?**
A: When no timers are due and no immediates are queued, Node waits efficiently for I/O instead of busy-looping.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming `setTimeout(0)` always runs before `setImmediate`.
- **Mistake:** CPU-heavy work in request handlers.
- **Mistake:** saturating the thread pool with crypto/zlib and slowing all file I/O.
- **Best practice:** use async APIs; offload CPU work to workers.
- **Best practice:** monitor event loop delay; `unref` background timers.

## 8. Key Takeaways

- Phases: timers → pending → idle/prepare → poll → check → close.
- nextTick queue, then promise microtasks, run after every callback.
- Network I/O uses OS mechanisms; fs/dns/crypto/zlib use the libuv thread pool.
- `setImmediate` runs in the check phase, right after poll.
- The process exits when no active handles or requests remain.

## References

- [Node.js: The Node.js Event Loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [Node.js: Don't Block the Event Loop (or the Worker Pool)](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
- [libuv: Design overview](https://docs.libuv.org/en/v1.x/design.html)
- [Node.js: UV_THREADPOOL_SIZE](https://nodejs.org/api/cli.html#uv_threadpool_sizesize)
- [Node.js: process events (beforeExit, exit)](https://nodejs.org/api/process.html#event-beforeexit)
