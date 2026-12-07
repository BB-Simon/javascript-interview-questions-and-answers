# Question 21: `AbortController` and Cancellation

## 1. Interview Question

Promises cannot be cancelled, so how do you cancel asynchronous work in JavaScript? Explain `AbortController` and `AbortSignal`, how to make your own APIs cancellable, how to combine signals and timeouts, and how cancellation propagates through layers of an application.

## 2. Short Interview Answer

A promise represents a **result**, not the operation, so it has no `cancel` method. JavaScript's standard cancellation mechanism is **`AbortController`**: the controller owns an **`AbortSignal`** (`controller.signal`), and calling **`controller.abort(reason)`** sets `signal.aborted = true`, stores `signal.reason`, and dispatches an **`abort` event**. APIs that accept a `signal` (`fetch`, `addEventListener`, Node.js `fs`/`stream`/`timers/promises`/`child_process`, `events.once`) stop their work and **reject with an `AbortError`** (or with the given reason). Helpers: **`AbortSignal.timeout(ms)`** (rejects with a `TimeoutError`), **`AbortSignal.any([signals])`** to combine signals (user cancel **or** timeout), and **`signal.throwIfAborted()`**. To make your own function cancellable: accept a `signal` option, **check it before starting**, **listen for `abort`** to stop timers, requests, or loops and reject, **pass it down** to every nested async call, and **remove listeners** when done to avoid leaks. Cancellation is cooperative: code must check or listen for the signal; nothing is forcibly interrupted.

## 3. Detailed Explanation

### How cancellation flows

```mermaid
flowchart LR
    UI["User clicks 'Cancel'<br/>or component unmounts"] --> C["controller.abort(reason)"]
    T["AbortSignal.timeout(5000)"] --> ANY["AbortSignal.any([...])"]
    C --> S["controller.signal"]
    S --> ANY
    ANY --> SVC["service.search(query, { signal })"]
    SVC --> F["fetch(url, { signal })"]
    SVC --> D["delay(ms, { signal })"]
    SVC --> L["processing loop:<br/>signal.throwIfAborted()"]
    F -->|"rejects AbortError"| ERR["Caller: catch → ignore AbortError,<br/>handle TimeoutError, rethrow others"]
    D --> ERR
    L --> ERR

    classDef trigger fill:#fde68a,stroke:#b45309,color:#000
    classDef signal fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef work fill:#bbf7d0,stroke:#15803d,color:#000
    classDef err fill:#fecaca,stroke:#b91c1c,color:#000
    class UI,C,T trigger
    class S,ANY signal
    class SVC,F,D,L work
    class ERR err
```

**Reading the diagram:** one signal (possibly a combination of user cancellation and a timeout) is threaded through every layer. Each operation stops in its own way and rejects; the caller distinguishes expected cancellations from real failures.

### API summary

| API | Purpose |
|---|---|
| `new AbortController()` | Create a controller |
| `controller.abort(reason?)` | Abort; default reason is a `DOMException` named `AbortError` |
| `signal.aborted`, `signal.reason` | Current state |
| `signal.addEventListener("abort", fn, { once: true })` | React to abort |
| `signal.throwIfAborted()` | Throw `signal.reason` if aborted |
| `AbortSignal.timeout(ms)` | Signal that aborts with `TimeoutError` after `ms` |
| `AbortSignal.any(signals)` | Aborts when any input signal aborts |
| `AbortSignal.abort(reason)` | Already-aborted signal |

### Error names

| Cause | Typical `error.name` |
|---|---|
| `controller.abort()` | `AbortError` |
| `AbortSignal.timeout()` | `TimeoutError` |
| `controller.abort(customError)` | Whatever you passed |

## 4. Code Examples

### Example 1: Cancelling `fetch`

```javascript
const controller = new AbortController();

const request = fetch("https://example.com/large-report", { signal: controller.signal })
  .then((response) => response.text())
  .catch((error) => {
    if (error.name === "AbortError") return "request was cancelled";
    throw error;
  });

controller.abort();             // e.g. user navigated away
console.log(await request);     // "request was cancelled"
```

**Explanation:** aborting stops the network request (and body download) and rejects the promise. Treating `AbortError` as an expected outcome avoids noisy error logs.

### Example 2: A cancellable delay and a cancellable function

```javascript
function delay(ms, { signal } = {}) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function processBatch(items, { signal } = {}) {
  const done = [];
  for (const item of items) {
    signal?.throwIfAborted();        // check between units of work
    await delay(10, { signal });     // pass the signal down
    done.push(item);
  }
  return done;
}

const controller = new AbortController();
setTimeout(() => controller.abort(new Error("user cancelled")), 25);

try {
  await processBatch([1, 2, 3, 4, 5], { signal: controller.signal });
} catch (error) {
  console.log(error.message); // "user cancelled"
}
```

**Explanation:** the function checks the signal between steps and passes it to nested operations so an in-progress delay stops immediately. Removing the listener on normal completion prevents accumulating listeners on long-lived signals.

