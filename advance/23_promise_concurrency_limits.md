# Question 23: Promise Concurrency Limits

## 1. Interview Question

Implement a function that runs asynchronous tasks with a maximum concurrency, preserving result order, handling errors, and supporting cancellation. Why are concurrency limits necessary, and how do semaphores, worker pools, rate limiters, and retries with backoff relate to each other?

## 2. Short Interview Answer

Starting thousands of async operations at once with `Promise.all(items.map(fn))` can **exhaust sockets and file descriptors, overload downstream services, hit rate limits (HTTP 429), and spike memory**. A **concurrency limit** keeps at most **N tasks in flight**: when one finishes, the next starts. Implementations: (1) a **worker pool**: start N async "workers" that pull from a shared index until items run out; (2) a **semaphore**: a counter of permits with a waiting queue, where `acquire()` waits if no permit is available and `release()` wakes the next waiter. Requirements for a good implementation: **results in input order** (store by index), a clear **error policy** (fail fast and stop scheduling, or collect all outcomes like `allSettled`), **cancellation** via `AbortSignal`, and no unhandled rejections. Concurrency limits are different from **rate limits** (at most N operations **per time window**, implemented with token buckets) and are often combined with **retries using exponential backoff and jitter** for transient failures. Libraries: `p-limit`, `p-map`, `p-queue`, `bottleneck`.

## 3. Detailed Explanation

### Worker-pool model

```mermaid
flowchart LR
    Q["Task list<br/>[t0, t1, t2, ... t99]<br/>shared nextIndex"] --> W1["Worker 1"]
    Q --> W2["Worker 2"]
    Q --> W3["Worker 3"]
    W1 -->|"results[i] = await task(i)"| R["Results array<br/>(input order)"]
    W2 --> R
    W3 --> R
    W1 -.->|"done → take next index"| Q
    W2 -.-> Q
    W3 -.-> Q

    classDef q fill:#fde68a,stroke:#b45309,color:#000
    classDef w fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef r fill:#bbf7d0,stroke:#15803d,color:#000
    class Q q
    class W1,W2,W3 w
    class R r
```

**Reading the diagram:** N workers loop, each claiming the next unprocessed index (safe because JavaScript is single-threaded between `await`s). Results are written by index, so order is preserved regardless of completion order.

### Related controls

| Control | Limits | Typical implementation |
|---|---|---|
| Concurrency limit | Operations **in flight at once** | Worker pool, semaphore |
| Rate limit | Operations **per time window** | Token bucket, leaky bucket, sliding window |
| Batching | Items **per request** | Chunking arrays |
| Retry with backoff | **Repeated attempts** after transient errors | Exponential delay + jitter, max attempts |
| Circuit breaker | Calls to a **failing dependency** | Open/half-open/closed states |

### Choosing N

- Downstream limits (API docs, database connection pool size).
- Client limits (browsers allow about 6 HTTP/1.1 connections per origin; HTTP/2 multiplexes).
- Measure: increase N until throughput stops improving or errors/latency rise.

## 4. Code Examples

### Example 1: `mapLimit` with order, fail-fast, and cancellation

```javascript
async function mapLimit(items, limit, mapper, { signal } = {}) {
  const results = new Array(items.length);
  let nextIndex = 0;
  let failed = false;

  async function worker() {
    while (!failed && nextIndex < items.length) {
      signal?.throwIfAborted();
      const index = nextIndex++;
      try {
        results[index] = await mapper(items[index], index, { signal });
      } catch (error) {
        failed = true;               // stop other workers from starting new tasks
        throw error;
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);        // rejects with the first error
  return results;
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let active = 0;
let peak = 0;

const output = await mapLimit([50, 10, 30, 20, 40, 10], 3, async (ms, i) => {
  active++;
  peak = Math.max(peak, active);
  await delay(ms);
  active--;
  return `task${i}`;
});

console.log(output); // ['task0', 'task1', 'task2', 'task3', 'task4', 'task5']
console.log(peak);   // 3
```

**Explanation:** never more than three tasks run at once, results stay in input order, and after the first failure no new tasks start (tasks already running finish, but their results are ignored). The signal is passed to the mapper so it can cancel in-flight work too.

### Example 2: A semaphore for limiting arbitrary call sites

```javascript
class Semaphore {
  #permits;
  #waiters = [];

  constructor(permits) {
    this.#permits = permits;
  }

  async acquire() {
    if (this.#permits > 0) {
      this.#permits--;
      return;
    }
    await new Promise((resolve) => this.#waiters.push(resolve));
  }

  release() {
    const next = this.#waiters.shift();
    if (next) next();          // hand the permit directly to the next waiter
    else this.#permits++;
  }

  async use(task) {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }
}

const dbSemaphore = new Semaphore(2); // e.g. limit expensive queries across the whole app
let running = 0;
let maxRunning = 0;
const query = (id) =>
  dbSemaphore.use(async () => {
    running++;
    maxRunning = Math.max(maxRunning, running);
    await new Promise((r) => setTimeout(r, 10));
    running--;
    return id;
  });

console.log(await Promise.all([1, 2, 3, 4, 5].map(query)), maxRunning); // [1, 2, 3, 4, 5] 2
```

