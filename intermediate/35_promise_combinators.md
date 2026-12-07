# Question 35: Promise Combinators: `all`, `allSettled`, `race`, and `any`

## 1. Interview Question

Explain `Promise.all`, `Promise.allSettled`, `Promise.race`, and `Promise.any`. How do they differ when promises fulfill or reject, and when would you use each?

## 2. Short Interview Answer

All four take an iterable of promises (or values) and return a single promise. **`Promise.all`** fulfills with an **array of all values in input order** once every promise fulfills, but **rejects as soon as any one rejects** (fail-fast). **`Promise.allSettled`** **never rejects**: it waits for all promises and returns an array of `{ status: "fulfilled", value }` or `{ status: "rejected", reason }` objects, which is ideal when partial failure is acceptable. **`Promise.race`** settles like **the first promise to settle**, whether it fulfills or rejects; it is commonly used for timeouts. **`Promise.any`** fulfills with **the first promise to fulfill**, ignoring rejections, and rejects with an **`AggregateError`** only if **all** of them reject; it is useful for redundant sources like mirrors or fallbacks. None of them cancel the "losing" operations; use `AbortController` for real cancellation.

## 3. Detailed Explanation

### Comparison

| Combinator | Fulfills when | Rejects when | Result |
|---|---|---|---|
| `Promise.all` | All fulfill | Any rejects (first rejection) | Array of values (input order) |
| `Promise.allSettled` | All settle | Never | Array of `{status, value/reason}` |
| `Promise.race` | First settled is fulfilled | First settled is rejected | Value/reason of first settled |
| `Promise.any` | Any fulfills (first) | All reject | First value / `AggregateError` |

### Empty input

| Combinator | `[]` input |
|---|---|
| `all([])` | Fulfills with `[]` |
| `allSettled([])` | Fulfills with `[]` |
| `race([])` | Stays pending forever |
| `any([])` | Rejects with `AggregateError` |

### Decision guide

```mermaid
flowchart TD
    Q1{"Do you need results<br/>from ALL operations?"}
    Q1 -->|"Yes"| Q2{"Is one failure<br/>a total failure?"}
    Q2 -->|"Yes"| ALL["Promise.all<br/>(fail fast)"]
    Q2 -->|"No, handle each"| SETTLED["Promise.allSettled"]
    Q1 -->|"No, just one"| Q3{"Should a failure<br/>count as 'first'?"}
    Q3 -->|"Yes (e.g. timeout)"| RACE["Promise.race"]
    Q3 -->|"No, first success"| ANY["Promise.any"]

    classDef q fill:#fde68a,stroke:#b45309,color:#000
    classDef a fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class Q1,Q2,Q3 q
    class ALL,SETTLED,RACE,ANY a
```

### Important detail: no cancellation

When `Promise.all` rejects early or `race` settles, the other operations **keep running**; their results are just ignored. To actually stop requests, pass an `AbortSignal` and abort it.

## 4. Code Examples

### Example 1: `Promise.all`

```javascript
const delay = (ms, value, fail = false) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error(value)) : resolve(value)), ms));

const values = await Promise.all([delay(30, "a"), delay(10, "b"), 42]);
console.log(values); // ['a', 'b', 42] (input order, not completion order)

try {
  await Promise.all([delay(30, "a"), delay(10, "b failed", true)]);
} catch (error) {
  console.log("all rejected:", error.message); // "all rejected: b failed"
}
```

**Explanation:** results are in input order even though `b` finished first. Non-promise values (`42`) are allowed. The first rejection rejects the whole result.

### Example 2: `Promise.allSettled`

```javascript
const delay = (ms, value, fail = false) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error(value)) : resolve(value)), ms));

const results = await Promise.allSettled([
  delay(10, "profile"),
  delay(20, "recommendations unavailable", true),
  delay(5, "notifications"),
]);

console.log(results.map((r) => r.status)); // ['fulfilled', 'rejected', 'fulfilled']

const loaded = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
const errors = results.filter((r) => r.status === "rejected").map((r) => r.reason.message);
console.log(loaded); // ['profile', 'notifications']
console.log(errors); // ['recommendations unavailable']
```

