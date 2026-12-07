# Question 37: Event Loop Fundamentals

## 1. Interview Question

What is the event loop? Explain how the call stack, Web APIs (or Node.js APIs), the task (macrotask) queue, and the microtask queue work together, and predict the output of code mixing `setTimeout`, promises, and synchronous logs.

## 2. Short Interview Answer

JavaScript runs on a single thread with one **call stack**. Asynchronous operations (timers, network, DOM events) are handled by the **runtime** (Web APIs in browsers, libuv in Node.js). When they complete, their callbacks are put into a **task queue** (also called the macrotask queue). Promise reactions, `queueMicrotask`, `await` continuations, and `MutationObserver` callbacks go into a separate, higher-priority **microtask queue**. The **event loop** repeats this cycle: (1) take **one task** from the task queue and run it to completion; (2) then **drain the entire microtask queue**, including microtasks added during draining; (3) in browsers, **render** if needed; (4) repeat. Consequences: all synchronous code runs first; promise callbacks run before `setTimeout(..., 0)` callbacks; and a long task or an endless chain of microtasks blocks everything, including rendering.

## 3. Detailed Explanation

### The components

```mermaid
flowchart LR
    subgraph Engine["JS engine"]
        CS["Call stack<br/>(runs one frame at a time)"]
        HEAP["Heap<br/>(objects)"]
    end

    subgraph Runtime["Runtime: Web APIs / libuv"]
        T["Timers"]
        N["Network (fetch, XHR)"]
        E["DOM events / I/O"]
    end

    subgraph Queues["Queues"]
        MQ["Microtask queue<br/>promise reactions, await,<br/>queueMicrotask"]
        TQ["Task queue<br/>setTimeout, events,<br/>I/O callbacks"]
    end

    EL(("Event loop"))

    CS -->|"calls async API"| T
    CS -->|"calls async API"| N
    CS -->|"registers listener"| E
    T -->|"timer done"| TQ
    N -->|"response"| TQ
    E -->|"event fired"| TQ
    CS -->|"promise settles"| MQ
    EL -->|"1: one task when stack empty"| TQ
    EL -->|"2: ALL microtasks"| MQ
    TQ -->|"push callback"| CS
    MQ -->|"push callback"| CS

    classDef engine fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef runtime fill:#fde68a,stroke:#b45309,color:#000
    classDef micro fill:#bbf7d0,stroke:#15803d,color:#000
    classDef task fill:#fecaca,stroke:#b91c1c,color:#000
    classDef loop fill:#e9d5ff,stroke:#7e22ce,color:#000
    class CS,HEAP engine
    class T,N,E runtime
    class MQ micro
    class TQ task
    class EL loop
```

**Reading the diagram:** the engine (blue) executes code. Async work is handed to the runtime (yellow). Finished work queues callbacks: tasks (red) for timers, events, and I/O; microtasks (green) for promises. The event loop (purple) moves callbacks onto the call stack only when it is empty, always draining microtasks before the next task.

### One iteration of the loop

```mermaid
flowchart TD
    A["Call stack empty?"] -->|"yes"| B["Run the oldest TASK<br/>(e.g. setTimeout callback, click handler)"]
    B --> C{"Microtask queue<br/>empty?"}
    C -->|"no"| D["Run next MICROTASK<br/>(may queue more microtasks)"]
    D --> C
    C -->|"yes"| E["Browser: render if needed<br/>(requestAnimationFrame, style, layout, paint)"]
    E --> A

    classDef task fill:#fecaca,stroke:#b91c1c,color:#000
    classDef micro fill:#bbf7d0,stroke:#15803d,color:#000
    classDef render fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef check fill:#fde68a,stroke:#b45309,color:#000
    class B task
    class D micro
    class E render
    class A,C check
```

**Reading the diagram:** the initial script is itself the first task. After each task, microtasks are drained completely, then the browser may render. This is why microtasks run "as soon as possible" but can also starve rendering if they keep adding new ones.

### What goes where

| Microtasks | Tasks (macrotasks) |
|---|---|
| `.then` / `.catch` / `.finally` callbacks | `setTimeout`, `setInterval` |
| Code after `await` | DOM events (click, input) |
| `queueMicrotask(fn)` | Network callbacks, `MessageChannel` |
| `MutationObserver` callbacks | Node.js I/O callbacks, `setImmediate` |
| Node.js `process.nextTick` (separate, even higher-priority queue) | Script execution itself |

## 4. Code Examples

### Example 1: The classic output question

```javascript
console.log("A");

setTimeout(() => console.log("B"), 0);

Promise.resolve()
  .then(() => console.log("C"))
  .then(() => console.log("D"));

queueMicrotask(() => console.log("E"));

console.log("F");
```

**Expected output**

```text
A
F
C
E
D
B
```

**Explanation:**

1. Synchronous: `A`, `F`.
2. Microtask queue after the script: `[C, E]`. Running `C` queues `D` → `[E, D]`.
3. `E`, then `D`.
4. Only then does the event loop take the next task: the timer → `B`.

### Example 2: `async`/`await` in the mix