**Explanation:** a semaphore limits concurrency across independent call sites (for example, all code paths that call a rate-limited API), not just within one batch. `try...finally` guarantees permits are released even when tasks fail.

### Example 3: Collecting all outcomes (settled mode)

```javascript
async function mapLimitSettled(items, limit, mapper) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = { status: "fulfilled", value: await mapper(items[index]) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const outcomes = await mapLimitSettled([1, 2, 3, 4], 2, async (n) => {
  if (n % 2 === 0) throw new Error(`item ${n} failed`);
  return n * 10;
});
console.log(outcomes.map((o) => o.status === "fulfilled" ? o.value : o.reason.message));
// [10, 'item 2 failed', 30, 'item 4 failed']
```

**Explanation:** batch jobs (emails, imports) usually should process every item and report failures, rather than abort everything on the first error.

### Example 4: Retry with exponential backoff and jitter

```javascript
async function retry(task, { retries = 3, baseMs = 100, maxMs = 2000, signal, isRetryable = () => true } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task(attempt);
    } catch (error) {
      if (attempt >= retries || !isRetryable(error)) throw error;
      const backoff = Math.min(maxMs, baseMs * 2 ** attempt);
      const jittered = Math.random() * backoff;           // "full jitter"
      await new Promise((resolve, reject) => {
        const id = setTimeout(resolve, jittered);
        signal?.addEventListener("abort", () => { clearTimeout(id); reject(signal.reason); }, { once: true });
      });
    }
  }
}

let attempts = 0;
const result = await retry(
  async () => {
    attempts++;
    if (attempts < 3) throw Object.assign(new Error("503"), { status: 503 });
    return "ok";
  },
  { baseMs: 5, isRetryable: (e) => e.status === 429 || e.status >= 500 }
);
console.log(result, attempts); // "ok" 3
```

**Explanation:** exponential backoff reduces load on a struggling service; jitter prevents many clients from retrying in synchronized waves ("thundering herd"). Only retry transient errors (timeouts, 429, 5xx), never validation errors, and only for idempotent operations (or with idempotency keys).

### Example 5: A simple token-bucket rate limiter

```javascript
function createRateLimiter({ tokensPerInterval, intervalMs }) {
  let tokens = tokensPerInterval;
  let lastRefill = Date.now();
  const queue = [];

  function refill() {
    const now = Date.now();
    const elapsed = now - lastRefill;
    if (elapsed >= intervalMs) {
      tokens = tokensPerInterval;
      lastRefill = now;
    }
  }

  function drain() {
    refill();
    while (tokens > 0 && queue.length > 0) {
      tokens--;
      queue.shift()();
    }
    if (queue.length > 0) setTimeout(drain, intervalMs - (Date.now() - lastRefill));
  }

  return () => new Promise((resolve) => {
    queue.push(resolve);
    drain();
  });
}

const waitForToken = createRateLimiter({ tokensPerInterval: 2, intervalMs: 50 });
const start = Date.now();
const times = [];
await Promise.all([1, 2, 3, 4].map(async () => {
  await waitForToken();
  times.push(Date.now() - start < 40 ? "first window" : "second window");
}));
console.log(times); // ['first window', 'first window', 'second window', 'second window']
```

**Explanation:** at most two operations start per 50 ms window, regardless of how long each takes. Combine a rate limiter with a concurrency limiter when an API has both kinds of limits.

## 5. Real-World Use Cases

- **Scrapers and crawlers:** limit concurrent requests per host.
- **Bulk operations:** sending emails, migrating records, uploading files.
- **Third-party APIs:** respecting documented rate limits (GitHub, Stripe, OpenAI).
- **Databases:** not exceeding connection pool sizes with concurrent queries.
- **Image processing:** limiting concurrent CPU/memory-heavy work.

## 6. Common Interview Follow-Up Questions

**Q: Why not just `Promise.all` everything?**
A: It starts all operations at once, which can overwhelm resources and services.

**Q: How do you preserve result order with a concurrency limit?**
A: Store each result at its original index.

**Q: What is the difference between concurrency limiting and rate limiting?**
A: Concurrency limits simultaneous in-flight operations; rate limiting limits how many start per time period.

**Q: Why add jitter to backoff?**
A: To prevent many clients from retrying at the same moments and overwhelming the recovering service.

## 7. Common Mistakes and Best Practices

- **Mistake:** creating all promises first and then "limiting" (work has already started).
- **Mistake:** not releasing semaphore permits on errors.
- **Mistake:** retrying non-idempotent operations or permanent errors.
- **Best practice:** pass functions (thunks), not promises, to limiters.
- **Best practice:** choose fail-fast vs settled semantics explicitly; support cancellation.

## 8. Key Takeaways

- Limit in-flight work to protect resources and downstream services.
- Worker pools and semaphores implement concurrency limits.
- Preserve order by index; define error semantics clearly.
- Rate limits and retries with backoff + jitter complement concurrency limits.
- Use proven libraries (`p-limit`, `p-map`, `p-queue`, `bottleneck`) in production.

## References

- [p-limit (npm)](https://www.npmjs.com/package/p-limit)
- [p-map (npm)](https://www.npmjs.com/package/p-map)
- [AWS Architecture Blog: Exponential Backoff and Jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)
- [MDN: 429 Too Many Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429)
- [MDN: Promise.all()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)
