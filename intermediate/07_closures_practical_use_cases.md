# Question 07: Practical Use Cases of Closures

## 1. Interview Question

Where are closures used in real applications? Show practical patterns such as private state, function factories, the module pattern, caching, and rate limiting.

## 2. Short Interview Answer

Closures are used whenever a function needs to **remember data between calls** or **carry configuration** without exposing it globally. Common patterns: (1) **private state** (counters, stores, bank accounts) where only returned methods can change the data; (2) **function factories** that create configured functions (`createLogger("api")`, `createMultiplier(2)`); (3) the **module pattern**, an IIFE or factory returning a public API while hiding internals; (4) **memoization/caching**, where a private cache persists between calls; (5) **rate control** like `debounce`, `throttle`, and `once`, where a timer or flag is stored in the closure; (6) **event handlers and callbacks** that remember which item or context they belong to; and (7) **middleware factories** in Node.js such as `requireRole("admin")`.

## 3. Detailed Explanation

### Pattern overview

| Pattern | What the closure stores | Example |
|---|---|---|
| Private state | Mutable data | `createBankAccount()` |
| Factory | Configuration | `createApiClient(baseUrl)` |
| Module pattern | Private helpers + state | `const store = (() => { ... })()` |
| Memoization | Cache | `memoize(fn)` |
| Rate control | Timer IDs, timestamps, flags | `debounce(fn, 300)`, `once(fn)` |
| Callbacks | Context (IDs, elements) | `items.forEach((item) => button.onclick = () => remove(item.id))` |
| Middleware | Options | `rateLimit({ max: 100 })` |

### Why closures instead of global variables or classes?

- **Versus globals:** state cannot be changed accidentally by unrelated code, and multiple independent instances can exist.
- **Versus classes:** closures provide true privacy without special syntax and avoid `this` binding problems. Classes (with `#private` fields) are better when you need many instances with shared methods, inheritance, or `instanceof` checks.

## 4. Code Examples

### Example 1: Private state with validation

```javascript
function createBankAccount(initialBalance = 0) {
  let balance = initialBalance;
  const history = [];

  function record(type, amount) {
    history.push({ type, amount, at: new Date().toISOString() });
  }

  return {
    deposit(amount) {
      if (amount <= 0) throw new RangeError("Deposit must be positive");
      balance += amount;
      record("deposit", amount);
      return balance;
    },
    withdraw(amount) {
      if (amount > balance) throw new Error("Insufficient funds");
      balance -= amount;
      record("withdraw", amount);
      return balance;
    },
    getBalance: () => balance,
    getHistory: () => history.map((entry) => ({ ...entry })), // return copies
  };
}

const account = createBankAccount(100);
account.deposit(50);
account.withdraw(30);

console.log(account.getBalance());        // 120
console.log(account.balance);             // undefined (truly private)
console.log(account.getHistory().length); // 2
```

**Explanation:** `balance`, `history`, and `record` are only reachable through the returned methods. All changes go through validation, so the balance can never become invalid. `getHistory` returns copies so callers cannot mutate the internal array.

### Example 2: Function factory for configured API clients

```javascript
function createApiClient(baseUrl, { token, timeoutMs = 5000 } = {}) {
  async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token && { Authorization: `Bearer ${token}` }),
          ...options.headers,
        },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
      return response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    get: (path) => request(path),
    post: (path, body) => request(path, { method: "POST", body: JSON.stringify(body) }),
  };
}

const github = createApiClient("https://api.github.com", { timeoutMs: 3000 });
// github.get("/repos/nodejs/node").then((repo) => console.log(repo.full_name));
```

**Explanation:** `baseUrl`, `token`, and `timeoutMs` are captured once. Every method uses them without callers having to pass them repeatedly. `...(token && { ... })` adds the header only when a token exists (spreading `undefined` or `false` adds nothing). The `AbortController` cancels the request on timeout, and `finally` always clears the timer.

### Example 3: The module pattern (IIFE)

```javascript
const featureFlags = (() => {
  const flags = new Map();
  const listeners = new Set();

  const notify = (name, value) => {
    for (const listener of listeners) listener(name, value);
  };

  return {
    set(name, value) {
      flags.set(name, Boolean(value));
      notify(name, Boolean(value));
    },
    isEnabled: (name) => flags.get(name) ?? false,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener); // unsubscribe function: also a closure
    },
  };
})();

const unsubscribe = featureFlags.subscribe((name, value) =>
  console.log(`Flag ${name} is now ${value}`)
);
featureFlags.set("newCheckout", true); // "Flag newCheckout is now true"
console.log(featureFlags.isEnabled("newCheckout")); // true
unsubscribe();
featureFlags.set("newCheckout", false); // no log: listener removed
```

