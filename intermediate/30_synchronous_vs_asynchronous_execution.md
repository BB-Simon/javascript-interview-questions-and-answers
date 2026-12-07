# Question 30: Synchronous vs Asynchronous Execution

## 1. Interview Question

What is the difference between synchronous and asynchronous code in JavaScript? How can a single-threaded language perform asynchronous operations without blocking?

## 2. Short Interview Answer

**Synchronous** code runs **one statement after another**, and each statement must finish before the next begins; a slow synchronous operation **blocks** the thread, freezing the UI or stopping a server from handling other requests. **Asynchronous** code **starts** an operation (a timer, a network request, a file read) and continues running other code immediately; the result is handled **later** through a callback, a promise, or `await`. JavaScript runs your code on a single thread with one call stack, but the **runtime** (browser or Node.js) performs the waiting in the background using its own threads and operating system facilities. When an operation completes, the runtime queues a callback, and the **event loop** runs it once the call stack is empty. So JavaScript achieves **concurrency** (many operations in progress) without **parallel** execution of your JavaScript code.

## 3. Detailed Explanation

### Blocking vs non-blocking

| | Synchronous (blocking) | Asynchronous (non-blocking) |
|---|---|---|
| Execution | Waits for each operation to finish | Starts the operation, continues immediately |
| Result | Returned directly | Delivered later (callback / promise) |
| Effect of slow work | Freezes everything | Other code keeps running |
| Examples | Loops, math, `JSON.parse`, `fs.readFileSync` | `fetch`, `setTimeout`, `fs.promises.readFile`, DOM events |

### How single-threaded JavaScript does async work

```mermaid
sequenceDiagram
    autonumber
    participant JS as JS thread (call stack)
    participant RT as Runtime (Web APIs / libuv)
    participant Q as Queues
    participant EL as Event loop

    JS->>JS: console.log("Start")
    JS->>RT: fetch(url) / setTimeout(cb, 100)
    RT-->>JS: returns immediately (promise / timer id)
    JS->>JS: console.log("End")
    Note over JS: Call stack becomes empty
    RT->>RT: waits in the background (network, timer)
    RT->>Q: operation done → queue the callback
    EL->>Q: stack empty? take next callback
    Q->>JS: run callback on the call stack
    JS->>JS: handle the result
```

**Reading the diagram:**

1. Your code runs on the JS thread.
2. Async APIs hand the work to the runtime and return immediately.
3. Your code continues and finishes the current task.
4. The runtime does the waiting (in the browser's network stack, OS timers, or Node's libuv thread pool).
5. When ready, a callback is placed in a queue.
6. The event loop moves it onto the call stack **only when the stack is empty**.

### Key consequences

- Async callbacks **never interrupt** running JavaScript; they wait for the current code to finish.
- A long synchronous task **delays all callbacks**, even timers set for 0 ms.
- Results of async operations are not available on the next line; you must use callbacks, `.then`, or `await`.

### Concurrency vs parallelism (brief)

- **Concurrency:** multiple tasks make progress during overlapping time periods (JavaScript does this with the event loop).
- **Parallelism:** multiple tasks execute at literally the same time on different CPU cores (JavaScript needs Web Workers or worker threads for this; advanced level).

## 4. Code Examples

### Example 1: Execution order

```javascript
console.log("1: synchronous start");

setTimeout(() => console.log("4: timer callback (task queue)"), 0);

Promise.resolve().then(() => console.log("3: promise callback (microtask)"));

console.log("2: synchronous end");
```

**Expected output**

```text
1: synchronous start
2: synchronous end
3: promise callback (microtask)
4: timer callback (task queue)
```

**Explanation:** all synchronous code runs first. Then the event loop runs **microtasks** (promise callbacks) before the next **task** (timer callbacks). The event loop question explains these queues in detail.

### Example 2: Blocking the thread

```javascript
function blockFor(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // busy waiting: the thread can do nothing else
  }
}

const start = Date.now();
setTimeout(() => {
  console.log(`Timer fired after ${Date.now() - start} ms (scheduled for 10 ms)`);
}, 10);

blockFor(500);
console.log("Blocking work finished");
```

**Expected output (approximately)**

```text
Blocking work finished
Timer fired after 500 ms (scheduled for 10 ms)
```

