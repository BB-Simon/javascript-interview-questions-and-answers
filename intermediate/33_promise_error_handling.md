# Question 33: Promise Error Handling

## 1. Interview Question

How do errors propagate through promise chains? What is the difference between `.then(onSuccess, onError)` and `.then(onSuccess).catch(onError)`? What are unhandled rejections, and how do you handle errors correctly in async code?

## 2. Short Interview Answer

A rejected promise **skips** all fulfillment handlers until it reaches a rejection handler (`.catch` or the second argument of `.then`). Errors **thrown** inside any handler automatically reject the promise returned by that `.then`, so a single `.catch` at the end of a chain handles errors from every previous step. `.then(onSuccess, onError)` does **not** catch errors thrown **inside** `onSuccess`, because both handlers are attached to the same promise; `.then(onSuccess).catch(onError)` does, since the `.catch` is attached to the promise returned by `.then`. After a `.catch` returns normally, the chain **recovers** (continues as fulfilled); to keep it rejected, rethrow. A rejection with no handler is an **unhandled rejection**: browsers log a warning and fire `unhandledrejection`, and Node.js (v15+) crashes the process by default. With `async`/`await`, use `try...catch` around `await`, and never leave promises "floating" without handling.

## 3. Detailed Explanation

### How errors travel

```mermaid
flowchart LR
    A["fetchUser()"] -->|"fulfilled"| B[".then(loadOrders)"]
    B -->|"throws / rejects"| C[".then(formatOrders)<br/>⏭ skipped"]
    C --> D[".then(render)<br/>⏭ skipped"]
    D --> E[".catch(showError)<br/>✅ handles the error"]
    E -->|"returns normally → recovered"| F[".then(trackPageView)<br/>runs"]
    E -->|"rethrows"| G["next .catch or unhandled rejection"]

    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    classDef skip fill:#e5e7eb,stroke:#374151,color:#000
    classDef err fill:#fecaca,stroke:#b91c1c,color:#000
    classDef handle fill:#fde68a,stroke:#b45309,color:#000
    class A,F ok
    class C,D skip
    class B,G err
    class E handle
```

**Reading the diagram:** once a step rejects, fulfillment handlers are skipped (gray) until a rejection handler (yellow) runs. Returning normally from `.catch` recovers the chain; rethrowing keeps it rejected.

### `.then(a, b)` vs `.then(a).catch(b)`

| | `.then(onSuccess, onError)` | `.then(onSuccess).catch(onError)` |
|---|---|---|
| Catches rejection of the previous promise | ✅ | ✅ |
| Catches errors thrown in `onSuccess` | ❌ | ✅ |
| Use case | Handle failure of one specific step, different from later errors | General error handling for the chain |

### Sources of rejection

