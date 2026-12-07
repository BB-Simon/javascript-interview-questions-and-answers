# Question 49: Error Handling Architecture and Observability

## 1. Interview Question

How do you design error handling for a large JavaScript application? Explain the difference between operational errors and programmer errors, custom error hierarchies with `cause`, where errors should be caught (boundaries), global handlers (`unhandledrejection`, `uncaughtException`, React error boundaries), and how structured logging, metrics, tracing, and error monitoring work together to make production systems observable.

## 2. Short Interview Answer

Good error handling starts by **classifying errors**. **Operational errors** are expected runtime conditions (invalid input, not found, timeouts, a dependency being down): handle them, return meaningful responses, retry or degrade. **Programmer errors** are bugs (`TypeError: cannot read properties of undefined`, broken invariants): don't try to "handle" them locally; **fail loudly**, report them, and in Node.js often **restart** the process because its state may be corrupt. Use a small **hierarchy of custom errors** (`ValidationError`, `NotFoundError`, `ExternalServiceError`) with **stable codes**, HTTP status mapping, and **`cause`** to preserve the original error when wrapping. Catch errors at **boundaries**, not everywhere: the HTTP handler or middleware (translate to responses), the job runner, the UI error boundary, and integration adapters (translate vendor errors). Install **global handlers** as a last resort for reporting: `window.onerror`/`unhandledrejection` in browsers; `process.on("uncaughtException"/"unhandledRejection")` in Node.js. **Observability** answers "what is happening in production?" through **structured logs** (JSON with context and correlation IDs), **metrics** (rates, latencies, error ratios for alerting), **distributed traces** (OpenTelemetry spans across services), and **error monitoring** (Sentry and similar tools, with source maps, grouping, and release tracking). Never leak internals (stack traces, SQL) to clients; log them with a **request ID** the client can quote.

## 3. Detailed Explanation

### Operational vs programmer errors

| | Operational | Programmer (bug) |
|---|---|---|
| Examples | Validation failure, 404, timeout, rate limit, disk full | `undefined is not a function`, wrong argument type, violated invariant |
| Expected? | Yes, part of normal operation | No |
| Handling | Recover, retry, return 4xx/5xx with a clear message | Report, fail fast, fix the code |
| Process state | Fine | Possibly corrupted → restart (Node.js) |

### Where errors are caught and reported

```mermaid
flowchart TB
    subgraph Inner["Domain / service layer"]
        D1["throw new NotFoundError('User', id)"]
        D2["throw new ExternalServiceError('payments', { cause })"]
    end
    subgraph Boundary["Boundaries (catch & translate)"]
        H["HTTP error middleware<br/>→ status + problem JSON"]
        J["Job runner<br/>→ retry / dead-letter"]
        UI["React error boundary<br/>→ fallback UI"]
    end
    subgraph Global["Global last-resort handlers"]
        G1["unhandledrejection / window.onerror"]
        G2["process uncaughtException → log, flush, exit"]
    end
    subgraph Obs["Observability"]
        L["Structured logs<br/>(requestId, userId, code)"]
        M["Metrics<br/>(error rate, latency)"]
        T["Traces<br/>(OpenTelemetry spans)"]
        S["Error monitoring<br/>(Sentry: stack + source maps)"]
    end
    D1 --> H
    D2 --> H
    D2 --> J
    H --> L
    H --> M
    J --> L
    UI --> S
    G1 --> S
    G2 --> L
    H --> T

    classDef inner fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef boundary fill:#fde68a,stroke:#b45309,color:#000
    classDef global fill:#fecaca,stroke:#b91c1c,color:#000
    classDef obs fill:#bbf7d0,stroke:#15803d,color:#000
    class D1,D2 inner
    class H,J,UI boundary
    class G1,G2 global
    class L,M,T,S obs
```

**Reading the diagram:** inner layers throw meaningful errors without worrying about presentation. Boundaries translate them into responses, retries, or fallback UI, and feed observability signals. Global handlers catch anything that escaped and make sure it is reported.

### The pillars of observability

| Signal | Answers | Example tool |
|---|---|---|
| Logs | What happened in this request? | pino, Winston → Loki/ELK/Datadog |
| Metrics | How often/how fast, trends, alerts | Prometheus, OpenTelemetry metrics |
| Traces | Where did time go across services? | OpenTelemetry, Jaeger, Tempo |
| Errors | Which exceptions, how often, since which release? | Sentry, Rollbar, Bugsnag |

## 4. Code Examples

### Example 1: A custom error hierarchy with codes and `cause`

