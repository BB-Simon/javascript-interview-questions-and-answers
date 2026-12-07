# Question 22: Race Conditions in Asynchronous Code

## 1. Interview Question

How do race conditions occur in single-threaded JavaScript? Describe common patterns (out-of-order responses, check-then-act, lost updates, double submission, initialization races) and the techniques to prevent them, both in the browser and on the server.

## 2. Short Interview Answer

A race condition occurs when **the correctness of the result depends on the timing or order** of asynchronous events. JavaScript has no data races on ordinary objects (run-to-completion), but every `await`, callback, or event boundary is a point where **other code can run and change state**. Common patterns: (1) **out-of-order responses**: a slower, older request finishes after a newer one and overwrites fresh data; (2) **check-then-act**: checking a condition, awaiting, then acting on a stale assumption (double-spend, duplicate creation); (3) **lost updates**: read-modify-write sequences interleaved across `await` or across servers; (4) **double submission**: users clicking twice before the first request completes; (5) **initialization races**: several callers trigger the same lazy initialization concurrently. Prevention: **cancel or ignore stale work** (`AbortController`, request IDs/"latest wins"), **memoize in-flight promises** (single-flight), **serialize critical sections** (mutex or queue), make operations **atomic at the source of truth** (database transactions, conditional updates, unique constraints), use **optimistic concurrency** (version numbers/ETags), and make server operations **idempotent** (idempotency keys).

## 3. Detailed Explanation

### Out-of-order responses

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant UI as Search UI
    participant API as Server

    U->>UI: types "ja"
    UI->>API: GET /search?q=ja (slow: 300ms)
    U->>UI: types "java"
    UI->>API: GET /search?q=java (fast: 100ms)
    API-->>UI: results for "java"
    UI->>UI: render "java" results ✅
    API-->>UI: results for "ja" (late)
    UI->>UI: render "ja" results ❌ (stale overwrite)
```

**Reading the diagram:** responses arrive in a different order than requests were sent. Without protection, the UI ends up showing results for an outdated query.

### Patterns and fixes

| Race | Symptom | Fix |
|---|---|---|
| Out-of-order responses | Stale data displayed | Abort previous request; ignore responses whose ID is not the latest |
| Check-then-act | Duplicate records, overdrafts | Atomic DB operations, unique constraints, locks |
| Lost update | Last write silently overwrites another | Optimistic concurrency (version/ETag), atomic increments, transactions |
| Double submit | Duplicate orders/payments | Disable during submission, single-flight, idempotency keys on the server |
| Initialization race | Expensive init runs N times | Cache the in-flight promise |
| Unmount race | Setting state on unmounted component | Abort on cleanup; check a flag |

### Where to solve it

- **Client-side techniques** (aborting, single-flight, disabling buttons) improve UX but are **not sufficient** for data integrity: multiple tabs, devices, retries, and servers exist.
- **Server/database guarantees** (transactions, constraints, conditional writes, idempotency) are the real protection.

## 4. Code Examples

### Example 1: "Latest wins" with request IDs

```javascript
function latestOnly(asyncFn) {
  let latestId = 0;
  return async (...args) => {
    const id = ++latestId;
    const result = await asyncFn(...args);
    if (id !== latestId) throw Object.assign(new Error("stale"), { name: "StaleResultError" });
    return result;
  };
}

const fakeSearch = (q, ms) => new Promise((r) => setTimeout(() => r(`results:${q}`), ms));
const search = latestOnly(fakeSearch);
const rendered = [];

const render = (p) => p.then((r) => rendered.push(r)).catch((e) => e.name === "StaleResultError" || Promise.reject(e));
await Promise.all([render(search("ja", 30)), render(search("java", 10))]);
console.log(rendered); // ['results:java'] (the late "ja" response is ignored)
```

**Explanation:** each call gets an ID; only the result of the most recent call is used. Combine with `AbortController` to also stop the network work (see the cancellation question).

### Example 2: Single-flight (deduplicating concurrent calls)

```javascript
function singleFlight(asyncFn) {
  const inFlight = new Map();
  return (key) => {
    if (inFlight.has(key)) return inFlight.get(key);
    const promise = asyncFn(key).finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  };
}

let calls = 0;
const loadConfig = singleFlight(async (env) => {
  calls++;
  await new Promise((r) => setTimeout(r, 10));
  return { env, featureFlags: ["a"] };
});

const [a, b, c] = await Promise.all([loadConfig("prod"), loadConfig("prod"), loadConfig("prod")]);
console.log(calls, a === b && b === c); // 1 true
```

**Explanation:** concurrent callers share the same in-flight promise instead of triggering three loads. Removing the entry in `finally` allows a retry after failure (caching rejected promises forever is a common bug).

### Example 3: Lost update and optimistic concurrency

```javascript
// Simulated document store with versions
const store = { doc: { title: "Draft", version: 1 } };