**Explanation:** the IIFE runs once and returns a single object (a singleton) whose methods close over `flags`, `listeners`, and `notify`. The unsubscribe function closes over `listener`, so it knows exactly what to remove. Before ES modules, this pattern was the main way to create private module scope in browsers.

### Example 4: Debounce

```javascript
function debounce(fn, delayMs) {
  let timerId; // remembered between calls

  return function debounced(...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn.apply(this, args), delayMs);
  };
}

const search = debounce((query) => console.log("Searching for:", query), 300);

search("j");
search("ja");
search("jav"); // only this call runs, 300 ms after the last keystroke
```

**Explanation:** `timerId` lives in the closure, so each call can cancel the previous pending call. Without a closure, the timer ID would need to be global, and two debounced functions would interfere with each other. Using a regular `function` for `debounced` and `fn.apply(this, args)` preserves `this` when the debounced function is used as a method.

### Example 5: Callbacks remembering context

```javascript
function renderTodoList(container, todos, onRemove) {
  for (const todo of todos) {
    const item = document.createElement("li");
    item.textContent = todo.title;

    const removeButton = document.createElement("button");
    removeButton.textContent = "Remove";
    removeButton.addEventListener("click", () => onRemove(todo.id)); // closure over todo

    item.append(removeButton);
    container.append(item);
  }
}
```

**Explanation:** each click handler closes over the `todo` of its iteration (thanks to `const` in `for...of`). When clicked, it knows which ID to remove without storing IDs in DOM attributes. (For very large lists, event delegation with a single listener is more memory-efficient.)

### Example 6: Express middleware factory

```javascript
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const role = req.user?.role;
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
}

// app.delete("/users/:id", requireRole("admin"), deleteUserHandler);
// app.get("/reports", requireRole("admin", "analyst"), reportsHandler);
```

**Explanation:** `requireRole` captures `allowedRoles` and returns middleware with the standard `(req, res, next)` signature. The same factory creates many configured middleware functions.

## 5. Real-World Use Cases

- **State libraries:** Redux's `createStore` and Zustand's `create` keep state in closures.
- **React hooks:** custom hooks return functions that close over state and refs.
- **Node.js servers:** middleware factories, configured database clients, per-request loggers.
- **UI utilities:** debounced search inputs, throttled scroll handlers, one-time initializers.
- **Testing:** spies and mocks track call counts in closures.

## 6. Common Interview Follow-Up Questions

**Q: How would you implement private variables without classes?**
A: Use a factory function or IIFE that keeps variables in its scope and returns methods that access them.

**Q: Closures vs classes with private `#fields`: which should you use?**
A: Closures are simple and give real privacy. Classes share methods via the prototype (less memory per instance), support inheritance and `instanceof`, and are better for many instances.

**Q: How does `debounce` use a closure?**
A: The timer ID persists between calls in the closure, so each new call can cancel the previous timer.

**Q: What is a downside of closure-based objects?**
A: Each instance creates its own copies of the method functions, which uses more memory than prototype methods when you create thousands of instances.

## 7. Common Mistakes and Best Practices

- **Mistake:** returning internal mutable objects directly, breaking encapsulation. Return copies.
- **Mistake:** forgetting to clean up listeners/timers created in closures.
- **Mistake:** creating new closures on every render or call unnecessarily in performance-critical code.
- **Best practice:** expose a minimal API and keep state private.
- **Best practice:** return unsubscribe/cleanup functions from subscription APIs.

## 8. Key Takeaways

- Closures let functions remember data and configuration between calls.
- Key patterns: private state, factories, module pattern, memoization, debounce/throttle/once, callbacks, middleware.
- Closures provide true privacy without classes.
- Return copies of internal data to preserve encapsulation.
- Clean up long-lived closures to avoid memory retention.

## References

- [MDN: Closures — practical closures and emulating private methods](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures#practical_closures)
- [JavaScript.info: Decorators and forwarding, call/apply](https://javascript.info/call-apply-decorators)
- [Express: Writing middleware](https://expressjs.com/en/guide/writing-middleware.html)
