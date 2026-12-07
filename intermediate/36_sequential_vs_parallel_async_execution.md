# Question 36: Sequential vs Parallel Async Execution

## 1. Interview Question

How do you run asynchronous operations sequentially, in parallel, or in batches? What are the trade-offs, and how do you choose between them?

## 2. Short Interview Answer

**Sequential** execution starts each operation only after the previous one finishes (`for...of` with `await`, or chained `.then`). Use it when steps **depend on each other**, when **order** matters, or when you must avoid overloading a resource. Total time is the **sum** of all durations. **Parallel** (more precisely, **concurrent**) execution starts all operations at once and waits for them together (`Promise.all(items.map(fn))`). Total time is roughly the **longest** single duration, but it can overwhelm servers, hit rate limits, or exhaust memory and connections when there are many items. **Batched or concurrency-limited** execution is the middle ground: process items in chunks of N, or keep at most N operations in flight at a time (a worker pool). The key rule: a promise starts running **when it is created**, not when it is awaited, so where you create promises determines whether code runs in parallel.

## 3. Detailed Explanation

### Timelines

```mermaid
gantt
    title Three tasks of 300ms, 200ms, 100ms
    dateFormat x
    axisFormat %L ms

    section Sequential (600ms)
    Task A :a1, 0, 300ms
    Task B :a2, after a1, 200ms
    Task C :a3, after a2, 100ms

    section Parallel (300ms)
    Task A :b1, 0, 300ms
    Task B :b2, 0, 200ms
    Task C :b3, 0, 100ms

    section Limit 2 (300ms)
    Task A :c1, 0, 300ms
    Task B :c2, 0, 200ms
    Task C :c3, after c2, 100ms
```

**Reading the diagram:** sequential time is the sum (600 ms). Parallel time is the maximum (300 ms). With a concurrency limit of 2, task C starts as soon as a slot frees up (after B at 200 ms) and finishes at 300 ms.

### Comparison

| Strategy | Total time | Load on resources | Use when |
|---|---|---|---|
| Sequential | Sum | Lowest | Dependencies, ordering, strict rate limits |
| Parallel | Max | Highest | Few independent operations |
| Fixed batches | Sum of batch maxima | Bounded | Simple chunking of many items |
| Concurrency limit (pool) | Close to optimal | Bounded | Many independent items (best general choice) |

### Promises start eagerly

```javascript
const a = fetchA(); // starts now
const b = fetchB(); // starts now
await a;            // both are already running
await b;
```

This runs in parallel even with two separate `await`s, but if `a` rejects while `b` is still pending and also rejects later, `b`'s rejection may be unhandled. Prefer `Promise.all`.

## 4. Code Examples

### Example 1: Sequential with dependencies

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

const api = {
  getUser: (id) => delay(30, { id, teamId: 9 }),
  getTeam: (teamId) => delay(30, { teamId, leadId: 2 }),
  getUserName: (id) => delay(30, id === 2 ? "Grace" : "Ada"),
};

async function getTeamLeadName(userId) {
  const user = await api.getUser(userId);       // step 1
  const team = await api.getTeam(user.teamId);  // needs step 1
  return api.getUserName(team.leadId);          // needs step 2
}

console.log(await getTeamLeadName(1)); // "Grace"
```

**Explanation:** each request needs data from the previous one, so sequential execution is required.

### Example 2: Parallel for independent work

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function loadDashboard() {
  const start = Date.now();
  const [profile, stats, alerts] = await Promise.all([
    delay(100, "profile"),
    delay(80, "stats"),
    delay(60, "alerts"),
  ]);
  const elapsed = Date.now() - start;
  return { profile, stats, alerts, fast: elapsed < 200 };
}

console.log(await loadDashboard());
// { profile: 'profile', stats: 'stats', alerts: 'alerts', fast: true } (~100ms, not ~240ms)
```

**Explanation:** the three requests are independent, so they run concurrently and finish in about the time of the slowest one.

### Example 3: Sequential loop for ordered side effects

```javascript
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const applied = [];

async function runMigrations(migrations) {
  for (const migration of migrations) {
    await delay(Math.random() * 20); // simulate variable duration
    applied.push(migration);
  }
}

await runMigrations(["001_create_users", "002_add_email", "003_add_index"]);
console.log(applied); // ['001_create_users', '002_add_email', '003_add_index']
```

