# Question 16: First-Class Functions and Higher-Order Functions

## 1. Interview Question

What does it mean that functions are "first-class citizens" in JavaScript? How does this enable higher-order functions, and how would you write your own higher-order utilities such as decorators?

## 2. Short Interview Answer

Functions are **first-class** in JavaScript because they are treated like any other value: they can be **assigned** to variables, **stored** in arrays and objects, **passed** as arguments, **returned** from other functions, and even given **properties** (they are objects). A **higher-order function (HOF)** is a function that uses this ability: it **takes a function as an argument**, **returns a function**, or both. Built-in HOFs include `map`, `filter`, `reduce`, `sort`, `setTimeout`, and `addEventListener`. Custom HOFs let you write **decorators** that wrap behavior around existing functions, such as logging, timing, retrying, caching, or permission checks, without modifying the original function. This is the basis of functional programming and of patterns like middleware.

## 3. Detailed Explanation

### First-class capabilities

| Capability | Example |
|---|---|
| Assign to a variable | `const greet = function () {};` |
| Store in data structures | `const handlers = { save, load };` |
| Pass as an argument | `items.map(format)` |
| Return from a function | `const double = multiplier(2);` |
| Have properties | `greet.displayName = "Greeter";` (functions are objects) |
| Create at runtime | Closures, `new Function(...)` (avoid for security) |

### Kinds of higher-order functions

```mermaid
flowchart LR
    subgraph Accepts["HOF that ACCEPTS a function"]
        A1["array.map(fn)"]
        A2["setTimeout(fn, ms)"]
        A3["retry(fn, attempts)"]
    end
    subgraph Returns["HOF that RETURNS a function"]
        R1["multiplier(2) → n => n * 2"]
        R2["createLogger('api') → log fn"]
    end
    subgraph Both["HOF that does BOTH (decorator)"]
        B1["withLogging(fn) → wrapped fn"]
        B2["memoize(fn) → cached fn"]
        B3["debounce(fn, ms) → debounced fn"]
    end

    classDef acc fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef ret fill:#bbf7d0,stroke:#15803d,color:#000
    classDef both fill:#fde68a,stroke:#b45309,color:#000
    class A1,A2,A3 acc
    class R1,R2 ret
    class B1,B2,B3 both
```

### Decorators (wrapper functions)

A **decorator** takes a function and returns a new function that adds behavior **before**, **after**, or **around** the original call. To be transparent, a decorator should:

1. Accept any arguments (`...args`) and forward them.
2. Forward `this` (use a regular function and `fn.apply(this, args)`).
3. Return the original result (or a promise of it).

(Not to be confused with the TC39 `@decorator` syntax proposal for classes, which builds on the same idea.)

## 4. Code Examples

### Example 1: Functions as data

```javascript
const operations = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
};

function calculate(operationName, a, b) {
  const operation = operations[operationName];
  if (typeof operation !== "function") {
    throw new Error(`Unknown operation: ${operationName}`);
  }
  return operation(a, b);
}

console.log(calculate("multiply", 4, 5)); // 20

const pipeline = [(x) => x + 1, (x) => x * 2, (x) => `Result: ${x}`];
console.log(pipeline.reduce((value, step) => step(value), 3)); // "Result: 8"
```

**Explanation:** functions stored in an object replace a `switch` statement (a "strategy map"). Functions stored in an array form a processing pipeline: `3 + 1 = 4`, `4 * 2 = 8`.

### Example 2: A logging/timing decorator

```javascript
function withTiming(fn, label = fn.name || "anonymous") {
  return function timed(...args) {
    const start = performance.now();
    try {
      return fn.apply(this, args);
    } finally {
      const ms = (performance.now() - start).toFixed(2);
      console.log(`[timing] ${label} took ${ms} ms`);
    }
  };
}

function sumTo(n) {
  let total = 0;
  for (let i = 1; i <= n; i++) total += i;
  return total;
}

const timedSum = withTiming(sumTo);
console.log(timedSum(1_000_000)); // logs timing, then 500000500000
```

**Explanation:** `withTiming` returns a wrapper that records the start time, calls the original with the same `this` and arguments, and logs the duration in `finally` so it runs even if the function throws. The original `sumTo` is unchanged.

### Example 3: A retry decorator for async functions

