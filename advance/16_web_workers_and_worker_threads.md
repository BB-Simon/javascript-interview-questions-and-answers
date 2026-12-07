# Question 16: Web Workers and Worker Threads

## 1. Interview Question

How do you achieve true parallelism in JavaScript? Explain Web Workers in the browser and `worker_threads` in Node.js, how they communicate, the cost of message passing, transferable objects, `SharedArrayBuffer` with `Atomics`, and when workers are (and are not) the right tool.

## 2. Short Interview Answer

Workers run JavaScript on **separate OS threads**, each with its **own event loop, global scope, and heap** (a separate V8 isolate). They share **no ordinary objects** with the main thread; they communicate by **message passing** with `postMessage`, which **copies** data using the **structured clone algorithm** (supports objects, arrays, `Map`, `Set`, `Date`, typed arrays, but **not functions, DOM nodes, or class prototypes**). For large binary data, **transferable objects** (`ArrayBuffer`, `MessagePort`, `ImageBitmap`, `OffscreenCanvas`) can be **transferred** with zero copy: ownership moves and the sender's copy becomes unusable (detached). For true shared memory, **`SharedArrayBuffer`** plus **`Atomics`** allow multiple threads to read and write the same memory with atomic operations and `wait`/`notify` synchronization; in browsers this requires **cross-origin isolation** (COOP/COEP headers) because of Spectre-type attacks. Browser workers have **no DOM access** (`OffscreenCanvas` allows drawing). In Node.js, `worker_threads` is for **CPU-bound** work (hashing, image processing, parsing); it is not needed for I/O, which is already async. Workers have startup cost and memory overhead, so use a **pool** of long-lived workers rather than spawning one per task.

## 3. Detailed Explanation

### Architecture

```mermaid
flowchart LR
    subgraph Main["Main thread"]
        MJS["JS + event loop<br/>DOM / UI"]
        MH["Heap A"]
    end
    subgraph W1["Worker thread"]
        WJS["JS + event loop<br/>no DOM"]
        WH["Heap B"]
    end
    SAB[("SharedArrayBuffer<br/>(shared memory)")]

    MJS -->|"postMessage (structured clone = copy)"| WJS
    WJS -->|"postMessage result"| MJS
    MJS -.->|"transfer ArrayBuffer (zero-copy, sender detached)"| WJS
    MJS <-->|"Atomics.load/store/wait/notify"| SAB
    WJS <-->|"Atomics"| SAB

    classDef main fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef worker fill:#bbf7d0,stroke:#15803d,color:#000
    classDef shared fill:#fde68a,stroke:#b45309,color:#000
    class MJS,MH main
    class WJS,WH worker
    class SAB shared
```

**Reading the diagram:** each thread has its own heap. Normal messages are copies; transfers move ownership of buffers; `SharedArrayBuffer` is the only truly shared memory and needs `Atomics` for safe coordination.

### Types of workers (browser)

| Type | Scope | Use |
|---|---|---|
| Dedicated Worker | One page | CPU work for a page |
| Shared Worker | Multiple tabs of the same origin | Shared connection/state across tabs |
| Service Worker | Origin, event-driven, proxy for network | Offline caching, push, background sync |
| Worklets (Audio, Paint) | Specialized, rendering/audio pipeline | Low-latency audio, custom paint |

### Data transfer options

| Method | Cost | Sender keeps data? | Use |
|---|---|---|---|
| Structured clone | O(size) copy + serialization | Yes | Small/medium messages |
| Transfer | O(1) | No (detached) | Large binary data passed once |
| `SharedArrayBuffer` | None after setup | Shared | High-frequency shared state, lock-free algorithms |

### When to use workers

| Good fit | Poor fit |
|---|---|
| Image/video processing, compression, encryption | I/O-bound work (already async) |
| Parsing large files (CSV, JSON over many MB), search indexing | Tiny tasks (message overhead dominates) |
| Physics/simulation, WASM computations | Work requiring DOM access |
| Node.js: hashing, PDF generation, heavy transforms | Spawning a new worker per HTTP request |

## 4. Code Examples

### Example 1: A browser Web Worker (module worker)

```javascript
// main.js
const worker = new Worker(new URL("./primes.worker.js", import.meta.url), { type: "module" });

worker.addEventListener("message", (event) => {
  console.log(`found ${event.data.count} primes in ${event.data.ms}ms`);
});
worker.addEventListener("error", (event) => console.error("worker error:", event.message));

worker.postMessage({ limit: 5_000_000 }); // UI stays responsive while the worker computes
```

```javascript
// primes.worker.js
self.addEventListener("message", (event) => {
  const start = performance.now();
  const { limit } = event.data;
  const sieve = new Uint8Array(limit + 1);
  let count = 0;
  for (let i = 2; i <= limit; i++) {
    if (sieve[i] === 0) {
      count++;
      for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
    }
  }
  self.postMessage({ count, ms: Math.round(performance.now() - start) });
});
```

**Explanation:** the sieve runs on another thread, so scrolling and clicks remain smooth. `new URL(..., import.meta.url)` lets bundlers find and bundle the worker file.

### Example 2: Node.js `worker_threads` with a promise wrapper

