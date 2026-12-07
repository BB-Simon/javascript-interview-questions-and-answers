# Question 48: Resilient API Integrations

## 1. Interview Question

How do you build resilient integrations with external APIs? Explain timeouts, retries with exponential backoff and jitter, idempotency, circuit breakers, rate limiting, request deduplication, caching, and graceful degradation, and how these patterns interact (and can make outages worse if misused).

## 2. Short Interview Answer

Network calls fail in many ways (timeouts, connection resets, 5xx errors, 429 rate limits, slow responses), so integrations must assume failure. Core patterns: **timeouts** on every request (`AbortSignal.timeout`) so slow dependencies don't exhaust resources; **retries** only for **transient** failures (network errors, 408/429/502/503/504), with **exponential backoff and jitter** to avoid synchronized "thundering herd" retries, a **retry budget**, and respect for **`Retry-After`**; **idempotency**, since retrying a non-idempotent `POST` can double-charge a customer, so use **idempotency keys**; **circuit breakers**, which **fail fast** after repeated failures (open), periodically allow a trial request (half-open), and close when the dependency recovers, protecting both you and the struggling service; **rate limiting / concurrency limits** on the client to stay within quotas; **request deduplication** (share in-flight promises) and **caching** with stale-while-revalidate; and **graceful degradation** (fallbacks, cached data, feature flags) so the user experience survives a partial outage. Misused, these patterns **amplify outages**: retries at every layer multiply load (3 layers × 3 retries = 27 requests), and retrying without backoff overwhelms a recovering service. Observe everything: log attempts, latency, breaker state, and error categories.

## 3. Detailed Explanation

### Layered resilience around a call

```mermaid
flowchart LR
    C["Caller"] --> D["Dedupe / cache<br/>(in-flight + SWR)"]
    D --> CB{"Circuit breaker<br/>open?"}
    CB -->|"open"| FB["Fallback<br/>(cached / default / error)"]
    CB -->|"closed / half-open"| RL["Rate & concurrency limit"]
    RL --> R["Retry with backoff + jitter<br/>(transient errors only)"]
    R --> T["Timeout per attempt<br/>(AbortSignal.timeout)"]
    T --> API[("External API")]

    classDef caller fill:#fde68a,stroke:#b45309,color:#000
    classDef layer fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef decision fill:#e9d5ff,stroke:#7e22ce,color:#000
    classDef fallback fill:#fecaca,stroke:#b91c1c,color:#000
    classDef ext fill:#bbf7d0,stroke:#15803d,color:#000
    class C caller
    class D,RL,R,T layer
    class CB decision
    class FB fallback
    class API ext
```

**Reading the diagram:** each layer handles one concern. The breaker sits outside the retries, so when the dependency is down, calls fail fast instead of retrying; timeouts apply per attempt, inside the retry loop.

### Circuit breaker states

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open: failures ≥ threshold
    Open --> HalfOpen: cooldown elapsed
    HalfOpen --> Closed: trial request succeeds
    HalfOpen --> Open: trial request fails
    note right of Open
        Fail fast without calling
        the dependency
    end note
```

**Reading the diagram:** a closed breaker passes requests through and counts failures. Once open, it rejects immediately until the cooldown elapses; one trial request then decides whether to close it or reopen it.

### What to retry

| Situation | Retry? |
|---|---|
| Network error, connection reset, DNS failure | Yes (if idempotent) |
| Timeout | Yes, carefully (the server may have processed it) |
| 429 Too Many Requests | Yes, after `Retry-After` |
| 502/503/504 | Yes, with backoff |
| 500 | Sometimes (depends on API) |
| 400/401/403/404/422 | No: the request itself is wrong |
| Non-idempotent POST without idempotency key | No |

## 4. Code Examples

### Example 1: Timeouts and retries with exponential backoff and full jitter

```javascript
class HttpError extends Error {
  constructor(status, retryAfterMs) {
    super(`HTTP ${status}`);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);
const isRetryable = (error) =>
  error.name === "TimeoutError" || error.name === "TypeError" /* fetch network error */ ||
  (error instanceof HttpError && RETRYABLE_STATUS.has(error.status));

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(timer), reject(signal.reason)), { once: true });
  });

async function withRetry(operation, { retries = 3, baseMs = 100, capMs = 2_000, signal, onRetry } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation({ attempt });
    } catch (error) {
      if (attempt >= retries || !isRetryable(error) || signal?.aborted) throw error;
      const backoff = Math.min(capMs, baseMs * 2 ** attempt);
      const delay = error.retryAfterMs ?? Math.random() * backoff; // full jitter
      onRetry?.({ attempt: attempt + 1, delay: Math.round(delay), reason: error.message });
      await sleep(delay, signal);
    }
  }
}

