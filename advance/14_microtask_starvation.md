# Question 14: Microtask Starvation

## 1. Interview Question

What is microtask starvation (and its Node.js cousin, `process.nextTick` starvation)? How can promise-heavy code freeze a page or a server without any synchronous infinite loop, and how do you detect and prevent it?

## 2. Short Interview Answer

Because the event loop **drains the microtask queue completely** before taking the next task or rendering, a microtask that **keeps scheduling new microtasks** prevents everything else from running: timers, input events, network callbacks, and rendering are **starved**. This can happen without an obvious `while (true)`: a recursive function that `await`s already-resolved values, a promise-based loop over a huge synchronous data source, a polling loop that awaits a cached value, or an async iterator whose items are always immediately available. To the user, the page freezes exactly as if a synchronous loop were running. In Node.js, the same applies to recursive **`process.nextTick`**, which also starves I/O (Node documents this explicitly). Prevention: **yield to the task queue** periodically (`setTimeout`, `setImmediate`, `MessageChannel`, `scheduler.yield()`), bound loops, make async sources genuinely asynchronous, and move CPU-heavy work to workers. Detection: the Performance panel shows a single enormous task full of microtasks; Node.js shows **event loop delay** spikes (`perf_hooks.monitorEventLoopDelay`).

## 3. Detailed Explanation

### Why it happens

```mermaid
flowchart TD
    T["Task finishes"] --> C{"Microtask queue empty?"}
    C -->|"no"| R["Run microtask"]
    R --> N["Microtask queues another microtask<br/>(await resolved value, recursive then)"]
    N --> C
    C -->|"yes (never reached)"| NEXT["Timers, input, I/O, rendering"]

    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    classDef loop fill:#fecaca,stroke:#b91c1c,color:#000
    classDef q fill:#fde68a,stroke:#b45309,color:#000
    class T,NEXT ok
    class R,N loop
    class C q
```

**Reading the diagram:** the red loop never lets the queue become empty, so the green "next" box is never reached. There is no limit on how many microtasks run per checkpoint.

### Hidden sources of starvation

| Pattern | Why it starves |
|---|---|
| `async` recursion with `await` on resolved values | Each `await` is a microtask; no task boundary is ever crossed |
| `while (await queue.next())` over an in-memory queue | Items are always available, so every iteration resolves immediately |
| Retry loops without delay (`catch → retry` immediately) | Each retry is a microtask |
| Recursive `process.nextTick` | nextTick queue drains before I/O |
| Large `Promise.all` over synchronous work | All work happens in microtasks in one checkpoint |

### `await` is not a yield to the browser

A common misconception is that adding `await` makes a long loop "non-blocking". `await` only defers to a **microtask**; if the awaited value is already available, the page still cannot render or process input until the whole loop finishes.

## 4. Code Examples

### Example 1: Starvation without a synchronous loop

```javascript
let iterations = 0;
const start = Date.now();

setTimeout(() => {
  console.log(`timer ran after ${Date.now() - start}ms, iterations: ${iterations}`);
}, 0);

async function spin() {
  while (iterations < 2_000_000) {
    iterations++;
    await null; // looks async, but each iteration is just a microtask
  }
}

spin().then(() => console.log("spin finished"));
```

**Expected output (timing varies)**

```text
spin finished
timer ran after 150ms, iterations: 2000000
```

**Explanation:** the timer was due immediately but could not run until all two million microtask iterations finished. In a browser, the page would be frozen for the same duration.

### Example 2: Yielding to the task queue

```javascript
const yieldToEventLoop = () => new Promise((resolve) => setTimeout(resolve, 0));

let processed = 0;
const start = Date.now();

setTimeout(() => {
  console.log(`timer ran after ${Date.now() - start}ms, processed: ${processed}`);
}, 0);

async function processAll(total, chunkSize = 50_000) {
  while (processed < total) {
    const end = Math.min(processed + chunkSize, total);
    while (processed < end) processed++;   // do a chunk of work
    await yieldToEventLoop();              // real yield: a task boundary
  }
}

processAll(2_000_000).then(() => console.log("done"));
```

**Expected output (timing varies)**

```text
timer ran after 2ms, processed: 50000
done
```

**Explanation:** after the first chunk, the loop awaits a **timer task**, allowing the pending timer (and in browsers, input and rendering) to run. Choose chunk sizes so each chunk takes a few milliseconds.

### Example 3: `process.nextTick` starvation in Node.js