```javascript
class AppError extends Error {
  constructor(message, { code = "INTERNAL", status = 500, details, cause, expose = false } = {}) {
    super(message, { cause });
    this.name = new.target.name;
    this.code = code;
    this.status = status;
    this.details = details;
    this.expose = expose; // safe to show message to clients?
  }
}

class ValidationError extends AppError {
  constructor(details) {
    super("Invalid request", { code: "VALIDATION_FAILED", status: 422, details, expose: true });
  }
}

class NotFoundError extends AppError {
  constructor(resource, id) {
    super(`${resource} ${id} not found`, { code: "NOT_FOUND", status: 404, expose: true });
  }
}

class ExternalServiceError extends AppError {
  constructor(service, { cause }) {
    super(`${service} unavailable`, { code: "UPSTREAM_UNAVAILABLE", status: 503, cause });
  }
}

try {
  try {
    throw new Error("ECONNRESET");
  } catch (networkError) {
    throw new ExternalServiceError("payments", { cause: networkError });
  }
} catch (error) {
  console.log(error instanceof AppError, error.name, error.code, error.status); // true "ExternalServiceError" "UPSTREAM_UNAVAILABLE" 503
  console.log(error.cause.message);                                              // "ECONNRESET"
}
```

**Explanation:** stable `code`s let clients and dashboards react to error types without parsing messages. `cause` preserves the root error for logs without leaking it to clients. `expose` makes the "safe to show" decision explicit.

### Example 2: Centralized HTTP error middleware (Express-style)

```javascript
function errorMiddleware(logger) {
  // Express recognizes error handlers by their 4 parameters
  return (error, req, res, _next) => {
    const isAppError = error instanceof Error && "code" in error && "status" in error;
    const status = isAppError ? error.status : 500;

    logger[status >= 500 ? "error" : "warn"]({
      msg: error.message,
      code: error.code ?? "UNHANDLED",
      requestId: req.id,
      path: req.path,
      stack: status >= 500 ? error.stack : undefined,
      cause: error.cause?.message,
    });

    res.status(status).json({
      type: `https://errors.example.com/${(error.code ?? "internal").toLowerCase()}`,
      title: isAppError && error.expose ? error.message : "Internal Server Error",
      status,
      code: error.code ?? "INTERNAL",
      requestId: req.id, // users and support can quote this
      ...(isAppError && error.expose && error.details ? { errors: error.details } : {}),
    });
  };
}

// Minimal simulation of Express objects
const logs = [];
const logger = { error: (e) => logs.push(["error", e.code]), warn: (e) => logs.push(["warn", e.code]) };
const res = { statusCode: 0, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; } };

const notFound = Object.assign(new Error("User 7 not found"), { code: "NOT_FOUND", status: 404, expose: true });
errorMiddleware(logger)(notFound, { id: "req-123", path: "/users/7" }, res, () => {});
console.log(res.statusCode, res.body.title, res.body.requestId); // 404 "User 7 not found" "req-123"

errorMiddleware(logger)(new TypeError("Cannot read properties of undefined"), { id: "req-124", path: "/x" }, res, () => {});
console.log(res.statusCode, res.body.title); // 500 "Internal Server Error" (internals not leaked)
console.log(logs); // [['warn', 'NOT_FOUND'], ['error', 'UNHANDLED']]
```

**Explanation:** one place translates errors into consistent responses (here following the RFC 9457 "problem details" shape), chooses log levels, and hides internal messages. Route handlers just throw. In Express 5, rejected promises from async handlers reach this middleware automatically.

### Example 3: Global last-resort handlers in Node.js

```javascript
// Typically in the process entry point (server.js)
function installProcessHandlers({ logger, server, flush }) {
  process.on("unhandledRejection", (reason) => {
    // Since Node 15, unhandled rejections crash the process by default; make it explicit and logged
    throw reason instanceof Error ? reason : new Error(`Unhandled rejection: ${String(reason)}`);
  });

  process.on("uncaughtException", async (error, origin) => {
    logger.fatal?.({ msg: error.message, stack: error.stack, origin });
    try {
      server?.close();                  // stop accepting new connections
      await flush?.();                  // flush logs / error monitoring
    } finally {
      process.exit(1);                  // let the supervisor (k8s, systemd, PM2) restart us
    }
  });
}

console.log(typeof installProcessHandlers); // "function"
```

**Explanation:** after an uncaught exception the process may be in an inconsistent state (half-finished operations, leaked locks), so the safe response is to report, shut down gracefully, and restart. These handlers are for reporting, not for "swallowing and continuing".

### Example 4: Structured logging with correlation IDs (AsyncLocalStorage)

```javascript
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

const requestContext = new AsyncLocalStorage();

const log = (level, msg, fields = {}) => {
  const ctx = requestContext.getStore() ?? {};
  console.log(JSON.stringify({ level, msg, requestId: ctx.requestId, userId: ctx.userId, ...fields }));
};