async function save(update, expectedVersion) {
  await null; // network latency
  if (store.doc.version !== expectedVersion) {
    throw Object.assign(new Error("Conflict: document changed"), { status: 409 });
  }
  store.doc = { ...store.doc, ...update, version: expectedVersion + 1 };
  return store.doc;
}

async function editTitle(newTitle) {
  const { version } = store.doc;          // read
  return save({ title: newTitle }, version); // conditional write
}

const outcomes = await Promise.allSettled([editTitle("Alice's title"), editTitle("Bob's title")]);
console.log(outcomes.map((o) => o.status), store.doc);
// ['fulfilled', 'rejected'] { title: "Alice's title", version: 2 }
```

**Explanation:** both editors read version 1; the first write succeeds and bumps the version, the second is rejected with a conflict instead of silently overwriting. HTTP APIs implement this with `ETag` + `If-Match` headers; databases with `UPDATE ... WHERE version = ?`.

### Example 4: Atomic operations at the database

```javascript
// ❌ Check-then-act across round trips (race between two requests)
// const user = await db.query("SELECT credits FROM users WHERE id = $1", [id]);
// if (user.credits >= cost) {
//   await db.query("UPDATE users SET credits = credits - $1 WHERE id = $2", [cost, id]);
// }

// ✅ Single conditional statement: the database guarantees atomicity
// const result = await db.query(
//   "UPDATE users SET credits = credits - $1 WHERE id = $2 AND credits >= $1 RETURNING credits",
//   [cost, id]
// );
// if (result.rowCount === 0) throw new Error("Insufficient credits");

// ✅ Unique constraints prevent duplicate creation even under concurrency
// CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
const pattern = "conditional UPDATE + unique constraints";
console.log(pattern);
```

**Explanation:** with multiple server instances, in-process locks cannot help. Push invariants into the database: conditional updates, constraints, transactions with appropriate isolation, or `SELECT ... FOR UPDATE`.

### Example 5: Preventing double submission

```javascript
// Client: disable while pending and reuse the same idempotency key on retry
function createSubmitHandler(submit) {
  let pending = null;
  return (payload) => {
    if (pending) return pending; // ignore double clicks
    const idempotencyKey = crypto.randomUUID();
    pending = submit(payload, idempotencyKey).finally(() => {
      pending = null;
    });
    return pending;
  };
}

// Server: remember results by idempotency key
const processed = new Map();
async function chargeOnce(payload, idempotencyKey) {
  if (processed.has(idempotencyKey)) return processed.get(idempotencyKey);
  const resultPromise = (async () => ({ chargeId: `ch_${processed.size + 1}`, amount: payload.amount }))();
  processed.set(idempotencyKey, resultPromise);
  return resultPromise;
}

const handleSubmit = createSubmitHandler(chargeOnce);
const [first, second] = await Promise.all([handleSubmit({ amount: 50 }), handleSubmit({ amount: 50 })]);
console.log(first === second, processed.size); // true 1
```

**Explanation:** the client dedupes clicks; the server's idempotency key protects against retries and duplicate requests from any source (this is how Stripe's `Idempotency-Key` header works). In production, the key store must be shared and persistent (database or Redis).

## 5. Real-World Use Cases

- **Search/autocomplete and route loaders:** latest-wins or abort.
- **Payments and orders:** idempotency keys, database constraints.
- **Collaborative editing:** optimistic concurrency, CRDTs/OT for real-time merging.
- **Token refresh:** single-flight to avoid multiple simultaneous refresh requests.
- **Inventory/booking systems:** conditional updates to prevent overselling.

## 6. Common Interview Follow-Up Questions

**Q: How can a single-threaded language have race conditions?**
A: Interleaving happens at async boundaries; state can change between an `await` and the next statement.

**Q: Is disabling the submit button enough to prevent duplicate orders?**
A: No. Retries, multiple tabs, and network replays still happen; the server must be idempotent.

**Q: What is optimistic concurrency control?**
A: Writes include the version they were based on; the server rejects writes if the version has changed.

**Q: How do you handle concurrent token refreshes?**
A: Share one in-flight refresh promise among all callers (single-flight) and retry the original requests after it resolves.

## 7. Common Mistakes and Best Practices

- **Mistake:** relying only on client-side guards for data integrity.
- **Mistake:** caching rejected promises forever in single-flight helpers.
- **Mistake:** read-modify-write across `await` without coordination.
- **Best practice:** make invariants atomic where the data lives.
- **Best practice:** design APIs to be idempotent; use versions/ETags for updates.

## 8. Key Takeaways

- Races arise when results depend on timing across async boundaries.
- Out-of-order responses: abort or ignore stale results.
- Duplicate work: single-flight in-flight promises.
- Lost updates and check-then-act: atomic DB operations, optimistic concurrency.
- Server-side idempotency is essential for operations like payments.

## References

- [MDN: AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)
- [MDN: HTTP conditional requests (ETag, If-Match)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Conditional_requests)
- [Stripe: Idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- [PostgreSQL: Transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- [OWASP: Testing for race conditions (business logic)](https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/10-Business_Logic_Testing/README)
