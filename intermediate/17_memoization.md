# Question 17: Memoization

## 1. Interview Question

What is memoization? Implement a `memoize` function, explain how cache keys work for multiple arguments, and describe when memoization is and is not appropriate.

## 2. Short Interview Answer

Memoization is an optimization that **caches the result of a function call** based on its arguments, so repeated calls with the same arguments return the stored result instead of recomputing it. It is implemented with a **closure** that holds a cache (usually a `Map`). It works correctly only for **pure functions** (same input → same output, no side effects). The main design questions are the **cache key** (a single primitive argument can be used directly; multiple arguments need a combined key such as a joined string or nested maps; object arguments are compared by reference) and **memory growth** (an unbounded cache can leak memory, so use size limits, TTL expiry, or `WeakMap` for object keys). Memoization shines for expensive, frequently repeated computations, recursive algorithms with overlapping subproblems (like Fibonacci), and avoiding duplicate in-flight network requests.

## 3. Detailed Explanation

### How it works

```mermaid
flowchart TD
    Call["memoizedFn(args)"] --> Key["Build cache key from args"]
    Key --> Check{"Key in cache?"}
    Check -->|"Yes (cache hit)"| Return["Return cached result"]
    Check -->|"No (cache miss)"| Compute["Call original fn(args)"]
    Compute --> Store["Store result in cache under key"]
    Store --> Return2["Return result"]

    classDef hit fill:#bbf7d0,stroke:#15803d,color:#000
    classDef miss fill:#fde68a,stroke:#b45309,color:#000
    class Return hit
    class Compute,Store,Return2 miss
```

### Cache key strategies

| Arguments | Key strategy | Caveat |
|---|---|---|
| One primitive | Use the argument directly as a `Map` key | — |
| Several primitives | `args.join("|")` or `JSON.stringify(args)` | Must avoid ambiguous joins (`"a|b"` + `"c"` vs `"a"` + `"b|c"`) |
| Objects | Reference key in `Map`/`WeakMap` | Two equal-looking objects are different keys |
| Objects by content | `JSON.stringify` or a custom key function | Slow for big objects; property order matters |

### When to memoize

✅ Good fit:

- Pure, **expensive** computations called repeatedly with the **same** inputs.
- Recursive problems with overlapping subproblems (dynamic programming).
- Derived data in UIs (React `useMemo`, Reselect selectors).
- Deduplicating identical concurrent async requests.

❌ Poor fit:

- Cheap functions (the cache lookup may cost more than the computation).
- Functions with side effects or dependence on time/random values.
- Inputs that rarely repeat (the cache only grows).
- Huge result objects held in an unbounded cache.

## 4. Code Examples

### Example 1: Basic single-argument memoize

```javascript
function memoize(fn) {
  const cache = new Map();

  return function memoized(arg) {
    if (cache.has(arg)) {
      return cache.get(arg);
    }
    const result = fn.call(this, arg);
    cache.set(arg, result);
    return result;
  };
}

let computeCount = 0;
const slowSquare = (n) => {
  computeCount += 1;
  return n * n;
};

const fastSquare = memoize(slowSquare);
console.log(fastSquare(9), fastSquare(9), fastSquare(10)); // 81 81 100
console.log(computeCount); // 2 (9 computed once, 10 once)
```

**Explanation:** the closure keeps `cache` alive between calls. `cache.has` is used instead of checking `cache.get(arg) !== undefined` so that functions returning `undefined` are cached correctly.

### Example 2: Memoized recursion (Fibonacci)

```javascript
function fibSlow(n) {
  return n < 2 ? n : fibSlow(n - 1) + fibSlow(n - 2);
}

const fibFast = memoize((n) => (n < 2 ? n : fibFast(n - 1) + fibFast(n - 2)));

console.log(fibFast(50)); // 12586269025 (instant)
// fibSlow(50) would take a very long time: about 2^50 calls
```

**Explanation:** naive Fibonacci recomputes the same subproblems exponentially many times. The memoized version calls `fibFast` (the memoized function) recursively, so each `n` is computed once, which makes it linear time. Note that the recursion must go through the **memoized** reference; memoizing `fibSlow` from the outside would not cache its internal recursive calls.

### Example 3: Multiple arguments with a key resolver

```javascript
function memoizeWith(fn, keyResolver = (...args) => JSON.stringify(args)) {
  const cache = new Map();
  return function (...args) {
    const key = keyResolver(...args);
    if (!cache.has(key)) {
      cache.set(key, fn.apply(this, args));
    }
    return cache.get(key);
  };
}

const shippingCost = memoizeWith((weightKg, country, express) => {
  console.log("computing...");
  const base = country === "US" ? 5 : 15;
  return base + weightKg * 2 + (express ? 10 : 0);
});

console.log(shippingCost(2, "US", false)); // "computing..." then 9
console.log(shippingCost(2, "US", false)); // 9 (cached)
console.log(shippingCost(2, "DE", true));  // "computing..." then 29
```

