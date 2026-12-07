# Question 25: Error Propagation in Asynchronous Systems

## 1. Interview Question

How do errors propagate across promises, async functions, event emitters, streams, timers, and workers? Where do errors get lost, how do you preserve context (causes, stack traces) across layers, and how should a large async system be designed so failures are visible and handled at the right level?

## 2. Short Interview Answer

Errors propagate differently depending on the mechanism. In **promise chains and `async`/`await`**, a thrown error or rejection travels down the chain until a `catch` handles it; if nothing does, it becomes an **unhandled rejection** (Node.js crashes by default). **Callbacks** (timers, event listeners) are invoked by the runtime, so errors thrown there **cannot be caught by the code that registered them**; they become **uncaught exceptions**. **`EventEmitter`** treats an `'error'` event with no listener as a **thrown exception** that crashes the process. **Streams** emit `'error'`, and with `.pipe()` errors **do not propagate** between stages (`pipeline` fixes this). **Workers** report errors via `error` events on the worker object. Errors get lost through **floating promises**, swallowed `catch` blocks, `forEach` with async callbacks, and missing `'error'` listeners. Good design: **wrap errors with context using `cause`** (`new Error("Failed to load invoice", { cause })`), use **typed/classified errors** (operational vs programmer errors, retryable vs not), **handle at boundaries** (request handler, job runner, UI error boundary), **aggregate** errors from parallel work (`AggregateError`, `allSettled`), and use **global handlers only for logging and graceful shutdown**.

## 3. Detailed Explanation

### How errors travel

```mermaid
flowchart TD
    subgraph Promise["Promises / async-await"]
        P1["throw in async fn"] --> P2["caller's await rethrows"]
        P2 --> P3["boundary try/catch<br/>(route handler, job runner)"]
        P2 -.->|"no handler"| UR["unhandledRejection<br/>(Node: crash by default)"]
    end
    subgraph Callback["Timers / listeners"]
        C1["throw inside setTimeout or<br/>event listener callback"] --> UE["uncaughtException /<br/>window.onerror"]
    end
    subgraph Emitter["EventEmitter / streams"]
        E1["emit('error') with no listener"] --> UE
        E2["stream error with .pipe()"] -.->|"not forwarded"| LEAK["other streams left open"]
        E3["stream error with pipeline()"] --> P3
    end

    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    classDef bad fill:#fecaca,stroke:#b91c1c,color:#000
    classDef mid fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class P1,P2,C1,E1,E2,E3 mid
    class P3 ok
    class UR,UE,LEAK bad
```

**Reading the diagram:** errors flow naturally through promise chains to a boundary handler (green). Errors in callbacks and unhandled `'error'` events escape to global handlers (red), and `.pipe()` leaves other streams open.

### Error classification

| Kind | Examples | Handling |
|---|---|---|
| Operational (expected) | Network timeout, 404, validation failure, disk full | Handle: retry, fallback, user message |
| Programmer (bug) | `TypeError`, undefined access, wrong arguments | Fix the code; log; in Node, often restart the process |
| Retryable | 429, 503, timeouts, connection resets | Retry with backoff (if idempotent) |
| Non-retryable | 400, 401, 403, 422 | Surface to user/caller |

### Where errors get lost

| Pattern | Why |
|---|---|
| `doAsync();` without `await`/`.catch` | Floating promise |
| `items.forEach(async (x) => ...)` | Returned promises are ignored |
| `catch (e) {}` | Swallowed |
| `.then(onSuccess, onError)` | Errors in `onSuccess` are not caught by `onError` |
| Missing `'error'` listener | Crash (emitters) or silent leak (streams with pipe) |
| Error thrown in `setTimeout` inside `try` | Thrown later, outside the `try` |

## 4. Code Examples

### Example 1: Adding context with `cause`

```javascript
class InvoiceError extends Error {
  constructor(message, { cause, invoiceId } = {}) {
    super(message, { cause });
    this.name = "InvoiceError";
    this.invoiceId = invoiceId;
  }
}

async function fetchInvoiceRaw(id) {
  throw Object.assign(new Error("ECONNRESET"), { code: "ECONNRESET" });
}

async function loadInvoice(id) {
  try {
    return await fetchInvoiceRaw(id);
  } catch (error) {
    throw new InvoiceError(`Could not load invoice ${id}`, { cause: error, invoiceId: id });
  }
}

try {
  await loadInvoice("inv_42");
} catch (error) {
  let depth = 0;
  for (let e = error; e; e = e.cause) console.log(`${"  ".repeat(depth++)}${e.name}: ${e.message}`);
}
```

**Expected output**

```text
InvoiceError: Could not load invoice inv_42
  Error: ECONNRESET
```

**Explanation:** each layer adds domain context while preserving the original error (and its stack) in `cause`. Logging the cause chain gives both "what failed" and "why".

### Example 2: Errors in callbacks escape `try...catch`

```javascript
process.on("uncaughtException", (error) => {
  console.log("global handler:", error.message);
});

try {
  setTimeout(() => {
    throw new Error("thrown inside a timer");
  }, 0);
} catch (error) {
  console.log("never reached");
}

// ✅ Convert callback-based work into promises so errors flow to the caller
const runLater = (fn) =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(fn());
      } catch (error) {
        reject(error);
      }
    }, 0);
  });

await runLater(() => { throw new Error("caught properly"); })
  .catch((error) => console.log("local handler:", error.message));
```

**Expected output**

```text
global handler: thrown inside a timer
local handler: caught properly
```

**Explanation:** the `try` block finished long before the timer fired. Promisifying the callback routes the error to a handler the caller controls.

