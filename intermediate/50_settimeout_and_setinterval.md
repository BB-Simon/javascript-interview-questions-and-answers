# Question 50: `setTimeout` and `setInterval`

## 1. Interview Question

How do `setTimeout` and `setInterval` work? Why is the delay not guaranteed, what are the problems with `setInterval`, and how do you build reliable polling and cancellation?

## 2. Short Interview Answer

**`setTimeout(fn, delay, ...args)`** schedules `fn` to run **once** after **at least** `delay` milliseconds; **`setInterval(fn, delay)`** schedules it **repeatedly** every `delay` ms. Both return an ID used with `clearTimeout`/`clearInterval` to cancel. The delay is a **minimum**, not a guarantee: when the timer expires, the callback is queued as a **task** and runs only when the call stack is empty and microtasks are drained, so long-running code delays it. Browsers also **clamp** nested timers to at least 4 ms and **throttle** timers in background tabs (often to once per second or less). `setInterval` problems: it does not wait for the previous callback's async work to finish, so slow operations can **overlap**; timing drifts; and forgotten intervals leak memory and keep running. For polling, prefer a **recursive `setTimeout`** that schedules the next run after the current one completes. For animations, use `requestAnimationFrame`. In Node.js, timers return `Timeout` objects that keep the process alive unless `unref()` is called.

## 3. Detailed Explanation

### Timer lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant JS as Call stack
    participant T as Timer (runtime)
    participant Q as Task queue

    JS->>T: setTimeout(cb, 100)
    T-->>JS: returns id immediately
    JS->>JS: other code keeps running (maybe 250ms of work)
    T->>Q: at 100ms: queue cb
    Note over Q: cb waits: the stack is busy
    JS->>JS: work finishes at 250ms, microtasks drained
    Q->>JS: cb runs at ~250ms (not 100ms)
```

**Reading the diagram:** the timer only controls when the callback is **queued**. Actual execution depends on the event loop.

### `setInterval` vs recursive `setTimeout`

| | `setInterval` | Recursive `setTimeout` |
|---|---|---|
| Next run scheduled | On a fixed schedule | After the current run finishes |
| Slow/async callbacks | Can overlap or pile up | Never overlap |
| Variable delays (backoff) | Hard | Easy |
| Error handling | Keeps firing after errors | You decide whether to continue |

### Timing details

- Delay `0` means "as soon as possible after the current task and microtasks".
- Nested timers (5+ levels) are clamped to ≥ 4 ms in browsers.
- Background tabs throttle timers heavily; do not rely on timers for exact timekeeping.
- The maximum delay is 2³¹−1 ms (about 24.8 days); larger values overflow and fire immediately.
- Measure real elapsed time with `performance.now()` or `Date.now()` instead of counting ticks.

## 4. Code Examples

### Example 1: Basic usage and cancellation

```javascript
const greetId = setTimeout((name) => console.log(`Hello, ${name}`), 50, "Ada");

const cancelledId = setTimeout(() => console.log("never runs"), 50);
clearTimeout(cancelledId);

let ticks = 0;
const intervalId = setInterval(() => {
  ticks += 1;
  console.log("tick", ticks);
  if (ticks === 3) clearInterval(intervalId); // stop after 3 ticks
}, 20);
```

**Expected output**

```text
tick 1
tick 2
Hello, Ada
tick 3
```

**Explanation:** extra arguments after the delay are passed to the callback. The interval ticks at about 20, 40, and 60 ms; the greeting runs at about 50 ms. (Exact interleaving can vary slightly with system load.)

### Example 2: The classic `var` loop question

```javascript
for (var i = 1; i <= 3; i++) {
  setTimeout(() => console.log("var:", i), 0);
}

for (let j = 1; j <= 3; j++) {
  setTimeout(() => console.log("let:", j), 0);
}
```

**Expected output**

```text
var: 4
var: 4
var: 4
let: 1
let: 2
let: 3
```

**Explanation:** callbacks run after the loops finish. With `var`, all callbacks share one function-scoped `i`, which is 4 by then. `let` creates a new binding per iteration, so each closure captures its own value.

### Example 3: `setInterval` overlap with async work

```javascript
let active = 0;
let maxActive = 0;

const id = setInterval(async () => {
  active++;
  maxActive = Math.max(maxActive, active);
  await new Promise((resolve) => setTimeout(resolve, 50)); // a slow "request"
  active--;
}, 10);