**Explanation:** the timer becomes ready after 10 ms, but its callback cannot run while the synchronous loop occupies the call stack. A timer delay is a **minimum**, not a guarantee. In a browser, clicks and rendering would also freeze for those 500 ms.

### Example 3: Sync vs async file reading in Node.js

```javascript
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";

// Synchronous: blocks until the file is read
const configText = readFileSync("./package.json", "utf8");
console.log("sync read done:", configText.length > 0);

// Asynchronous: starts the read, continues immediately
const pending = readFile("./package.json", "utf8");
console.log("async read started");

const text = await pending;
console.log("async read done:", text.length > 0);
```

**Expected output**

```text
sync read done: true
async read started
async read done: true
```

**Explanation:** `readFileSync` blocks the event loop. In a CLI script at startup this is acceptable, but in a web server request handler it would stop **all** other requests while the disk is read. `readFile` lets other work proceed. (Top-level `await` requires an ES module.)

### Example 4: A common bug: using an async result too early

```javascript
let user;

setTimeout(() => {
  user = { name: "Ada" }; // simulated async load
}, 100);

console.log(user); // undefined: the callback has not run yet

// Correct: wait for the result
function loadUser() {
  return new Promise((resolve) => setTimeout(() => resolve({ name: "Ada" }), 100));
}

loadUser().then((loaded) => console.log(loaded.name)); // "Ada" (after ~100 ms)
```

**Explanation:** asynchronous results are not available on the next line. Code that depends on them must run inside the callback, inside `.then`, or after `await`.

### Example 5: Keeping the UI responsive by chunking work

```javascript
async function processInChunks(items, processItem, chunkSize = 1000) {
  for (let i = 0; i < items.length; i += chunkSize) {
    items.slice(i, i + chunkSize).forEach(processItem);
    // Yield to the event loop so rendering and input can happen
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

const results = [];
processInChunks(Array.from({ length: 5000 }, (_, i) => i), (n) => results.push(n * 2))
  .then(() => console.log("processed", results.length)); // "processed 5000"
```

**Explanation:** instead of processing 5,000 items in one long synchronous task, the work is split into chunks, yielding back to the event loop between chunks. In browsers, `scheduler.yield()` (where supported) or `requestIdleCallback` are alternatives; CPU-heavy work can move to a Web Worker.

## 5. Real-World Use Cases

- **Frontend:** fetching data without freezing the UI; handling user input while requests are pending.
- **Node.js servers:** handling thousands of concurrent connections on one thread because I/O is asynchronous.
- **CLI tools:** synchronous file APIs are acceptable at startup; async APIs for large or many files.
- **Performance:** splitting long tasks to keep Interaction to Next Paint (INP) low in browsers.

## 6. Common Interview Follow-Up Questions

**Q: If JavaScript is single-threaded, who waits for the network?**
A: The runtime: the browser's networking stack or Node's libuv (using the operating system's async I/O and a thread pool). JavaScript only runs the callback afterward.

**Q: Does `setTimeout(fn, 0)` run immediately?**
A: No. It runs after the current synchronous code and after pending microtasks, and only when the call stack is empty.

**Q: Why is `readFileSync` bad in a request handler?**
A: It blocks the event loop, so no other requests can be processed until the read finishes.

**Q: Is asynchronous code faster?**
A: Not per operation, but it improves overall throughput and responsiveness by not wasting time waiting.

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting async results on the next line.
- **Mistake:** long synchronous computations on the main thread or in request handlers.
- **Mistake:** using synchronous APIs (`*Sync`) in servers.
- **Best practice:** use async APIs for I/O; use `async`/`await` for readability.
- **Best practice:** chunk or offload CPU-heavy work (workers).

## 8. Key Takeaways

- Synchronous code blocks; asynchronous code starts work and continues.
- The runtime waits in the background; the event loop runs callbacks when the stack is empty.
- Async callbacks never interrupt running code.
- Timer delays are minimums; long synchronous code delays everything.
- JavaScript achieves concurrency, not parallelism, on its main thread.

## References

- [MDN: Introducing asynchronous JavaScript](https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Asynchronous/Introducing)
- [MDN: JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [Node.js: Overview of Blocking vs Non-Blocking](https://nodejs.org/en/learn/asynchronous-work/overview-of-blocking-vs-non-blocking)
- [web.dev: Optimize long tasks](https://web.dev/articles/optimize-long-tasks)