```javascript
async function first() {
  console.log("2: first start");
  await second();
  console.log("6: first after await");
}

async function second() {
  console.log("3: second");
}

console.log("1: script start");
setTimeout(() => console.log("8: timeout"), 0);
first();
Promise.resolve().then(() => console.log("7: promise then"));
console.log("4: script end");
queueMicrotask(() => console.log("5?"));
```

**Expected output**

```text
1: script start
2: first start
3: second
4: script end
6: first after await
7: promise then
5?
8: timeout
```

**Explanation:** `first` runs synchronously until `await`; `second` also runs synchronously. The continuation after `await` is queued as a microtask (resumption queued first), then the `.then` microtask, then the `queueMicrotask` one (queued last, at the end of the script). The microtask queue runs in FIFO order: 6, 7, 5. Finally the timer task: 8. The label "5?" shows that the order of **queueing**, not the order in the source text, decides microtask order.

### Example 3: Timers inside microtasks and vice versa

```javascript
setTimeout(() => {
  console.log("timeout 1");
  Promise.resolve().then(() => console.log("microtask inside timeout 1"));
}, 0);

setTimeout(() => console.log("timeout 2"), 0);

Promise.resolve().then(() => {
  console.log("microtask 1");
  setTimeout(() => console.log("timeout 3 (queued from microtask)"), 0);
});
```

**Expected output**

```text
microtask 1
timeout 1
microtask inside timeout 1
timeout 2
timeout 3 (queued from microtask)
```

**Explanation:** after each task (timeout 1), microtasks are drained before the next task (timeout 2). Timer 3 was queued last, so it runs last.

### Example 4: A long task blocks everything

```javascript
const start = Date.now();

setTimeout(() => console.log(`timer ran after ${Date.now() - start}ms`), 0);
Promise.resolve().then(() => console.log("microtask still waits for the sync loop"));

while (Date.now() - start < 200) {
  // simulate heavy synchronous work (e.g. parsing a huge JSON)
}
console.log("sync work done");
```

**Expected output (approximately)**

```text
sync work done
microtask still waits for the sync loop
timer ran after 200ms
```

**Explanation:** nothing can interrupt running JavaScript. In a browser, clicks and rendering would also be delayed by 200 ms, hurting responsiveness (INP).

### Example 5: Microtask starvation (what not to do)

```javascript
let count = 0;

function spin() {
  count++;
  if (count < 100_000) queueMicrotask(spin); // keeps the microtask queue non-empty
}

setTimeout(() => console.log("timer finally runs, count =", count), 0);
queueMicrotask(spin);
```

**Expected output**

```text
timer finally runs, count = 100000
```

**Explanation:** the timer cannot run until all 100,000 microtasks finish, because the microtask queue must be empty before the next task. An infinite version would freeze the page completely. To yield to timers and rendering, schedule chunks with `setTimeout` (a task) instead.

## 5. Real-World Use Cases

- **Debugging ordering bugs:** state updated in a `.then` is not visible to synchronous code that runs right after.
- **UI responsiveness:** splitting long tasks so the browser can render between them.
- **Framework internals:** Vue's `nextTick` and React's batching use microtasks to group updates.
- **Testing:** fake timers and "flush promises" helpers depend on understanding the queues.

## 6. Common Interview Follow-Up Questions

**Q: Why does a promise callback run before `setTimeout(fn, 0)`?**
A: Promise reactions are microtasks, which are drained right after the current task, before the event loop picks the next task.

**Q: Is the event loop part of the JavaScript engine?**
A: No. It is provided by the host (browser or Node.js). The engine (V8) only executes code and manages the microtask queue it is given.

**Q: Does `setTimeout(fn, 0)` run after exactly 0 ms?**
A: No. It is a minimum delay; browsers clamp nested timers to at least 4 ms after 5 levels of nesting, and the callback waits for the stack and microtasks.

**Q: How is the Node.js event loop different?**
A: It has phases (timers, poll, check, close callbacks) plus `process.nextTick` and promise microtasks between callbacks. The advanced level covers this.

## 7. Common Mistakes and Best Practices

- **Mistake:** believing `setTimeout(fn, 0)` runs immediately.
- **Mistake:** recursive microtasks that block rendering.
- **Mistake:** heavy synchronous work on the main thread.
- **Best practice:** break up long tasks; offload CPU-heavy work to workers.
- **Best practice:** to predict output: run sync code, then all microtasks (FIFO, including new ones), then one task, then microtasks again.

## 8. Key Takeaways

- One call stack; async work is done by the runtime.
- Tasks: timers, events, I/O. Microtasks: promises, `await`, `queueMicrotask`.
- After each task, the microtask queue is drained completely, then the browser may render.
- Synchronous code always finishes before any queued callback.
- Long tasks and endless microtasks block the page.

## References

- [MDN: JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [MDN: Using microtasks with queueMicrotask()](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide)
- [JavaScript.info: Event loop: microtasks and macrotasks](https://javascript.info/event-loop)
- [HTML Standard: Event loops](https://html.spec.whatwg.org/multipage/webappapis.html#event-loops)
- [Jake Archibald: Tasks, microtasks, queues and schedules](https://jakearchibald.com/2015/tasks-microtasks-queues-and-schedules/)