**Explanation:** database migrations must run in order. `for...of` with `await` guarantees that. Running them with `Promise.all` would apply them in an unpredictable order.

### Example 4: Fixed-size batches

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function processInBatches(items, batchSize, worker) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    results.push(...(await Promise.all(batch.map(worker))));
  }
  return results;
}

const ids = Array.from({ length: 7 }, (_, i) => i + 1);
console.log(await processInBatches(ids, 3, (id) => delay(10, id * 10)));
// [10, 20, 30, 40, 50, 60, 70]
```

**Explanation:** at most three requests run at a time. The downside: each batch waits for its slowest item before the next batch starts, leaving slots idle.

### Example 5: Concurrency limit (worker pool)

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function mapWithLimit(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  let active = 0;
  let maxActive = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const index = nextIndex++; // claim the next item (safe: single-threaded)
      active++;
      maxActive = Math.max(maxActive, active);
      results[index] = await worker(items[index]);
      active--;
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runWorker));
  return { results, maxActive };
}

const { results, maxActive } = await mapWithLimit([5, 30, 10, 20, 5, 15], 2, (ms) => delay(ms, ms));
console.log(results);   // [5, 30, 10, 20, 5, 15] (input order preserved)
console.log(maxActive); // 2
```

**Explanation:** two workers pull items from a shared index. As soon as one finishes, it takes the next item, so slots never sit idle. Results are stored by index to preserve input order. Libraries like `p-limit` and `p-map` provide production-ready versions (with error handling options).

### Example 6: Accidental sequential code

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function slow(ids) {
  const users = [];
  for (const id of ids) {
    users.push(await delay(50, id)); // independent requests, but one at a time
  }
  return users;
}

async function fast(ids) {
  return Promise.all(ids.map((id) => delay(50, id)));
}

let start = Date.now();
await slow([1, 2, 3, 4]);
console.log("slow ~", Math.round((Date.now() - start) / 50) * 50, "ms"); // ~200 ms

start = Date.now();
await fast([1, 2, 3, 4]);
console.log("fast ~", Math.round((Date.now() - start) / 50) * 50, "ms"); // ~50 ms
```

**Explanation:** `await` inside a loop is correct only when order or dependencies require it. Code reviews often catch this performance bug.

## 5. Real-World Use Cases

- **Sequential:** migrations, multi-step checkout, paginated APIs where each page gives the next cursor.
- **Parallel:** page data loading, fetching several independent resources.
- **Concurrency-limited:** image processing, bulk email, crawling, uploading many files, calling rate-limited APIs.
- **Batches:** bulk database inserts where the database accepts N rows per statement.

## 6. Common Interview Follow-Up Questions

**Q: Is `Promise.all` truly parallel?**
A: It is concurrent: the I/O happens simultaneously in the runtime, but JavaScript callbacks still run one at a time on the main thread.

**Q: When does a promise start executing?**
A: When it is created (the executor runs immediately). Awaiting only waits for the result.

**Q: How do you limit concurrency?**
A: Batch processing or a worker pool / semaphore (`p-limit`).

**Q: How do you keep results in order with a pool?**
A: Store each result at its original index.

## 7. Common Mistakes and Best Practices

- **Mistake:** `await` inside loops for independent work.
- **Mistake:** unbounded `Promise.all` over thousands of items.
- **Mistake:** parallelizing operations that must be ordered.
- **Best practice:** default to `Promise.all` for a few independent operations; use a concurrency limit for many.
- **Best practice:** decide how failures should behave (fail-fast vs collect errors with `allSettled`).

## 8. Key Takeaways

- Sequential = sum of durations; parallel = roughly the longest duration.
- Promises start when created, not when awaited.
- Use sequential execution for dependencies and ordering.
- Use `Promise.all` for small sets of independent work.
- Use batching or a concurrency limit for large workloads.

## References

- [MDN: Promise.all()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)
- [MDN: for...of](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for...of)
- [JavaScript.info: Async/await](https://javascript.info/async-await)
- [p-limit (npm)](https://www.npmjs.com/package/p-limit)