```javascript
// Node.js
import { readFile } from "node:fs";

let ticks = 0;
function recursiveTick() {
  if (++ticks < 1_000_000) process.nextTick(recursiveTick);
}

readFile(import.meta.filename ?? process.argv[1], () => {
  console.log(`I/O callback after ${ticks} nextTicks`); // only after all ticks
});
recursiveTick();

// ✅ Use setImmediate for recursive deferral that must let I/O run
let immediates = 0;
function recursiveImmediate() {
  if (++immediates < 1_000) setImmediate(recursiveImmediate);
}
recursiveImmediate();
```

**Explanation:** Node's documentation warns that recursive `nextTick` calls can starve I/O because the event loop cannot reach the poll phase. `setImmediate` callbacks run once per loop iteration, so I/O gets a chance in between.

### Example 4: An in-memory async queue that starves consumers

```javascript
class AsyncQueue {
  #items = [];
  #waiters = [];

  push(item) {
    const waiter = this.#waiters.shift();
    if (waiter) waiter(item);
    else this.#items.push(item);
  }

  next() {
    if (this.#items.length > 0) return Promise.resolve(this.#items.shift()); // immediate
    return new Promise((resolve) => this.#waiters.push(resolve));
  }
}

const queue = new AsyncQueue();
for (let i = 0; i < 100_000; i++) queue.push(i);

async function consume() {
  let count = 0;
  while (count < 100_000) {
    await queue.next(); // always resolved: never yields to tasks
    count++;
    if (count % 10_000 === 0) await new Promise((r) => setTimeout(r, 0)); // ✅ periodic yield
  }
  return count;
}

consume().then((count) => console.log("consumed", count)); // "consumed 100000"
```

**Explanation:** when a producer outpaces the consumer, every `await queue.next()` resolves immediately. Without the periodic yield, the consumer monopolizes the thread. Stream libraries apply similar yielding and backpressure.

### Example 5: Detecting event loop blocking in Node.js

```javascript
import { monitorEventLoopDelay } from "node:perf_hooks";

const histogram = monitorEventLoopDelay({ resolution: 10 });
histogram.enable();

setTimeout(() => {
  histogram.disable();
  const p99ms = histogram.percentile(99) / 1e6; // nanoseconds → milliseconds
  console.log(`event loop delay p99: ${p99ms.toFixed(1)}ms`);
  if (p99ms > 100) console.warn("Event loop is being blocked");
}, 1000);

// Simulate starvation for ~200ms
(async () => {
  const end = Date.now() + 200;
  while (Date.now() < end) await null;
})();
```

**Explanation:** the event loop delay histogram measures how late timers fire; microtask starvation appears as large delays even though the CPU-heavy code is "async". Export this metric to monitoring for production services.

## 5. Real-World Use Cases

- **Data processing in the browser:** CSV/JSON parsing loops written with `await` that still freeze the UI.
- **Node.js servers:** request handlers that process large arrays with async helpers, causing latency spikes for other requests.
- **Libraries:** stream and queue implementations that must yield when data is always available.
- **Monitoring:** event loop lag alerts in production.

## 6. Common Interview Follow-Up Questions

**Q: Does adding `await` inside a loop prevent blocking?**
A: No, if the awaited values are already resolved. Only awaiting a task-based delay (or genuinely async I/O) yields.

**Q: How is microtask starvation different from a synchronous infinite loop?**
A: The effect is the same (nothing else runs), but stack traces and profiles show many short microtasks instead of one long function.

**Q: Why does Node.js recommend `setImmediate` over `process.nextTick` for recursion?**
A: `nextTick` runs before I/O and can starve it; `setImmediate` runs once per loop iteration after I/O polling.

**Q: How do you detect it?**
A: Browser: Performance panel long tasks; Node.js: event loop delay metrics and CPU profiles.

## 7. Common Mistakes and Best Practices

- **Mistake:** believing `async` code is automatically non-blocking.
- **Mistake:** immediate retries in a loop on failure.
- **Mistake:** recursive `process.nextTick`.
- **Best practice:** yield with tasks (`setTimeout`, `setImmediate`, `scheduler.yield`) in long loops.
- **Best practice:** move CPU-heavy work to workers; monitor event loop delay.

## 8. Key Takeaways

- The microtask queue drains completely; self-replenishing microtasks block everything.
- `await` on resolved values does not yield to tasks, rendering, or I/O.
- Recursive `process.nextTick` starves Node.js I/O.
- Yield periodically with task-based scheduling.
- Detect via long tasks in profiles and event loop delay metrics.

## References

- [MDN: In depth: Microtasks and the JavaScript runtime environment](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide/In_depth)
- [Node.js: The Node.js Event Loop (process.nextTick)](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [Node.js: Don't Block the Event Loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
- [Node.js: perf_hooks.monitorEventLoopDelay](https://nodejs.org/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions)
- [web.dev: Optimize long tasks](https://web.dev/articles/optimize-long-tasks)
