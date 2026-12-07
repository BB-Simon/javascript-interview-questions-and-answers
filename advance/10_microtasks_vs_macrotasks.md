# Question 10: Microtasks vs Macrotasks

## 1. Interview Question

What is the precise difference between microtasks and macrotasks (tasks)? Which APIs schedule each, how do `await` and promise resolution create microtasks, and how do you reason about complex ordering puzzles, including Node.js's `process.nextTick` and `setImmediate`?

## 2. Short Interview Answer

A **task (macrotask)** is a unit of work the event loop picks **one at a time** from a task queue: running a script, a timer callback, an event dispatch, a `MessageChannel` message, an I/O callback. A **microtask** is a smaller job that runs **after the current task (or callback) finishes and before the next task or rendering**; the microtask queue is **drained completely**, including microtasks added during draining. Microtasks come from **promise reactions** (`then`/`catch`/`finally`), **`await` continuations**, **`queueMicrotask`**, and **`MutationObserver`**. Key consequences: promise callbacks always run before `setTimeout(fn, 0)`; a recursive microtask chain can **starve** tasks and rendering; and the number of microtask "ticks" a promise chain takes determines ordering between independent chains (for example, `await` of a native promise takes 1 tick, but **returning a promise from a `then` handler** or **resolving with a thenable** adds **2 extra ticks**). In Node.js, **`process.nextTick`** callbacks run in their own queue **before** promise microtasks, and `setImmediate` runs in the **check phase** after I/O polling.

## 3. Detailed Explanation

### Scheduling APIs

| Microtask | Task (macrotask) |
|---|---|
| `Promise.prototype.then/catch/finally` reactions | `setTimeout`, `setInterval` |
| `await` continuation | UI events (`click`, `keydown`) |
| `queueMicrotask(fn)` | `MessageChannel` / `postMessage` |
| `MutationObserver` callbacks | Network/I/O callbacks, `setImmediate` (Node) |
| (Node) `process.nextTick` — separate, higher-priority queue | Script evaluation, `requestAnimationFrame`* |

\* rAF callbacks are not tasks in the spec; they run in the rendering steps. They are listed here because they are not microtasks.

### Ticks taken by promise patterns

| Pattern | Extra microtask ticks before the continuation runs |
|---|---|
| `await nonPromiseValue` | 1 |
| `await nativePromise` (already resolved) | 1 (since the 2019 optimization) |
| `.then` on a resolved promise | 1 |
| `resolve(otherPromise)` / returning a promise from `then` | +2 (NewPromiseResolveThenableJob, then the inner `then`) |
| `await thenable` (non-native) | +2 |

### Node.js ordering between queues

```mermaid
flowchart LR
    CB["Current callback / script finishes"] --> NT["process.nextTick queue<br/>(drained fully)"]
    NT --> PM["Promise microtask queue<br/>(drained fully)"]
    PM --> CHK{"More nextTicks<br/>queued?"}
    CHK -->|"yes"| NT
    CHK -->|"no"| NEXT["Next libuv phase / callback<br/>(timers, poll, check: setImmediate...)"]

    classDef cur fill:#e5e7eb,stroke:#374151,color:#000
    classDef nt fill:#fecaca,stroke:#b91c1c,color:#000
    classDef pm fill:#bbf7d0,stroke:#15803d,color:#000
    classDef q fill:#fde68a,stroke:#b45309,color:#000
    classDef next fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class CB cur
    class NT nt
    class PM pm
    class CHK q
    class NEXT next
```

**Reading the diagram:** in Node.js (CommonJS context), after each callback, all `nextTick` callbacks run, then all promise microtasks, repeating until both queues are empty, before moving to the next callback or event loop phase. In ES modules, the module itself is evaluated inside a promise job, so a top-level `process.nextTick` can run after promise callbacks queued at the top level.

## 4. Code Examples

### Example 1: The ordering puzzle

```javascript
console.log("1 script start");

setTimeout(() => console.log("8 setTimeout"), 0);

Promise.resolve()
  .then(() => console.log("4 promise 1"))
  .then(() => console.log("6 promise 2"));

queueMicrotask(() => console.log("5 queueMicrotask"));

(async () => {
  console.log("2 async start");
  await undefined;
  console.log("5b after await");
  await new Promise((resolve) => setTimeout(resolve, 0));
  console.log("9 after awaited timer");
})();

console.log("3 script end");
```

**Expected output**

```text
1 script start
2 async start
3 script end
4 promise 1
5 queueMicrotask
5b after await
6 promise 2
8 setTimeout
9 after awaited timer
```

**Explanation:** the microtask queue after the script is `[promise 1, queueMicrotask, after await]` in the order they were queued. Running `promise 1` queues `promise 2` at the end. All microtasks drain before the first timer. The async function's second `await` waits for a timer created **after** the first timer, so it runs last.

### Example 2: Returning a promise from `then` costs extra ticks

```javascript
const log = [];

Promise.resolve()
  .then(() => {
    log.push("A1");
    return Promise.resolve("value"); // returning a promise: +2 ticks
  })
  .then(() => log.push("A2"));

Promise.resolve()
  .then(() => log.push("B1"))
  .then(() => log.push("B2"))
  .then(() => log.push("B3"))
  .then(() => log.push("B4"));

setTimeout(() => console.log(log.join(" ")), 0);
// "A1 B1 B2 B3 A2 B4"
```