### Example 3: Timeouts and combined signals

```javascript
async function fetchWithPolicy(url, { signal, timeoutMs = 5000 } = {}) {
  const combined = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);

  try {
    const response = await fetch(url, { signal: combined });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    if (error.name === "TimeoutError") throw new Error(`Timed out after ${timeoutMs}ms`, { cause: error });
    throw error; // AbortError (user) and other errors propagate unchanged
  }
}

const userCancel = new AbortController();
userCancel.abort();
await fetchWithPolicy("https://example.com/api", { signal: userCancel.signal })
  .catch((error) => console.log(error.name)); // "AbortError"
```

**Explanation:** `AbortSignal.any` (Node.js 20.3+, modern browsers) aborts when either the user cancels or the timeout fires. Distinguishing `TimeoutError` from `AbortError` lets the UI show "slow connection" vs nothing.

### Example 4: Cancelling stale requests (search-as-you-type)

```javascript
function createSearch(searchApi) {
  let controller = null;
  return async (query) => {
    controller?.abort();                 // cancel the previous search
    controller = new AbortController();
    const { signal } = controller;
    try {
      return await searchApi(query, { signal });
    } catch (error) {
      if (error.name === "AbortError") return null; // superseded
      throw error;
    }
  };
}

const fakeApi = (query, { signal }) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(`results for "${query}"`), 20);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }, { once: true });
  });

const search = createSearch(fakeApi);
const results = await Promise.all([search("j"), search("ja"), search("jav")]);
console.log(results); // [null, null, 'results for "jav"']
```

**Explanation:** only the latest query's result is used, fixing the race where an older, slower response overwrites a newer one. This pattern is common in autocomplete and route data loading.

### Example 5: Cleanup with one signal (listeners, streams, timers)

```javascript
import { setInterval as every } from "node:timers/promises";
import { EventEmitter, once } from "node:events";

const controller = new AbortController();
const { signal } = controller;
const emitter = new EventEmitter();

emitter.on("data", (d) => console.log("data", d)); // regular listener
once(emitter, "ready", { signal }).catch((e) => console.log("once:", e.name));

const ticker = (async () => {
  let ticks = 0;
  try {
    for await (const _ of every(10, null, { signal })) ticks++;
  } catch (error) {
    console.log("ticker stopped:", error.name, "after", ticks >= 1 ? "some ticks" : "0 ticks");
  }
})();

setTimeout(() => controller.abort(), 35);
await ticker;
```

**Expected output**

```text
once: AbortError
ticker stopped: AbortError after some ticks
```

**Explanation:** many Node.js APIs accept `signal`. One `abort()` tears down an interval iterator and a pending `once` wait together, which is ideal for request-scoped or component-scoped work.

## 5. Real-World Use Cases

- **Frontend:** cancelling fetches on unmount (`useEffect` cleanup), route changes, and stale searches.
- **Backend:** propagating client disconnects (`req.on("close")`) to database queries and downstream calls.
- **Timeouts:** enforcing per-request deadlines across service calls.
- **Tooling:** cancelling builds, file watchers, or child processes.

## 6. Common Interview Follow-Up Questions

**Q: Why can't promises be cancelled?**
A: A promise is a read-only view of a future value shared by many consumers; cancelling it would affect others. Cancellation is modeled separately with signals.

**Q: What error does `fetch` reject with when aborted?**
A: A `DOMException` named `AbortError` (or the reason passed to `abort()`); `TimeoutError` for `AbortSignal.timeout`.

**Q: Does aborting stop server-side work?**
A: It closes the connection; the server must detect the disconnect and stop its own work.

**Q: How do you avoid listener leaks on long-lived signals?**
A: Use `{ once: true }` and remove listeners when the operation completes normally.

## 7. Common Mistakes and Best Practices

- **Mistake:** reusing an already-aborted controller (create a new one per operation).
- **Mistake:** not passing the signal down to nested calls.
- **Mistake:** logging `AbortError` as a failure.
- **Mistake:** wrapping `fetch` in `Promise.race` with a timeout without actually aborting it.
- **Best practice:** accept `{ signal }` in every async API you write.
- **Best practice:** use `AbortSignal.timeout` and `AbortSignal.any` for deadlines.

## 8. Key Takeaways

- Cancellation is cooperative and signal-based, not a promise feature.
- `controller.abort()` → `signal.aborted`, `abort` event, `AbortError` rejections.
- Use `AbortSignal.timeout` and `AbortSignal.any` for deadlines and combined causes.
- Thread signals through every layer; check them between steps.
- Distinguish expected cancellations from real errors.

## References

- [MDN: AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)
- [MDN: AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal)
- [MDN: AbortSignal.any()](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/any_static)
- [DOM Standard: Aborting ongoing activities](https://dom.spec.whatwg.org/#aborting-ongoing-activities)
- [Node.js: AbortController](https://nodejs.org/api/globals.html#class-abortcontroller)