### Example 3: `EventEmitter` and stream errors

```javascript
import { EventEmitter } from "node:events";
import { pipeline } from "node:stream/promises";
import { Readable, Writable } from "node:stream";

const emitter = new EventEmitter();
try {
  emitter.emit("error", new Error("no listener")); // throws synchronously
} catch (error) {
  console.log("emitter threw:", error.message);
}

const failingSource = new Readable({
  read() {
    this.destroy(new Error("source failed"));
  },
});
const sink = new Writable({ write(chunk, enc, cb) { cb(); } });

try {
  await pipeline(failingSource, sink);
} catch (error) {
  console.log("pipeline rejected:", error.message, "| sink destroyed:", sink.destroyed);
}
```

**Expected output**

```text
emitter threw: no listener
pipeline rejected: source failed | sink destroyed: true
```

**Explanation:** emitting `'error'` without a listener throws (and would crash if uncaught). `pipeline` turns stream errors into a single rejection and cleans up every stage.

### Example 4: Aggregating errors from parallel work

```javascript
async function sendNotifications(users, send) {
  const results = await Promise.allSettled(users.map((user) => send(user)));
  const failures = results
    .map((result, i) => ({ result, user: users[i] }))
    .filter(({ result }) => result.status === "rejected");

  if (failures.length > 0) {
    throw new AggregateError(
      failures.map(({ result, user }) => new Error(`Failed for ${user}`, { cause: result.reason })),
      `${failures.length}/${users.length} notifications failed`
    );
  }
  return results.length;
}

try {
  await sendNotifications(["ada", "bob", "cy"], async (user) => {
    if (user === "bob") throw new Error("mailbox full");
  });
} catch (error) {
  console.log(error.message);                          // "1/3 notifications failed"
  console.log(error.errors.map((e) => `${e.message}: ${e.cause.message}`)); // ['Failed for bob: mailbox full']
}
```

**Explanation:** partial failures are reported with full detail instead of failing fast or being silently dropped. The caller decides whether partial success is acceptable.

### Example 5: A boundary handler with classification

```javascript
class AppError extends Error {
  constructor(message, { status = 500, code = "INTERNAL", retryable = false, cause } = {}) {
    super(message, { cause });
    Object.assign(this, { name: "AppError", status, code, retryable });
  }
}

const isOperational = (error) => error instanceof AppError;

// Boundary: e.g. an HTTP route wrapper
const withErrorBoundary = (handler) => async (req) => {
  try {
    return { status: 200, body: await handler(req) };
  } catch (error) {
    if (isOperational(error)) {
      return { status: error.status, body: { code: error.code, message: error.message } };
    }
    console.error("BUG:", error);                     // log with stack for engineers
    return { status: 500, body: { code: "INTERNAL", message: "Something went wrong" } }; // no leak of internals
  }
};

const getUser = withErrorBoundary(async ({ id }) => {
  if (!id) throw new AppError("id is required", { status: 400, code: "VALIDATION" });
  return { id };
});

console.log(await getUser({}));        // { status: 400, body: { code: 'VALIDATION', message: 'id is required' } }
console.log(await getUser({ id: 7 })); // { status: 200, body: { id: 7 } }
```

**Explanation:** operational errors become well-defined responses; unexpected errors are logged with full detail but shown to clients generically (avoiding information leakage). Frameworks provide this via error middleware (Express, Fastify) and error boundaries (React).

## 5. Real-World Use Cases

- **Microservices:** wrapping downstream errors with context and correlation IDs.
- **Job queues:** per-job error handling with retries and dead-letter queues.
- **Frontend:** React error boundaries plus `unhandledrejection` reporting to Sentry.
- **CLIs:** printing cause chains and setting non-zero exit codes.

## 6. Common Interview Follow-Up Questions

**Q: Why can't `try...catch` catch errors thrown in `setTimeout` callbacks?**
A: The callback runs later in a different task; the `try` block has already completed.

**Q: What happens when an `EventEmitter` emits `'error'` with no listener?**
A: The error is thrown; if uncaught, the Node.js process crashes.

**Q: Should Node.js continue after `uncaughtException`?**
A: Generally no: the process may be in an inconsistent state. Log, flush, and exit; let a supervisor restart it.

**Q: What is `Error.prototype.cause` for?**
A: Chaining errors to preserve the original failure while adding higher-level context (ES2022).

## 7. Common Mistakes and Best Practices

- **Mistake:** swallowing errors or logging and continuing as if nothing happened.
- **Mistake:** rethrowing new errors without `cause`, losing the original stack.
- **Mistake:** exposing internal error messages to end users.
- **Mistake:** using `.pipe()` without error handling.
- **Best practice:** handle errors at boundaries; classify them; preserve causes.
- **Best practice:** global handlers for reporting and graceful shutdown only.

## 8. Key Takeaways

- Promises propagate errors down chains; callbacks escape to global handlers.
- Missing `'error'` listeners crash Node.js; prefer `pipeline` for streams.
- Wrap errors with context using `cause`; aggregate parallel failures.
- Classify errors (operational vs bug, retryable vs not) and handle at boundaries.
- Avoid floating promises, swallowed errors, and leaking internals.

## References

- [MDN: Error.prototype.cause](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause)
- [MDN: AggregateError](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AggregateError)
- [Node.js: Errors](https://nodejs.org/api/errors.html)
- [Node.js: events — Error events](https://nodejs.org/api/events.html#error-events)
- [Node.js: process 'uncaughtException' warning](https://nodejs.org/api/process.html#warning-using-uncaughtexception-correctly)
