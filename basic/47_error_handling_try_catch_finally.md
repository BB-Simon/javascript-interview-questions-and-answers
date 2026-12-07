# Question 47: Error Handling with `try`, `catch`, and `finally`

## 1. Interview Question

How does error handling work in JavaScript? Explain `try`, `catch`, `finally`, and `throw`, the built-in error types, and how to create custom errors.

## 2. Short Interview Answer

Code that might fail goes in a `try` block. If an error is thrown, execution jumps to the `catch` block, which receives the error object. The `finally` block runs **always**, whether an error happened or not, and even after `return`, which makes it ideal for cleanup. You raise errors with `throw`, preferably throwing `Error` objects (`throw new Error("message")`) because they include a `message`, a `name`, and a `stack` trace. Built-in types include `Error`, `TypeError`, `ReferenceError`, `SyntaxError`, and `RangeError`. You can create custom errors by extending `Error`. Important: a plain `try...catch` does **not** catch errors thrown later inside asynchronous callbacks such as `setTimeout`; for promises you use `await` inside `try` or `.catch()`.

## 3. Detailed Explanation

### Execution flow

```mermaid
flowchart TD
    A["try block runs"] --> B{"Error thrown?"}
    B -->|No| C["Skip catch"]
    B -->|Yes| D["Stop try block immediately<br/>Run catch (error)"]
    C --> E["finally runs (always)"]
    D --> E
    E --> F["Code after try...catch...finally"]

    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    classDef err fill:#fecaca,stroke:#b91c1c,color:#000
    classDef fin fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class C ok
    class D err
    class E fin
```

### Syntax variations

```javascript
try { /* ... */ } catch (error) { /* ... */ }
try { /* ... */ } finally { /* cleanup */ }
try { /* ... */ } catch (error) { /* ... */ } finally { /* ... */ }
try { /* ... */ } catch { /* ES2019: error variable is optional */ }
```

### Built-in error types

| Type | When it happens | Example |
|---|---|---|
| `Error` | Generic base type | `throw new Error("Failed")` |
| `TypeError` | Wrong type of value | `null.length`, calling a non-function |
| `ReferenceError` | Undeclared variable or TDZ access | `console.log(notDeclared)` |
| `SyntaxError` | Invalid code or invalid JSON | `JSON.parse("{bad}")` |
| `RangeError` | Value out of allowed range | `new Array(-1)`, stack overflow |
| `URIError` | Invalid URI functions usage | `decodeURIComponent("%")` |
| `AggregateError` | Several errors together | `Promise.any` when all reject |

### Error object properties

- `name`: the error type (for example, `"TypeError"`).
- `message`: a human-readable description.
- `stack`: a stack trace (non-standard but supported everywhere).
- `cause` (ES2022): the original error, when wrapping one error in another.

### What `try...catch` cannot catch

- **Syntax errors in the same script** (the script fails to parse before running).
- **Errors in callbacks that run later**, such as inside `setTimeout`, because the `try` block has already finished by the time the callback runs.

## 4. Code Examples

### Example 1: Basic flow

```javascript
function parseAge(input) {
  try {
    const age = Number(input);
    if (!Number.isInteger(age) || age < 0) {
      throw new RangeError(`Invalid age: ${input}`);
    }
    return age;
  } catch (error) {
    console.log(`${error.name}: ${error.message}`);
    return null;
  } finally {
    console.log("Validation finished");
  }
}

console.log(parseAge("42"));
console.log(parseAge("-5"));
```

**Expected output**

```text
Validation finished
42
RangeError: Invalid age: -5
Validation finished
null
```

**Explanation:** for `"42"`, the `try` block returns `42`, but `finally` still runs **before** the function actually returns. For `"-5"`, we throw a `RangeError`, `catch` handles it and returns `null`, and `finally` runs again.

### Example 2: `finally` for cleanup

```javascript
let isLoading = false;

function loadReport(shouldFail) {
  isLoading = true;
  try {
    if (shouldFail) throw new Error("Report service unavailable");
    return "Report data";
  } finally {
    isLoading = false; // always reset, success or failure
  }
}

console.log(loadReport(false), isLoading); // "Report data" false

try {
  loadReport(true);
} catch (error) {
  console.log(error.message, isLoading); // "Report service unavailable" false
}
```

**Explanation:** without `finally`, a failure would leave `isLoading` stuck at `true` (a frozen spinner in a UI). `try...finally` without `catch` lets the error propagate to the caller while still running cleanup.

### Example 3: Custom error classes

