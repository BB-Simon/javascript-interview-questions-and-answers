# Question 17: Concurrency vs Parallelism in JavaScript

## 1. Interview Question

What is the difference between concurrency and parallelism? How does JavaScript achieve each, what kinds of concurrency bugs can still occur on a single thread, and how do you choose between async I/O, workers, and multiple processes?

## 2. Short Interview Answer

**Concurrency** is about **structure**: dealing with many tasks whose lifetimes **overlap**, making progress on each by interleaving. **Parallelism** is about **execution**: doing multiple computations **at literally the same time** on multiple CPU cores. JavaScript's main thread is **concurrent but not parallel**: the event loop interleaves many async operations (network requests, timers, user events), while the actual waiting happens in the OS or runtime. Each callback runs **to completion** without preemption, so there are **no data races on ordinary objects**, but there are still **logical race conditions**: state can change between an `await` and the code after it (check-then-act bugs, lost updates, out-of-order responses). **Parallelism** requires **Web Workers / `worker_threads`** (threads with separate heaps), **child processes / cluster** (separate processes), or work done in parallel by native code (libuv thread pool, GPU, WASM threads). Choose: **async I/O** for I/O-bound work (the default in JavaScript); **workers** for CPU-bound work that would block the event loop; **multiple processes or containers** to use all cores for server throughput and for isolation.

## 3. Detailed Explanation

### Visual comparison

```mermaid
gantt
    title Concurrency (one thread, interleaved) vs Parallelism (several cores)
    dateFormat x
    axisFormat %L ms

    section Concurrent (main thread)
    Request A: start     :a1, 0, 10ms
    Request B: start     :b1, 10, 10ms
    Request C: start     :c1, 20, 10ms
    A response handler   :a2, 60, 10ms
    C response handler   :c2, 70, 10ms
    B response handler   :b2, 80, 10ms

    section Parallel core 1
    Resize image 1 :p1, 0, 80ms
    section Parallel core 2
    Resize image 2 :p2, 0, 80ms
    section Parallel core 3
    Resize image 3 :p3, 0, 80ms
```

**Reading the diagram:** on the main thread, the three requests overlap in time but only one piece of JavaScript runs at any moment; their handlers run in completion order (A, C, B). With parallelism, three CPU-bound jobs execute simultaneously on different cores.

### JavaScript's options

| Mechanism | Concurrency | Parallelism | Shared memory | Typical use |
|---|---|---|---|---|
| Event loop + async I/O | ✅ | ❌ (JS) | Same heap | Network, files, timers |
| libuv thread pool / browser internals | — | ✅ (native) | — | fs, crypto, decoding |
| Web Workers / `worker_threads` | ✅ | ✅ | Only `SharedArrayBuffer` | CPU-bound tasks |
| `child_process` / `cluster` | ✅ | ✅ | None (IPC) | Multi-core servers, isolation |
| Multiple instances behind a load balancer | ✅ | ✅ | None | Horizontal scaling |

### Run-to-completion and its limits

- Between two statements without an `await`, **no other JavaScript can run**, so synchronous code is atomic with respect to other callbacks.
- At every `await`, `.then`, or callback boundary, **other code may run** and modify shared state.
- Therefore, invariants that span an `await` are not protected (classic check-then-act races).

### Amdahl's law (why parallelism has limits)

If a fraction *p* of a job can run in parallel, the maximum speedup with *n* cores is `1 / ((1 - p) + p / n)`. With p = 0.8, even infinite cores give at most 5×. Message passing and data copying add further overhead.

## 4. Code Examples

### Example 1: Concurrency on one thread

```javascript
const delay = (ms, label) =>
  new Promise((resolve) => setTimeout(() => resolve(label), ms));

const start = Date.now();
const results = await Promise.all([delay(300, "A"), delay(300, "B"), delay(300, "C")]);
console.log(results, `${Math.round((Date.now() - start) / 100) * 100}ms`); // ['A', 'B', 'C'] 300ms
```

**Explanation:** three 300 ms waits overlap, finishing in about 300 ms total, without any extra JavaScript threads. This is concurrency: waiting is done by the runtime, not by JavaScript.

### Example 2: Concurrency does not help CPU-bound work

```javascript
function fib(n) {
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}

const start = Date.now();
await Promise.all([
  (async () => fib(30))(),
  (async () => fib(30))(),
  (async () => fib(30))(),
]);
console.log(`async CPU work took ~${Date.now() - start}ms (sequential in practice)`);
```

**Explanation:** wrapping CPU work in `async` functions does not parallelize it; each `fib` runs synchronously on the same thread, one after another. Use worker threads to run them on different cores.

### Example 3: A logical race condition without threads