```javascript
// hash-worker.mjs and main in one file using isMainThread
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { createHash } from "node:crypto";

if (isMainThread) {
  const runWorker = (data) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: data });
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.once("exit", (code) => code !== 0 && reject(new Error(`exit ${code}`)));
    });

  const results = await Promise.all([
    runWorker({ text: "alpha", rounds: 200_000 }),
    runWorker({ text: "beta", rounds: 200_000 }),
  ]);
  console.log(results.map((r) => r.slice(0, 8))); // two 8-character hex prefixes
} else {
  let digest = workerData.text;
  for (let i = 0; i < workerData.rounds; i++) {
    digest = createHash("sha256").update(digest).digest("hex");
  }
  parentPort.postMessage(digest);
}
```

**Explanation:** both hashing loops run in parallel on different cores. In production, use a pool (for example, `piscina`) to reuse workers and limit concurrency.

### Example 3: Copy vs transfer

```javascript
const { port1, port2 } = new MessageChannel();
port2.onmessage = (event) => {
  console.log("received bytes:", event.data.byteLength);
  port2.close();
};

const buffer = new ArrayBuffer(32 * 1024 * 1024); // 32 MB

port1.postMessage(buffer);           // structured clone: copies 32 MB
console.log("after copy:", buffer.byteLength);     // 33554432 (still usable)

port1.postMessage(buffer, [buffer]); // transfer: zero copy
console.log("after transfer:", buffer.byteLength); // 0 (detached)
port1.close();
```

**Explanation:** `MessageChannel` uses the same mechanics as workers. After transferring, the sender's buffer is detached (length 0). Transfer when passing large data once (image frames, file chunks); copy when both sides need it.

### Example 4: `SharedArrayBuffer` and `Atomics`

```javascript
import { Worker, isMainThread, workerData } from "node:worker_threads";

if (isMainThread) {
  const shared = new SharedArrayBuffer(4);
  const counter = new Int32Array(shared);

  const workers = Array.from({ length: 4 }, () => new Worker(new URL(import.meta.url), { workerData: shared }));
  await Promise.all(workers.map((w) => new Promise((resolve) => w.on("exit", resolve))));

  console.log("counter:", Atomics.load(counter, 0)); // 400000
} else {
  const counter = new Int32Array(workerData);
  for (let i = 0; i < 100_000; i++) {
    Atomics.add(counter, 0, 1); // atomic read-modify-write: no lost updates
  }
}
```

**Explanation:** four threads increment the same memory location. With `counter[0]++` instead of `Atomics.add`, updates would be lost due to data races, and the result would usually be less than 400,000. In browsers, `SharedArrayBuffer` requires `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.

### Example 5: What cannot be cloned

```javascript
const { port1, port2 } = new MessageChannel();

class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  length() { return Math.hypot(this.x, this.y); }
}

port2.onmessage = ({ data }) => {
  console.log(data instanceof Point, typeof data.length); // false "undefined" (prototype lost)
  port2.close();
};
port1.postMessage(new Point(3, 4)); // becomes a plain object { x: 3, y: 4 }

try {
  port1.postMessage({ callback: () => {} });
} catch (error) {
  console.log(error.name); // "DataCloneError"
}
port1.close();
```

**Explanation:** structured clone copies data, not behavior. Send plain data and reconstruct class instances on the other side if needed.

## 5. Real-World Use Cases

- **Browsers:** image editors (Figma-style tools), spreadsheet calculations, syntax highlighting of large files, PDF rendering (pdf.js uses a worker), WebAssembly codecs.
- **Comlink:** a library that wraps `postMessage` in an RPC-like API.
- **Node.js:** bcrypt/argon2 hashing, image resizing (sharp uses its own native threads), CSV/Excel generation, CPU-bound transformations with `piscina` pools.
- **Partytown:** moving third-party scripts into a worker.

## 6. Common Interview Follow-Up Questions

**Q: Do workers share memory with the main thread?**
A: Not ordinary objects. Only `SharedArrayBuffer` memory is shared.

**Q: Why can't workers access the DOM?**
A: The DOM is not thread-safe; only the main thread may access it. Workers communicate results back to it.

**Q: What is the structured clone algorithm?**
A: The serialization used by `postMessage`, `structuredClone`, and IndexedDB, supporting many built-in types but not functions or DOM nodes.

**Q: Should Node.js use worker threads for database queries?**
A: No. I/O is already asynchronous; workers help only with CPU-bound work.

## 7. Common Mistakes and Best Practices

- **Mistake:** creating a new worker per task (expensive startup).
- **Mistake:** sending huge objects frequently by copy.
- **Mistake:** non-atomic access to shared memory.
- **Mistake:** forgetting error and exit handlers.
- **Best practice:** use worker pools, transfer large buffers, and keep messages small.
- **Best practice:** measure: worker overhead can outweigh gains for small tasks.

## 8. Key Takeaways

- Workers run JavaScript in parallel with separate heaps and event loops.
- Communication is by message passing (structured clone copies).
- Transferables move large buffers without copying.
- `SharedArrayBuffer` + `Atomics` enable shared memory with safe synchronization.
- Use workers for CPU-bound work, not I/O; prefer pools.

## References

- [MDN: Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)
- [MDN: Transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects)
- [MDN: SharedArrayBuffer (security requirements)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer)
- [Node.js: Worker threads](https://nodejs.org/api/worker_threads.html)
- [web.dev: Making your website cross-origin isolated using COOP and COEP](https://web.dev/articles/coop-coep)