// Simulated flaky API: fails twice with 503, then succeeds
let calls = 0;
const flakyCall = async () => {
  calls++;
  if (calls <= 2) throw new HttpError(503);
  return { ok: true, calls };
};

const result = await withRetry(flakyCall, { baseMs: 10, onRetry: ({ attempt, reason }) => console.log(`retry ${attempt}: ${reason}`) });
console.log(result); // retry 1: HTTP 503, retry 2: HTTP 503, then { ok: true, calls: 3 }

await withRetry(async () => { throw new HttpError(404); }).catch((e) => console.log("not retried:", e.message));
// "not retried: HTTP 404"
```

**Explanation:** full jitter (random delay between 0 and the backoff) spreads retries from many clients over time. Non-retryable errors fail immediately. In real code, each attempt would call `fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) })`.

### Example 2: Idempotency keys for safe retries of POST requests

```javascript
// Server side: remember results by idempotency key
const processed = new Map();
let chargesCreated = 0;

async function handleCharge({ idempotencyKey, amount }) {
  if (processed.has(idempotencyKey)) return processed.get(idempotencyKey); // replay stored result
  const resultPromise = (async () => {
    chargesCreated++;
    return { chargeId: `ch_${chargesCreated}`, amount };
  })();
  processed.set(idempotencyKey, resultPromise); // store the promise to handle concurrent duplicates
  return resultPromise;
}

// Client side: generate one key per logical operation, reuse it on every retry
const key = crypto.randomUUID();
const first = await handleCharge({ idempotencyKey: key, amount: 500 });
const retry = await handleCharge({ idempotencyKey: key, amount: 500 }); // e.g. after a timeout
console.log(first.chargeId === retry.chargeId, chargesCreated); // true 1
```

**Explanation:** if a timeout occurs after the server processed the request, a retry would otherwise create a second charge. With an idempotency key (as Stripe and many payment APIs support via an `Idempotency-Key` header), the server returns the original result instead.

### Example 3: Circuit breaker

```javascript
class CircuitOpenError extends Error {
  name = "CircuitOpenError";
}

function createCircuitBreaker(operation, { failureThreshold = 3, cooldownMs = 1_000, now = Date.now } = {}) {
  let state = "closed";
  let failures = 0;
  let openedAt = 0;

  return {
    get state() { return state; },
    async call(...args) {
      if (state === "open") {
        if (now() - openedAt < cooldownMs) throw new CircuitOpenError("Circuit open: failing fast");
        state = "half-open"; // allow one trial request
      }
      try {
        const result = await operation(...args);
        state = "closed";
        failures = 0;
        return result;
      } catch (error) {
        failures++;
        if (state === "half-open" || failures >= failureThreshold) {
          state = "open";
          openedAt = now();
        }
        throw error;
      }
    },
  };
}

let fakeTime = 0;
let healthy = false;
let upstreamCalls = 0;
const breaker = createCircuitBreaker(
  async () => { upstreamCalls++; if (!healthy) throw new Error("503"); return "ok"; },
  { failureThreshold: 2, cooldownMs: 1_000, now: () => fakeTime }
);

for (let i = 0; i < 5; i++) await breaker.call().catch(() => {});
console.log(breaker.state, upstreamCalls); // "open" 2 (last 3 calls failed fast)

fakeTime = 1_500;
healthy = true;
console.log(await breaker.call(), breaker.state); // "ok" "closed" (half-open trial succeeded)
```

**Explanation:** once open, the breaker stops sending traffic to a failing dependency, saving resources and giving it time to recover. Production breakers (e.g. `opossum`) use rolling windows, error-rate thresholds, and expose metrics; combine them with fallbacks for a graceful user experience.

### Example 4: Request deduplication and stale-while-revalidate caching

```javascript
function createCachedFetcher(fetcher, { ttlMs = 5_000, now = Date.now } = {}) {
  const cache = new Map();    // key → { value, fetchedAt }
  const inFlight = new Map(); // key → promise

  const refresh = (key) => {
    if (!inFlight.has(key)) {
      const promise = fetcher(key)
        .then((value) => (cache.set(key, { value, fetchedAt: now() }), value))
        .finally(() => inFlight.delete(key));
      inFlight.set(key, promise);
    }
    return inFlight.get(key);
  };

  return async (key) => {
    const entry = cache.get(key);
    if (!entry) return refresh(key);                      // cold: wait for data
    if (now() - entry.fetchedAt > ttlMs) refresh(key).catch(() => {}); // stale: revalidate in background
    return entry.value;                                   // serve cached (possibly stale) value
  };
}