setTimeout(() => {
  clearInterval(id);
  console.log("max concurrent runs:", maxActive > 1); // true (calls overlapped)
}, 120);
```

**Explanation:** `setInterval` does not wait for the async callback to finish. If each poll takes longer than the interval, requests pile up, overload the server, and may resolve out of order.

### Example 4: Reliable polling with recursive `setTimeout`

```javascript
function poll(task, { interval = 1000, maxInterval = 30_000, signal } = {}) {
  let delay = interval;
  let timerId;

  const run = async () => {
    if (signal?.aborted) return;
    try {
      const done = await task();
      if (done) return;          // stop when the task says it is finished
      delay = interval;          // success: reset delay
    } catch (error) {
      console.warn("poll failed:", error.message);
      delay = Math.min(delay * 2, maxInterval); // exponential backoff on failure
    }
    if (!signal?.aborted) timerId = setTimeout(run, delay);
  };

  signal?.addEventListener("abort", () => clearTimeout(timerId), { once: true });
  run();
}

// Example: poll a job until it completes
let checks = 0;
const controller = new AbortController();
poll(
  async () => {
    checks++;
    const status = checks < 3 ? "running" : "complete";
    console.log(`check ${checks}: ${status}`);
    return status === "complete";
  },
  { interval: 20, signal: controller.signal }
);
// check 1: running
// check 2: running
// check 3: complete
```

**Explanation:** the next check is scheduled only after the previous one finishes, so calls never overlap. Failures back off exponentially, and an `AbortSignal` stops polling (for example, when a component unmounts).

### Example 5: Promise-based delays and timer cleanup

```javascript
const sleep = (ms, { signal } = {}) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const id = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(id);
      reject(signal.reason);
    }, { once: true });
  });

const controller = new AbortController();
setTimeout(() => controller.abort(new Error("cancelled")), 10);

try {
  await sleep(1000, { signal: controller.signal });
} catch (error) {
  console.log(error.message); // "cancelled" (after ~10ms, not 1000ms)
}

// Node.js also provides: import { setTimeout as delay } from "node:timers/promises";
```

**Explanation:** wrapping timers in promises makes them usable with `await`, and supporting `AbortSignal` makes them cancellable. Node.js's `timers/promises` module provides this built in.

### Example 6: Measuring elapsed time correctly

```javascript
// ❌ Counting ticks drifts, especially in background tabs
let seconds = 0;
const drifting = setInterval(() => { seconds += 1; }, 1000);
clearInterval(drifting);

// ✅ Compute from a fixed start time
const start = performance.now();
function elapsedSeconds() {
  return Math.floor((performance.now() - start) / 1000);
}
console.log(elapsedSeconds()); // 0
```

**Explanation:** timers can fire late, so counting callbacks accumulates error. Use timers only to trigger updates, and compute values from real timestamps.

## 5. Real-World Use Cases

- **Delays and timeouts:** showing a toast for 3 seconds, request timeouts.
- **Debouncing and throttling** implementations.
- **Polling:** job status, notifications (consider WebSockets or Server-Sent Events for real-time updates).
- **Clocks and countdowns:** computed from timestamps, with timers only for re-rendering.
- **Yielding:** `setTimeout(resolve, 0)` to split long tasks.

## 6. Common Interview Follow-Up Questions

**Q: Is the delay of `setTimeout` guaranteed?**
A: No. It is a minimum; the callback waits for the stack and microtasks, and browsers clamp and throttle timers.

**Q: Why prefer recursive `setTimeout` over `setInterval` for polling?**
A: It waits for each run to finish, preventing overlap, and allows variable delays.

**Q: What happens if you forget `clearInterval`?**
A: The callback keeps running and keeps referenced objects alive: a memory leak (common in components that do not clean up).

**Q: How do timers differ in Node.js?**
A: They return `Timeout` objects; active timers keep the process alive unless `timeout.unref()` is called. Node also has `setImmediate` and `timers/promises`.

## 7. Common Mistakes and Best Practices

- **Mistake:** relying on timers for exact timing.
- **Mistake:** `setInterval` with async callbacks that overlap.
- **Mistake:** not clearing timers on cleanup.
- **Mistake:** passing a string as the callback (`setTimeout("code()", 100)`, which uses `eval`).
- **Best practice:** use recursive `setTimeout` for polling, `requestAnimationFrame` for animation.
- **Best practice:** compute time from timestamps; clear timers in cleanup functions.

## 8. Key Takeaways

- Timers queue callbacks after at least the delay; execution waits for the event loop.
- `setInterval` can overlap with slow async work and drift.
- Recursive `setTimeout` is safer for polling and supports backoff.
- Always clear timers to avoid leaks; use `AbortSignal` for cancellation.
- Use timestamps for elapsed time and `requestAnimationFrame` for animation.

## References

- [MDN: setTimeout()](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout)
- [MDN: setInterval()](https://developer.mozilla.org/en-US/docs/Web/API/Window/setInterval)
- [JavaScript.info: Scheduling: setTimeout and setInterval](https://javascript.info/settimeout-setinterval)
- [Node.js: Timers](https://nodejs.org/api/timers.html)
- [HTML Standard: Timers](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers)