**Explanation:** `JSON.stringify(args)` produces keys like `'[2,"US",false]'`, which are unambiguous for JSON-safe primitives. For large or object arguments, a custom resolver (for example, using an ID) is faster and more reliable.

### Example 4: Object arguments with `WeakMap`

```javascript
const statsCache = new WeakMap();

function getStats(dataset) {
  if (statsCache.has(dataset)) return statsCache.get(dataset);

  const values = dataset.values;
  const sum = values.reduce((a, b) => a + b, 0);
  const stats = { count: values.length, mean: sum / values.length };

  statsCache.set(dataset, stats);
  return stats;
}

const sales = { values: [10, 20, 30] };
console.log(getStats(sales)); // { count: 3, mean: 20 }
console.log(getStats(sales) === getStats(sales)); // true (same cached object)
```

**Explanation:** keys are object references. When `sales` is no longer referenced anywhere, its cache entry can be garbage collected with it, so the cache does not leak. Caveat: if the dataset is **mutated**, the cache returns stale results; memoization assumes immutable inputs.

### Example 5: Deduplicating async requests

```javascript
function memoizeAsync(fn, ttlMs = 30_000) {
  const cache = new Map(); // key → { promise, expiresAt }

  return function (key) {
    const now = Date.now();
    const entry = cache.get(key);
    if (entry && entry.expiresAt > now) return entry.promise;

    const promise = fn(key).catch((error) => {
      cache.delete(key); // do not cache failures
      throw error;
    });
    cache.set(key, { promise, expiresAt: now + ttlMs });
    return promise;
  };
}

let requests = 0;
const fetchUser = memoizeAsync(async (id) => {
  requests += 1;
  return { id, name: `User ${id}` };
});

Promise.all([fetchUser(1), fetchUser(1), fetchUser(2)]).then((users) => {
  console.log(users.map((u) => u.name)); // ['User 1', 'User 1', 'User 2']
  console.log(requests);                  // 2
});
```

**Explanation**

- The **promise** is cached immediately, so concurrent calls for the same key share one in-flight request.
- A **TTL** (time to live) makes data expire, avoiding stale data forever.
- **Failures are removed** from the cache so the next call can retry.

## 5. Real-World Use Cases

- **React:** `useMemo` for expensive derived values, `React.memo` for components, and Reselect selectors in Redux.
- **API clients:** request deduplication and short-lived caches (libraries like TanStack Query and SWR do this).
- **Algorithms:** dynamic programming (path counting, edit distance, knapsack).
- **Formatting:** caching `Intl.NumberFormat` instances per locale (constructing them is relatively expensive).
- **Server-side:** caching configuration parsing, compiled templates, or permission calculations per role.

## 6. Common Interview Follow-Up Questions

**Q: Why must the function be pure?**
A: A cached result is only valid if the function always returns the same result for the same input and has no side effects that the cache would skip.

**Q: How do you prevent unbounded cache growth?**
A: Use an LRU limit, TTL expiration, `WeakMap` for object keys, or clear the cache at known points.

**Q: Why might `JSON.stringify` be a bad cache key?**
A: It is slow for large objects, depends on property order, and loses information for unsupported values like functions, `undefined`, or `Date` objects (dates become strings).

**Q: Does memoization trade time for memory?**
A: Yes. It uses memory to save computation time.

## 7. Common Mistakes and Best Practices

- **Mistake:** memoizing impure or time-dependent functions.
- **Mistake:** unbounded caches in long-running servers.
- **Mistake:** caching rejected promises.
- **Mistake:** memoizing cheap functions, adding overhead without benefit.
- **Best practice:** measure first; memoize hot paths with repeated inputs.
- **Best practice:** choose key strategies deliberately and document cache invalidation.

## 8. Key Takeaways

- Memoization caches results by arguments using a closure.
- Only memoize pure functions.
- Design cache keys carefully for multiple and object arguments.
- Bound the cache (LRU/TTL/WeakMap) to avoid memory leaks.
- Cache in-flight promises to deduplicate async requests, but evict failures.

## References

- [MDN: Map](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map)
- [MDN: WeakMap](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap)
- [JavaScript.info: Decorators and forwarding — transparent caching](https://javascript.info/call-apply-decorators#transparent-caching)
- [React: useMemo](https://react.dev/reference/react/useMemo)