async function chargeCard(amount) {
  await new Promise((r) => setTimeout(r, 5));
  log("info", "card charged", { amount }); // no requestId parameter needed
}

async function handleRequest(userId) {
  return requestContext.run({ requestId: "req-" + randomUUID().slice(0, 8), userId }, async () => {
    log("info", "checkout started");
    await chargeCard(1999);
  });
}

await Promise.all([handleRequest("u1"), handleRequest("u2")]);
// {"level":"info","msg":"checkout started","requestId":"req-xxxxxxxx","userId":"u1"}
// {"level":"info","msg":"checkout started","requestId":"req-yyyyyyyy","userId":"u2"}
// {"level":"info","msg":"card charged","requestId":"req-xxxxxxxx","userId":"u1","amount":1999}
// {"level":"info","msg":"card charged","requestId":"req-yyyyyyyy","userId":"u2","amount":1999}
```

**Explanation:** `AsyncLocalStorage` propagates context through `await` and callbacks, so every log line in a request carries the same `requestId`, even when requests interleave. JSON logs are machine-searchable ("all errors for request X"). Libraries like pino provide fast structured logging; OpenTelemetry uses the same mechanism to propagate trace context.

### Example 5: Frontend error capture and React error boundaries

```javascript
// Browser global handlers: report what nothing else caught
function installBrowserErrorReporting(report) {
  window.addEventListener("error", (event) => {
    report({ type: "error", message: event.message, stack: event.error?.stack, source: event.filename });
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    report({ type: "unhandledrejection", message: reason?.message ?? String(reason), stack: reason?.stack });
  });
}

// React error boundary (class component: the only way to catch render errors)
// class ErrorBoundary extends React.Component {
//   state = { error: null };
//   static getDerivedStateFromError(error) { return { error }; }
//   componentDidCatch(error, info) { report({ message: error.message, componentStack: info.componentStack }); }
//   render() {
//     return this.state.error
//       ? <p role="alert">Something went wrong. <button onClick={() => this.setState({ error: null })}>Retry</button></p>
//       : this.props.children;
//   }
// }
// Usage: wrap independent regions (<ErrorBoundary><Comments /></ErrorBoundary>) so one widget's crash doesn't blank the page.
```

**Explanation:** global handlers catch errors from event handlers, timers, and promises. Error boundaries catch rendering errors in a subtree and show fallback UI. Upload **source maps** to your error-monitoring service (privately) so minified stack traces become readable, and tag errors with the release version to spot regressions.

## 5. Real-World Use Cases

- **APIs:** consistent problem-details responses, request IDs in every log and response.
- **Background jobs:** retries for operational errors, dead-letter queues for poison messages.
- **Frontends:** error boundaries per feature region, Sentry with source maps and session replay.
- **Microservices:** OpenTelemetry traces across services to find which hop failed or was slow.
- **SRE:** alerting on error-rate and latency SLOs rather than individual errors.

## 6. Common Interview Follow-Up Questions

**Q: Should you catch errors in every function?**
A: No. Catch where you can do something meaningful (recover, add context, translate); let others propagate to boundaries.

**Q: Why restart a Node.js process after `uncaughtException`?**
A: Its state may be inconsistent; continuing risks corrupted data and cascading failures.

**Q: What is `Error.cause` for?**
A: Wrapping a low-level error in a higher-level one while preserving the original for debugging.

**Q: What's the difference between logs, metrics, and traces?**
A: Logs record discrete events, metrics aggregate numeric measurements over time, and traces follow a single request across components.

## 7. Common Mistakes and Best Practices

- **Mistake:** empty `catch` blocks or catching only to log and rethrow at every layer (duplicate logs).
- **Mistake:** leaking stack traces or SQL errors to clients.
- **Mistake:** throwing strings or plain objects (no stack traces).
- **Mistake:** unstructured string logs without request context.
- **Best practice:** classify errors; use codes and `cause`; handle at boundaries.
- **Best practice:** structured logs + metrics + traces + error monitoring with source maps.

## 8. Key Takeaways

- Distinguish operational errors (handle) from programmer errors (fail fast, fix).
- Use a small custom error hierarchy with stable codes and `cause`.
- Catch and translate errors at boundaries; global handlers are a last resort.
- Correlate everything with request/trace IDs via structured logging.
- Observability combines logs, metrics, traces, and error monitoring.

## References

- [Node.js: Errors](https://nodejs.org/api/errors.html)
- [MDN: Error cause](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause)
- [React: Catching rendering errors with an error boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [Node.js: AsyncLocalStorage](https://nodejs.org/api/async_context.html#class-asynclocalstorage)
- [OpenTelemetry: JavaScript documentation](https://opentelemetry.io/docs/languages/js/)
- [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