- `reject(error)` in an executor.
- `throw` inside an executor (only before `resolve`/`reject` is called, and only synchronously).
- `throw` inside any `.then`/`.catch`/`.finally` handler.
- Returning a rejected promise from a handler.
- `await` of a rejected promise inside an `async` function (rejects the function's promise).

### Unhandled rejections

| Environment | Behavior |
|---|---|
| Browser | Console error, `unhandledrejection` event on `window` |
| Node.js (v15+) | Default `--unhandled-rejections=throw`: emits `unhandledRejection`; if no listener, the process crashes |

Global handlers are for **logging and reporting**, not for normal error handling.

## 4. Code Examples

### Example 1: One `.catch` for the whole chain

```javascript
const steps = [];

Promise.resolve("user-1")
  .then((id) => {
    steps.push("loaded user");
    return { id, orders: null };
  })
  .then((user) => {
    steps.push("reading orders");
    return user.orders.length; // TypeError: cannot read 'length' of null
  })
  .then(() => steps.push("rendered")) // skipped
  .catch((error) => {
    steps.push(`caught ${error.name}`);
  })
  .finally(() => console.log(steps));
// ['loaded user', 'reading orders', 'caught TypeError']
```

**Explanation:** the `TypeError` thrown in the second handler rejects its promise. The third handler is skipped, and `.catch` handles it. Errors from **any** step land in the same place.

### Example 2: The `.then(a, b)` trap

```javascript
const parse = (text) => JSON.parse(text); // may throw

Promise.resolve("{bad json")
  .then(parse, (error) => console.log("never called for parse errors"))
  .catch((error) => console.log("outer catch:", error.name)); // "outer catch: SyntaxError"

Promise.resolve("{bad json")
  .then(parse, () => console.log("not called"));
// ❌ SyntaxError becomes an unhandled rejection: the second argument only
// handles rejections of the PREVIOUS promise, not errors thrown in `parse`.
```

**Explanation:** the second argument of `.then` is attached to the same promise as `parse`, so it cannot see errors thrown by `parse`. Use `.catch` after `.then`. (The second chain in this example deliberately produces an unhandled rejection.)

### Example 3: Recovery vs rethrowing

```javascript
function loadSettings(fetchSettings) {
  return fetchSettings()
    .catch((error) => {
      if (error.code === "NOT_FOUND") {
        return { theme: "light" };        // expected error: recover with defaults
      }
      throw error;                         // unexpected: keep the chain rejected
    });
}

const notFound = () => Promise.reject(Object.assign(new Error("missing"), { code: "NOT_FOUND" }));
const serverDown = () => Promise.reject(Object.assign(new Error("503"), { code: "UNAVAILABLE" }));

loadSettings(notFound).then((s) => console.log("settings:", s.theme));  // "settings: light"
loadSettings(serverDown).catch((e) => console.log("failed:", e.message)); // "failed: 503"
```

**Explanation:** handle only the errors you understand; rethrow the rest. Catching everything and returning a default would hide real outages.

### Example 4: `async`/`await` error handling

```javascript
async function getOrderSummary(api, orderId) {
  let order;
  try {
    order = await api.getOrder(orderId);
  } catch (error) {
    throw new Error(`Could not load order ${orderId}`, { cause: error });
  }

  // Errors here (programming bugs) are not wrapped: they propagate as-is
  return `${order.id}: ${order.items.length} items`;
}

const api = {
  getOrder: async (id) => {
    if (id === "missing") throw new Error("404");
    return { id, items: [1, 2] };
  },
};

getOrderSummary(api, "A1").then(console.log);              // "A1: 2 items"
getOrderSummary(api, "missing").catch((error) => {
  console.log(error.message, "| cause:", error.cause.message); // "Could not load order missing | cause: 404"
});
```

**Explanation:** `try...catch` around `await` catches rejections. Keeping the `try` block small makes it clear which failures are expected. `cause` preserves the original error.

### Example 5: Floating promises and `return await`

```javascript
async function saveWithoutAwait(db, record) {
  try {
    db.save(record); // ❌ not awaited: rejection escapes the try block
  } catch (error) {
    console.log("never reached");
  }
}

async function saveCorrectly(db, record) {
  try {
    return await db.save(record); // ✅ rejection is caught here
  } catch (error) {
    console.log("save failed:", error.message);
    return null;
  }
}

const failingDb = { save: async () => { throw new Error("disk full"); } };
saveCorrectly(failingDb, {}).then((result) => console.log("result:", result));
// "save failed: disk full", then "result: null"
```

**Explanation:** inside `try`, `return promise` (without `await`) returns the promise **before** it settles, so the `catch` block cannot see its rejection. `return await` waits inside the `try`. Calling an async function without `await` or `.catch` creates a **floating promise**; ESLint's `no-floating-promises` (typescript-eslint) rule catches this.

### Example 6: Global safety nets

```javascript
// Browser
// window.addEventListener("unhandledrejection", (event) => {
//   reportToMonitoring(event.reason);
// });

// Node.js
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
  process.exitCode = 1; // log, report, and usually exit/restart gracefully
});
```

**Explanation:** global handlers are a last line of defense for logging. They do not replace local handling, and in Node.js the process state may be inconsistent after an unexpected error, so restarting is common practice.

## 5. Real-World Use Cases

- **API layers:** convert low-level errors (network, HTTP status) into domain errors with `cause`.
- **UI:** show error states and retry buttons in `.catch`, hide spinners in `.finally`.
- **Background jobs:** catch per-job errors so one failure does not crash the worker.
- **Monitoring:** report unhandled rejections to Sentry/Datadog.

## 6. Common Interview Follow-Up Questions

**Q: Does `.catch` stop the chain?**
A: No. It returns a new promise. If the handler returns normally, the chain continues as fulfilled.

**Q: Will `try...catch` catch a rejection of a promise that is not awaited?**
A: No. You must `await` it (or attach `.catch`).

**Q: What happens with an error thrown inside `setTimeout` inside a promise executor?**
A: It is not converted into a rejection, because it is thrown later, outside the executor's synchronous execution. It becomes an uncaught exception. Call `reject` inside the timer callback instead.

**Q: What is the difference between `throw` and `return Promise.reject()` inside `.then`?**
A: Effectively the same: both reject the promise returned by `.then`.

## 7. Common Mistakes and Best Practices

- **Mistake:** using `.then(a, b)` expecting `b` to catch errors in `a`.
- **Mistake:** swallowing errors (`.catch(() => {})`) without logging.
- **Mistake:** floating promises and `return` without `await` inside `try`.
- **Mistake:** rejecting with strings instead of `Error` objects (no stack trace).
- **Best practice:** end every chain with `.catch`, or `await` inside `try...catch`.
- **Best practice:** handle expected errors locally, rethrow unexpected ones, and report unhandled rejections globally.

## 8. Key Takeaways

- Rejections skip fulfillment handlers until a rejection handler runs.
- Thrown errors in handlers become rejections.
- `.then(a, b)` does not catch errors in `a`; use `.catch`.
- A `.catch` that returns normally recovers the chain; rethrow to propagate.
- Unhandled rejections crash Node.js by default; avoid floating promises.

## References

- [MDN: Using promises — error handling](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises#error_handling)
- [MDN: Promise.prototype.catch()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/catch)
- [MDN: Window: unhandledrejection event](https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event)
- [Node.js: Event 'unhandledRejection'](https://nodejs.org/api/process.html#event-unhandledrejection)
- [JavaScript.info: Error handling with promises](https://javascript.info/promise-error-handling)