```javascript
const db = { balance: 100 };
const read = async () => { await null; return db.balance; };
const write = async (value) => { await null; db.balance = value; };

async function withdraw(amount) {
  const balance = await read();             // 1. check
  if (balance < amount) throw new Error("Insufficient funds");
  await write(balance - amount);            // 2. act (state may have changed!)
}

await Promise.allSettled([withdraw(80), withdraw(80)]);
console.log(db.balance); // 20: both withdrawals passed the check, one update was lost
```

**Explanation:** both calls read 100 before either writes. The final balance is wrong (and 160 was "withdrawn" from 100). Fixes: serialize operations with a lock/queue, use atomic database operations (`UPDATE ... SET balance = balance - 80 WHERE balance >= 80`), or optimistic concurrency with versions. The advanced question on race conditions explores this further.

### Example 4: Serializing critical sections with a simple mutex

```javascript
class Mutex {
  #last = Promise.resolve();

  async runExclusive(task) {
    const previous = this.#last;
    let release;
    this.#last = new Promise((resolve) => (release = resolve));
    await previous;               // wait for the previous holder
    try {
      return await task();
    } finally {
      release();                  // let the next waiter proceed
    }
  }
}

const account = { balance: 100 };
const mutex = new Mutex();
const withdrawSafe = (amount) =>
  mutex.runExclusive(async () => {
    const balance = account.balance;
    await null; // simulated async I/O inside the critical section
    if (balance < amount) throw new Error("Insufficient funds");
    account.balance = balance - amount;
  });

const outcomes = await Promise.allSettled([withdrawSafe(80), withdrawSafe(80)]);
console.log(account.balance, outcomes.map((o) => o.status)); // 20 ['fulfilled', 'rejected']
```

**Explanation:** the mutex chains critical sections so the second withdrawal sees the updated balance and is rejected. This works within one process; across multiple processes or servers, you need database transactions or distributed locks.

### Example 5: Using all cores for a server

```javascript
import cluster from "node:cluster";
import { availableParallelism } from "node:os";
import { createServer } from "node:http";

if (cluster.isPrimary) {
  const count = Math.min(availableParallelism(), 2); // limited for the demo
  for (let i = 0; i < count; i++) cluster.fork();
  console.log(`primary ${process.pid} started ${count} workers`);
  setTimeout(() => {
    for (const worker of Object.values(cluster.workers)) worker.kill();
  }, 500);
} else {
  createServer((req, res) => res.end(`handled by ${process.pid}`)).listen(0);
}
```

**Explanation:** `cluster` forks processes that share a server port, each with its own event loop, providing parallelism for request handling. In containerized deployments, running several single-process containers behind a load balancer is often preferred.

## 5. Real-World Use Cases

- **I/O concurrency:** API gateways and BFFs (backend-for-frontend) aggregating many upstream calls.
- **CPU parallelism:** image processing, encryption, compression in worker pools.
- **Horizontal scaling:** multiple Node.js processes or containers behind a load balancer.
- **Correctness:** preventing double-spend, double-submit, and lost updates in async workflows.

## 6. Common Interview Follow-Up Questions

**Q: Is JavaScript multi-threaded?**
A: The language runs single-threaded per agent (main thread or worker), but runtimes use multiple threads internally, and workers allow parallel JavaScript.

**Q: Can race conditions happen in single-threaded JavaScript?**
A: Yes, logical races across `await` boundaries and between async callbacks. Data races on ordinary memory cannot happen (only with `SharedArrayBuffer`).

**Q: When should you use worker threads in Node.js?**
A: For CPU-intensive work that would block the event loop. Not for I/O.

**Q: Why might adding cores not speed things up?**
A: Sequential portions (Amdahl's law), coordination overhead, shared resources like a database, and data transfer costs.

## 7. Common Mistakes and Best Practices

- **Mistake:** thinking `async` makes CPU work parallel.
- **Mistake:** check-then-act logic spanning `await` without coordination.
- **Mistake:** using workers for I/O-bound tasks.
- **Best practice:** async I/O for waiting, workers/processes for computing.
- **Best practice:** protect multi-step invariants with locks, queues, or atomic database operations.

## 8. Key Takeaways

- Concurrency = overlapping tasks; parallelism = simultaneous execution.
- The event loop gives concurrency; workers and processes give parallelism.
- Run-to-completion prevents data races but not logical races across `await`.
- Choose async I/O for I/O-bound, workers for CPU-bound, processes for scaling.
- Parallel speedups are limited by sequential parts and coordination overhead.

## References

- [MDN: JavaScript execution model (agents, run-to-completion)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [Node.js: Don't Block the Event Loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
- [Node.js: Cluster](https://nodejs.org/api/cluster.html)
- [Node.js: Worker threads](https://nodejs.org/api/worker_threads.html)
- [Go blog: Concurrency is not parallelism (Rob Pike)](https://go.dev/blog/waza-talk)
