# Question 32: Promise States, Chaining, and Microtask Scheduling

## 1. Interview Question

Explain promise states and how promise chaining works. What does each `.then` return, what happens when a handler returns a value, a promise, or throws, and when exactly do promise callbacks run?

## 2. Short Interview Answer

A promise starts **pending** and settles once into **fulfilled** (with a value) or **rejected** (with a reason). Every call to `.then`, `.catch`, or `.finally` **returns a new promise**, which is what makes chaining possible. The new promise is settled based on what the handler does: if the handler **returns a value**, the next promise fulfills with that value; if it **returns a promise (or thenable)**, the next promise **adopts** its eventual state; if it **throws**, the next promise rejects with the error. If a handler for the current state is missing (for example, no rejection handler), the state **passes through** unchanged to the next promise. Promise handlers always run **asynchronously** as **microtasks**: after the current synchronous code finishes, and before timers and other tasks. Within one turn, all queued microtasks run in order, including any new ones they add.

## 3. Detailed Explanation

### States

| State | Meaning | Settled? |
|---|---|---|
| Pending | Operation in progress | No |
| Fulfilled | Completed with a value | Yes (permanent) |
| Rejected | Failed with a reason | Yes (permanent) |

"Resolved" is sometimes used loosely; technically, a promise is "resolved" when its fate is locked in, which includes being resolved **to another pending promise**.

### What the next promise becomes

| Handler outcome | Promise returned by `.then` |
|---|---|
| Returns a plain value `v` | Fulfilled with `v` |
| Returns nothing | Fulfilled with `undefined` |
| Returns a promise/thenable `p` | Follows `p` (fulfills/rejects like `p`) |
| Throws an error `e` | Rejected with `e` |
| No handler for this state | Same state and value as the previous promise (pass-through) |

### Execution and microtask scheduling

```mermaid
sequenceDiagram
    autonumber
    participant Sync as Synchronous code
    participant P1 as promise p1
    participant MQ as Microtask queue
    participant TQ as Task queue (timers)

    Sync->>TQ: setTimeout(cb) → timer task queued later
    Sync->>P1: p1 = Promise.resolve(1)
    Sync->>P1: p1.then(h1) → p1 already fulfilled → queue h1
    P1->>MQ: [h1]
    Sync->>Sync: console.log("sync done")
    Note over Sync: Call stack empty → drain microtasks
    MQ->>Sync: run h1(1) → returns 2 → p2 fulfilled → queue h2
    MQ->>Sync: run h2(2) → returns 3
    Note over MQ: Microtask queue empty
    TQ->>Sync: run timer callback
```

**Reading the diagram:** registering `.then` on an already-fulfilled promise does not run the handler immediately; it queues a **microtask**. After the synchronous code finishes, the event loop drains **all** microtasks (including the ones added while draining, such as `h2`) before running the next timer task.

### The executor is synchronous

In `new Promise((resolve, reject) => { ... })`, the function you pass (the **executor**) runs **immediately and synchronously**. Only the reactions (`then`/`catch`/`finally` handlers) are asynchronous.

## 4. Code Examples

### Example 1: Classic ordering question

```javascript
console.log("1");

setTimeout(() => console.log("6"), 0);

const promise = new Promise((resolve) => {
  console.log("2");          // executor runs synchronously
  resolve("value");
  console.log("3");          // still runs: resolve does not stop the executor
});

promise.then(() => console.log("5"));

console.log("4");
```

**Expected output**

```text
1
2
3
4
5
6
```

**Explanation:** the executor runs immediately (2, 3). `resolve` does not interrupt the executor. The `.then` handler is queued as a microtask and runs after the synchronous code (5), before the timer task (6).

### Example 2: What each handler returns

```javascript
Promise.resolve(1)
  .then((value) => value + 1)                        // returns 2
  .then((value) => Promise.resolve(value * 10))      // returns a promise of 20
  .then((value) => {
    console.log("got", value);                       // "got 20"
    // returns nothing → next value is undefined
  })
  .then((value) => {
    console.log("undefined?", value === undefined);  // true
    throw new Error("boom");
  })
  .then(() => console.log("skipped"))                // skipped: previous rejected
  .catch((error) => {
    console.log("caught", error.message);            // "caught boom"
    return "recovered";
  })
  .then((value) => console.log(value));              // "recovered"
```

**Explanation:** each step's outcome decides the next promise's state. Returning a promise "unwraps" it (the next handler receives `20`, not a promise). After `.catch` handles the error and returns a value, the chain is **fulfilled** again: `.catch` is just `.then(undefined, handler)`.