**Explanation:** chain A's second handler waits for the returned promise to be "adopted", which takes two extra microtask ticks (one job to call `then` on the returned promise, one to resolve the outer promise). Meanwhile chain B advances. Do not write code that depends on these details; but understanding them explains surprising orderings.

### Example 3: `async` function return vs `return await`

```javascript
const log = [];

async function direct() {
  return Promise.resolve("direct");     // resolves outer promise with a promise: extra ticks
}

async function awaited() {
  return await Promise.resolve("awaited"); // await first: fewer ticks
}

direct().then((v) => log.push(v));
awaited().then((v) => log.push(v));

setTimeout(() => console.log(log), 0); // ['awaited', 'direct']
```

**Explanation:** although `direct` was called first, its result arrives later because the async function's promise is resolved with another promise (thenable job + then). Semantically both are fine; the difference matters only for ordering puzzles (and `return await` also matters for `try/catch`, as covered in the intermediate level).

### Example 4: `MutationObserver` callbacks are microtasks

```javascript
// Browser only
const target = document.createElement("div");
const log = [];

new MutationObserver(() => log.push("mutation observer")).observe(target, { attributes: true });

setTimeout(() => log.push("timeout"), 0);
target.setAttribute("data-x", "1");
target.setAttribute("data-x", "2"); // batched: the observer is called once
Promise.resolve().then(() => log.push("promise"));

setTimeout(() => console.log(log), 10);
// ['mutation observer', 'promise', 'timeout']
```

**Explanation:** mutation records are delivered in a microtask queued at the first mutation, batching multiple synchronous mutations into one callback. That is why it runs before the later-queued promise and before the timer.

### Example 5: Node.js `nextTick` vs promises vs `setImmediate`

```javascript
// Save as order.cjs and run with: node order.cjs
setTimeout(() => console.log("timeout"), 0);
setImmediate(() => console.log("immediate"));
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
console.log("sync");
```

**Expected output**

```text
sync
nextTick
promise
timeout
immediate
```

**Explanation:** `nextTick` runs before promise microtasks in CommonJS. The order of `timeout` and `immediate` from the main module is **not guaranteed** (it depends on whether the 1 ms timer threshold has elapsed when the loop starts); inside an I/O callback, `setImmediate` always runs first. In an `.mjs` file, `promise` may print before `nextTick`, because the module body itself runs inside a microtask.

## 5. Real-World Use Cases

- **Batching updates:** frameworks queue a microtask to flush state changes once per tick (Vue's `nextTick`).
- **Yielding correctly:** using a task (`setTimeout`, `MessageChannel`, `scheduler.yield`) when you need the browser to render or process input; a microtask will not yield.
- **Debugging flaky tests:** understanding why `await flushPromises()` or fake timers are needed.
- **Node.js libraries:** using `process.nextTick` to emit events after the caller attached listeners (and `queueMicrotask` in modern code).

## 6. Common Interview Follow-Up Questions

**Q: Can a microtask yield to rendering?**
A: No. Rendering happens only after the microtask queue is empty. Use a task or rAF to yield.

**Q: Why does `process.nextTick` exist if microtasks exist?**
A: It predates promises in Node.js; it is used for deferring work until the current operation completes but before I/O. Node docs recommend `queueMicrotask` for most new code.

**Q: Why can returning a promise from `then` change ordering?**
A: Adopting a thenable requires extra jobs (two ticks) compared with returning a plain value.

**Q: Is `setTimeout(fn, 0)` or `setImmediate` first in Node.js?**
A: Nondeterministic in the main module; inside I/O callbacks, `setImmediate` is first.

## 7. Common Mistakes and Best Practices

- **Mistake:** using microtasks to "break up" long work (they block rendering just as much).
- **Mistake:** writing code that depends on precise tick counts between independent promise chains.
- **Mistake:** recursive `process.nextTick` that starves I/O.
- **Best practice:** use explicit sequencing (`await`) instead of relying on queue order.
- **Best practice:** use tasks for yielding, microtasks for "right after this, before anything else".

## 8. Key Takeaways

- Tasks run one per loop iteration; microtasks drain fully after each task/callback.
- Promises, `await`, `queueMicrotask`, and `MutationObserver` use microtasks.
- Adopting promises/thenables adds extra microtask ticks.
- Node.js: `nextTick` queue before promise queue; `setImmediate` in the check phase.
- Don't depend on fine-grained ordering in production code; sequence explicitly.

## References

- [MDN: In depth: Microtasks and the JavaScript runtime environment](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide/In_depth)
- [Jake Archibald: Tasks, microtasks, queues and schedules](https://jakearchibald.com/2015/tasks-microtasks-queues-and-schedules/)
- [V8 blog: Faster async functions and promises](https://v8.dev/blog/fast-async)
- [Node.js: The Node.js Event Loop, process.nextTick()](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [ECMAScript spec: NewPromiseResolveThenableJob](https://tc39.es/ecma262/#sec-newpromiseresolvethenablejob)