let time = 0;
let fetches = 0;
const getProduct = createCachedFetcher(async (id) => ({ id, version: ++fetches }), { ttlMs: 100, now: () => time });

const [a, b, c] = await Promise.all([getProduct("p1"), getProduct("p1"), getProduct("p1")]);
console.log(a === b && b === c, fetches);  // true 1 (deduplicated)

time = 500;
console.log((await getProduct("p1")).version); // 1 (stale served immediately, refresh started)
await new Promise((r) => setTimeout(r, 0));
console.log((await getProduct("p1")).version); // 2 (refreshed value)
```

**Explanation:** deduplication prevents a burst of identical requests (for example, ten components requesting the same user) from hitting the API ten times. Stale-while-revalidate keeps responses fast and lets the app keep working with slightly old data when the API is slow or down. Libraries like TanStack Query and SWR implement this pattern.

### Example 5: Graceful degradation with fallbacks

```javascript
async function getRecommendations(userId, { fetchPersonalized, getCached, popularItems, signal }) {
  try {
    return { source: "personalized", items: await fetchPersonalized(userId, { signal }) };
  } catch (error) {
    console.warn(`recommendations degraded: ${error.message}`);
    const cached = await getCached(userId).catch(() => null);
    if (cached) return { source: "cache", items: cached };
    return { source: "popular", items: popularItems }; // static fallback
  }
}

const deps = {
  fetchPersonalized: async () => { throw new Error("timeout after 300ms"); },
  getCached: async () => null,
  popularItems: ["bestseller-1", "bestseller-2"],
  signal: AbortSignal.timeout(300),
};
console.log(await getRecommendations("u1", deps));
// warns "recommendations degraded: timeout after 300ms"
// { source: 'popular', items: ['bestseller-1', 'bestseller-2'] }
```

**Explanation:** non-critical features should degrade, not break the page. Tag responses with their source for monitoring, and use a tight timeout so a slow dependency doesn't delay the whole page.

## 5. Real-World Use Cases

- **Payments:** idempotency keys and careful retry policies.
- **Microservices:** circuit breakers and timeouts between services; service meshes adding retries.
- **Frontend data fetching:** TanStack Query/SWR for dedupe, caching, retries, and background refresh.
- **Third-party APIs with quotas:** client-side rate limiting and `Retry-After` handling.
- **Webhooks:** idempotent consumers and retries with backoff on the sender's side.

## 6. Common Interview Follow-Up Questions

**Q: Why add jitter to backoff?**
A: Without jitter, clients that failed together retry together, creating synchronized load spikes on a recovering service.

**Q: What is a retry storm?**
A: Retries at multiple layers multiplying traffic during an outage; prevent it with retry budgets, retrying at one layer, and circuit breakers.

**Q: Why are timeouts important even with retries?**
A: Without timeouts, requests can hang indefinitely, tying up sockets, memory, and users.

**Q: How does a circuit breaker differ from a retry?**
A: Retries persist through brief failures; breakers stop calling a dependency that is clearly failing.

## 7. Common Mistakes and Best Practices

- **Mistake:** no timeouts (the default `fetch` has none).
- **Mistake:** retrying 4xx errors or non-idempotent requests.
- **Mistake:** fixed-interval retries without jitter.
- **Mistake:** retries at every layer of the stack.
- **Best practice:** classify errors; retry transient ones with backoff, jitter, and a budget.
- **Best practice:** combine breakers, caching, and fallbacks; monitor each layer.

## 8. Key Takeaways

- Assume network calls fail; put a timeout on every request.
- Retry only transient failures, with exponential backoff, jitter, and limits.
- Idempotency keys make retries safe for state-changing operations.
- Circuit breakers fail fast and protect struggling dependencies.
- Deduplicate, cache, and degrade gracefully to protect the user experience.

## References

- [AWS Architecture Blog: Exponential Backoff and Jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)
- [Martin Fowler: CircuitBreaker](https://martinfowler.com/bliki/CircuitBreaker.html)
- [Stripe Docs: Idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- [MDN: AbortSignal.timeout()](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static)
- [Google SRE Book: Handling Overload](https://sre.google/sre-book/handling-overload/)
- [opossum circuit breaker (GitHub)](https://github.com/nodeshift/opossum)