### Example 3: Forgetting to return breaks the chain

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

delay(10, "first")
  .then((value) => {
    delay(50, `${value} → second`); // ❌ not returned
  })
  .then((value) => console.log("without return:", value)); // undefined, immediately

delay(10, "first")
  .then((value) => delay(50, `${value} → second`)) // ✅ returned
  .then((value) => console.log("with return:", value)); // "first → second"
```

**Explanation:** without `return`, the handler returns `undefined`, so the next `.then` runs right away and does not wait for the inner promise. The inner promise is "floating": if it rejected, nothing would handle the error.

### Example 4: Chaining vs branching

```javascript
const base = Promise.resolve(1);

// Branching: both handlers receive the SAME value from base
base.then((v) => console.log("branch A:", v + 1)); // 2
base.then((v) => console.log("branch B:", v + 2)); // 3

// Chaining: each handler receives the PREVIOUS handler's result
base
  .then((v) => v + 1)
  .then((v) => v + 2)
  .then((v) => console.log("chain:", v));          // 4
```

**Explanation:** calling `.then` twice on the same promise registers two independent handlers. Chaining calls `.then` on the **new** promise each time. Confusing the two is a common source of bugs.

### Example 5: Microtasks run before timers, even when queued later

```javascript
setTimeout(() => console.log("timeout"), 0);

Promise.resolve()
  .then(() => {
    console.log("microtask 1");
    Promise.resolve().then(() => console.log("microtask 3 (queued during 1)"));
  })
  .then(() => console.log("microtask 2"));

queueMicrotask(() => console.log("queueMicrotask"));
```

**Expected output**

```text
microtask 1
queueMicrotask
microtask 3 (queued during 1)
microtask 2
timeout
```

**Explanation:** the queue starts with `[microtask 1, queueMicrotask]`. Running microtask 1 queues "microtask 3" and resolves the promise returned by the first `.then`, which queues "microtask 2" (in that order). The queue is drained completely, in FIFO order, before the timer runs.

### Example 6: `finally` passes values through

```javascript
Promise.resolve("data")
  .finally(() => {
    console.log("cleanup");   // runs, receives no arguments
    return "ignored";         // return value is ignored
  })
  .then((value) => console.log(value)); // "data"

Promise.reject(new Error("fail"))
  .finally(() => console.log("cleanup after failure"))
  .catch((error) => console.log(error.message)); // "fail"
```

**Explanation:** `finally` is for cleanup. It does not change the value or the error passing through (unless the `finally` handler itself throws or returns a rejected promise).

## 5. Real-World Use Cases

- **API calls:** `fetch(url).then((res) => res.json()).then(render).catch(showError).finally(hideSpinner)`.
- **Sequential workflows:** upload file → save metadata → notify user.
- **Debugging ordering bugs:** understanding microtask timing explains why state updates appear "later" than expected.
- **Library design:** returning promises from every async function so callers can chain and handle errors.

## 6. Common Interview Follow-Up Questions

**Q: What does `.then` return?**
A: Always a new promise.

**Q: Is the executor function synchronous?**
A: Yes. Only the handlers are asynchronous.

**Q: What happens when you call `resolve` twice or `resolve` then `reject`?**
A: Only the first call matters; later calls are ignored.

**Q: Why do promise callbacks run before `setTimeout(..., 0)` callbacks?**
A: Promise reactions are microtasks, and the microtask queue is fully drained before the event loop takes the next task (such as a timer callback).

**Q: What is a thenable?**
A: Any object with a `then` method. Promises adopt the state of thenables returned from handlers, which allows interoperability between promise libraries.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting `return` inside `.then`.
- **Mistake:** nesting `.then` calls instead of chaining.
- **Mistake:** assuming `resolve()` stops the executor.
- **Mistake:** branching off the same promise when chaining was intended.
- **Best practice:** always return promises from handlers and end chains with `.catch`.
- **Best practice:** use `async`/`await` for long sequences to improve readability.

## 8. Key Takeaways

- Promises: pending → fulfilled or rejected, permanently.
- `.then`/`.catch`/`.finally` always return new promises.
- Returned values fulfill the next promise; returned promises are adopted; thrown errors reject.
- Handlers run as microtasks: after synchronous code, before timers.
- Always return inner promises to keep chains connected.

## References

- [MDN: Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)
- [MDN: Promise.prototype.then()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/then)
- [MDN: Using microtasks in JavaScript with queueMicrotask()](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide)
- [JavaScript.info: Promises chaining](https://javascript.info/promise-chaining)
- [JavaScript.info: Microtasks](https://javascript.info/microtask-queue)