```javascript
class ValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}

function createUser({ email }) {
  if (!email?.includes("@")) {
    throw new ValidationError("email", "Email must contain @");
  }
  return { email };
}

try {
  createUser({ email: "invalid" });
} catch (error) {
  if (error instanceof ValidationError) {
    console.log(`Field "${error.field}": ${error.message}`);
  } else {
    throw error; // unknown error: let it propagate
  }
}
// Field "email": Email must contain @
```

**Explanation**

- Extending `Error` keeps the `message` and `stack`. Setting `name` makes logs readable.
- `instanceof` lets you handle **expected** errors differently from unexpected ones.
- **Rethrowing** unknown errors is important: catching and ignoring everything hides real bugs.

### Example 4: Wrapping errors with `cause`

```javascript
function loadConfig(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error("Failed to load configuration", { cause: error });
  }
}

try {
  loadConfig("{invalid json}");
} catch (error) {
  console.log(error.message);          // "Failed to load configuration"
  console.log(error.cause instanceof SyntaxError); // true
}
```

**Explanation:** the new error describes the problem at a higher level ("configuration failed"), while `cause` keeps the original low-level error for debugging.

### Example 5: `try...catch` and asynchronous code

```javascript
try {
  setTimeout(() => {
    throw new Error("Thrown later");
  }, 0);
} catch (error) {
  console.log("This never runs");
}
// The error is uncaught: the try block finished before the callback ran.

// Correct: handle the error inside the callback
setTimeout(() => {
  try {
    throw new Error("Handled inside the callback");
  } catch (error) {
    console.log(error.message); // "Handled inside the callback"
  }
}, 0);

// With promises: use await inside try (or .catch)
async function fetchData() {
  try {
    await Promise.reject(new Error("Network failure"));
  } catch (error) {
    console.log("Caught:", error.message); // "Caught: Network failure"
  }
}
fetchData();
```

**Explanation:** `try...catch` only catches errors thrown **while the `try` block is running**. The timer callback runs later, in a new call stack. With promises, `await` pauses the async function, so a rejection is thrown at the `await` line, inside the `try` block. Note: the first `setTimeout` in this example deliberately produces an uncaught error, which would crash a Node.js process.

## 5. Real-World Use Cases

- **API handlers:** catch errors and send proper HTTP responses (400 for validation errors, 500 for unexpected errors).
- **Parsing user data:** `JSON.parse` of stored settings or uploaded files.
- **Resource cleanup:** closing files, releasing database connections, resetting loading states in `finally`.
- **Error monitoring:** reporting caught errors to services like Sentry with context.
- **Domain errors:** `NotFoundError`, `AuthenticationError`, `ValidationError` classes for clear handling.

## 6. Common Interview Follow-Up Questions

**Q: Does `finally` run if `try` contains a `return`?**
A: Yes. `finally` runs before the function actually returns. If `finally` itself returns a value, it overrides the earlier return (avoid this).

**Q: Why throw `Error` objects instead of strings?**
A: `Error` objects include a stack trace and a `name`, and they work with `instanceof` checks. A thrown string has none of these.

**Q: Can `try...catch` catch errors in a `setTimeout` callback?**
A: No. Handle errors inside the callback, or use promises with `await` in `try`.

**Q: What is error rethrowing?**
A: Catching an error, handling the cases you expect, and throwing the rest again so they are not silently ignored.

## 7. Common Mistakes and Best Practices

- **Mistake:** empty `catch` blocks that swallow errors.
- **Mistake:** throwing strings or plain objects.
- **Mistake:** wrapping huge blocks of code in one `try`, which makes it unclear what failed.
- **Mistake:** returning from `finally`, which overrides results and errors.
- **Best practice:** catch only what you can handle; rethrow the rest.
- **Best practice:** use custom error classes and `cause` for context.
- **Best practice:** log errors with useful context, but never log secrets.

## 8. Key Takeaways

- `try` runs risky code, `catch` handles errors, `finally` always runs.
- Throw `Error` objects (or subclasses) for stack traces and type checks.
- Custom error classes make error handling explicit.
- Use `cause` to wrap errors while keeping the original.
- `try...catch` does not catch errors from later callbacks; use `await` inside `try` for promises.

## References

- [MDN: try...catch](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/try...catch)
- [MDN: Error](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error)
- [MDN: Error: cause](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause)
- [JavaScript.info: Error handling, "try...catch"](https://javascript.info/try-catch)
- [JavaScript.info: Custom errors, extending Error](https://javascript.info/custom-errors)