```javascript
function withRetry(fn, { attempts = 3, delayMs = 100 } = {}) {
  return async function retried(...args) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await fn.apply(this, args);
      } catch (error) {
        lastError = error;
        console.log(`Attempt ${attempt} failed: ${error.message}`);
        if (attempt < attempts) {
          await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
        }
      }
    }
    throw lastError;
  };
}

let calls = 0;
async function flakyRequest() {
  calls += 1;
  if (calls < 3) throw new Error("Temporary network error");
  return "data";
}

withRetry(flakyRequest, { delayMs: 10 })().then((result) => console.log(result));
```

**Expected output**

```text
Attempt 1 failed: Temporary network error
Attempt 2 failed: Temporary network error
data
```

**Explanation:** the decorator adds retry behavior to any async function. `return await` inside `try` is important: without `await`, a rejected promise would be returned without being caught. The delay grows with each attempt (a simple linear backoff). Production retry logic is covered in the advanced level.

### Example 4: Returning functions: a permission guard

```javascript
const requirePermission = (permission) => (handler) => (user, ...args) => {
  if (!user.permissions.includes(permission)) {
    throw new Error(`Missing permission: ${permission}`);
  }
  return handler(user, ...args);
};

const deleteProject = (user, projectId) => `Project ${projectId} deleted by ${user.name}`;
const secureDelete = requirePermission("project:delete")(deleteProject);

console.log(secureDelete({ name: "Ada", permissions: ["project:delete"] }, 42));
// "Project 42 deleted by Ada"

try {
  secureDelete({ name: "Bob", permissions: [] }, 42);
} catch (error) {
  console.log(error.message); // "Missing permission: project:delete"
}
```

**Explanation:** `requirePermission` returns a decorator, which returns the guarded handler. This layered approach is the same idea behind Express middleware and higher-order components.

### Example 5: Composing decorators

```javascript
const compose = (...decorators) => (fn) =>
  decorators.reduceRight((wrapped, decorate) => decorate(wrapped), fn);

const withLogging = (fn) => (...args) => {
  console.log(`calling ${fn.name || "fn"} with`, args);
  return fn(...args);
};

const withValidation = (fn) => (...args) => {
  if (args.some((arg) => typeof arg !== "number")) throw new TypeError("Numbers only");
  return fn(...args);
};

const add = (a, b) => a + b;
const safeAdd = compose(withLogging, withValidation)(add);

console.log(safeAdd(2, 3)); // "calling fn with [2, 3]" then 5
```

**Explanation:** `compose` applies decorators from right to left, so `withValidation` wraps `add` first and `withLogging` wraps the result. The log prints `fn` because the inner wrapper is an anonymous arrow; preserving names is a nice-to-have in production decorators.

## 5. Real-World Use Cases

- **Express/Koa middleware:** functions that take `(req, res, next)` and are composed in order.
- **React:** higher-order components (`withRouter(Component)`) and hooks accepting callbacks.
- **Observability:** wrapping service methods with timing, logging, and tracing.
- **Resilience:** retry, timeout, and circuit-breaker wrappers around network calls.
- **Caching:** `memoize`, and rate control with `debounce` and `throttle`.
- **Event systems:** storing listener functions in arrays or maps.

## 6. Common Interview Follow-Up Questions

**Q: What makes a function "first-class"?**
A: It can be used like any value: assigned, passed, returned, and stored.

**Q: What is the difference between a callback and a higher-order function?**
A: The callback is the function passed in; the higher-order function is the one receiving (or returning) it.

**Q: Why should a decorator use `fn.apply(this, args)`?**
A: To preserve the original function's `this` when the decorated function is used as a method, and to forward all arguments.

**Q: Are functions objects in JavaScript?**
A: Yes. They are callable objects and can have properties, such as `name` and `length`.

## 7. Common Mistakes and Best Practices

- **Mistake:** decorators that drop `this`, arguments, or return values.
- **Mistake:** forgetting `await` in async decorators, so errors are not caught.
- **Mistake:** deeply nested anonymous HOFs that are hard to debug; name intermediate functions.
- **Best practice:** keep decorators generic (`...args`) and single-purpose.
- **Best practice:** compose small decorators instead of writing large wrappers.

## 8. Key Takeaways

- Functions are values: assign, store, pass, return.
- Higher-order functions accept or return functions.
- Decorators wrap behavior around functions without modifying them.
- Preserve `this`, arguments, and return values in wrappers.
- HOFs power middleware, memoization, retries, and composition.

## References

- [MDN: First-class Function (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/First-class_Function)
- [JavaScript.info: Decorators and forwarding, call/apply](https://javascript.info/call-apply-decorators)
- [Eloquent JavaScript: Higher-Order Functions](https://eloquentjavascript.net/05_higher_order.html)