**Explanation:** a dashboard can show the widgets that loaded and an error for the one that failed, instead of failing entirely.

### Example 3: `Promise.race` for timeouts

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

function withTimeout(promise, ms) {
  let timerId;
  const timeout = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timerId));
}

console.log(await withTimeout(delay(10, "fast"), 50)); // "fast"

try {
  await withTimeout(delay(100, "slow"), 20);
} catch (error) {
  console.log(error.message); // "Timed out after 20ms"
}
```

**Explanation:** whichever settles first wins. `clearTimeout` in `finally` prevents the timer from keeping a Node.js process alive. The slow operation still runs to completion in the background; for `fetch`, use `AbortSignal.timeout(ms)` to actually cancel it.

### Example 4: `Promise.any` for fallbacks

```javascript
const delay = (ms, value, fail = false) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error(value)) : resolve(value)), ms));

const fastest = await Promise.any([
  delay(5, "mirror-1 down", true),
  delay(20, "mirror-2"),
  delay(30, "mirror-3"),
]);
console.log(fastest); // "mirror-2" (the first rejection is ignored)

try {
  await Promise.any([delay(5, "a down", true), delay(10, "b down", true)]);
} catch (error) {
  console.log(error.constructor.name);                // "AggregateError"
  console.log(error.errors.map((e) => e.message));    // ['a down', 'b down']
}
```

**Explanation:** `any` waits for the first **success**. Only if every promise rejects does it reject with an `AggregateError` whose `errors` array holds every reason.

### Example 5: A common mistake: `race` vs `any`

```javascript
const delay = (ms, value, fail = false) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error(value)) : resolve(value)), ms));

const sources = () => [delay(5, "cache miss", true), delay(15, "from network")];

await Promise.race(sources()).catch((e) => console.log("race:", e.message)); // "race: cache miss"
console.log("any:", await Promise.any(sources()));                           // "any: from network"
```

**Explanation:** `race` settles with the first settled promise, even if it is a failure. For "first successful result", use `any`.

## 5. Real-World Use Cases

- **`all`:** load all data a page requires (user, permissions, settings) before rendering.
- **`allSettled`:** batch jobs, sending notifications to many recipients, dashboards with independent widgets.
- **`race`:** timeouts, "whichever happens first" (response vs user cancellation).
- **`any`:** CDN or mirror fallbacks, redundant service endpoints.

## 6. Common Interview Follow-Up Questions

**Q: Does `Promise.all` cancel other promises when one rejects?**
A: No. It ignores the remaining results. Use `AbortController` to cancel.

**Q: What order are `Promise.all` results in?**
A: Input order, regardless of completion order.

**Q: What does `Promise.any` reject with?**
A: An `AggregateError` containing all rejection reasons in `.errors`.

**Q: How would you implement `Promise.all`?**
A: Create a new promise, track a counter and a results array, place each value at its index, resolve when the counter reaches the length, and reject on the first rejection (advanced level covers promise implementation).

## 7. Common Mistakes and Best Practices

- **Mistake:** using `all` when partial failure should be tolerated.
- **Mistake:** using `race` when `any` is intended.
- **Mistake:** assuming losers are cancelled.
- **Mistake:** passing thousands of promises to `all` at once (overloads servers; use concurrency limits).
- **Best practice:** choose the combinator based on failure semantics.
- **Best practice:** clear timeout timers and abort unneeded requests.

## 8. Key Takeaways

- `all`: all values, fail-fast.
- `allSettled`: all outcomes, never rejects.
- `race`: first settled (success or failure).
- `any`: first success; `AggregateError` if all fail.
- None of them cancel work; use `AbortController`.

## References

- [MDN: Promise.all()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)
- [MDN: Promise.allSettled()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)
- [MDN: Promise.race()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/race)
- [MDN: Promise.any()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/any)
- [JavaScript.info: Promise API](https://javascript.info/promise-api)
