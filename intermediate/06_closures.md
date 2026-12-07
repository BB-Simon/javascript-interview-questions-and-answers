# Question 06: Closures

## 1. Interview Question

What is a closure in JavaScript? How does it work internally, and can you give an example where a closure keeps state after the outer function has returned?

## 2. Short Interview Answer

A closure is a **function together with a reference to the lexical environment in which it was created**. In JavaScript, every function is a closure: when a function is created, it stores a hidden link to its surrounding scope. When that function runs later, even after the outer function has returned, it can still read and update the outer variables through that link. The variables are not copied; the function keeps the **live bindings**. This is what lets a function like `createCounter()` return an `increment` function that remembers and updates a private `count`. Closures enable data privacy, function factories, memoization, event handlers that remember context, and many functional patterns. The trade-off is memory: captured variables stay alive as long as the closure is reachable.

## 3. Detailed Explanation

### How it works step by step

1. When a function is **created**, the engine stores a reference to the current lexical environment in an internal slot (called `[[Environment]]` in the specification).
2. When the outer function **returns**, its execution context is popped from the call stack.
3. Normally its environment would become garbage. But if an inner function that references it is still reachable (returned, stored, or registered as a callback), the environment **stays alive in the heap**.
4. When the inner function is **called**, its new environment's outer reference points to that saved environment, so lookups for outer variables succeed.

### Visual: a counter closure

```mermaid
flowchart LR
    subgraph Stack["Call Stack (after createCounter returned)"]
        GEC["Global execution context"]
    end

    subgraph Heap["Heap"]
        CE[("createCounter environment<br/>count = 2")]
        INC["increment function object<br/>[[Environment]] ──▶"]
        GE[("Global environment<br/>counter = increment")]
    end

    GEC --> GE
    GE -- "counter references" --> INC
    INC -- "[[Environment]] (closure link)" --> CE
    CE -- "outer reference" --> GE

    Call["counter() call creates a new env:<br/>outer reference = createCounter env<br/>→ count++ updates the SAME binding"]
    Call -.-> INC

    classDef stack fill:#e5e7eb,stroke:#374151,color:#000
    classDef closure fill:#fde68a,stroke:#b45309,color:#000
    classDef fn fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef note fill:#f3f4f6,stroke:#6b7280,color:#000
    class GEC stack
    class CE closure
    class INC,GE fn
    class Call note
```

**Reading the diagram:** `createCounter`'s execution context is gone from the stack, but its **environment** (yellow) lives on in the heap because the `increment` function (blue) holds a link to it. Every call to `counter()` reads and updates that same `count`.

### Key properties of closures

| Property | Meaning |
|---|---|
| Live binding, not a snapshot | The closure sees the **current** value of the variable, including later changes. |
| Per-call environments | Each call to the outer function creates a **new** environment, so each returned closure has its own private state. |
| Shared environments | Functions created in the **same** call share the same environment. |
| Lexical | Determined by where the function was written, not where it is called. |

## 4. Code Examples

### Example 1: Counter with private state

```javascript
function createCounter() {
  let count = 0; // private: not accessible from outside

  return function increment() {
    count += 1;
    return count;
  };
}

const counterA = createCounter();
const counterB = createCounter();

console.log(counterA()); // 1
console.log(counterA()); // 2
console.log(counterB()); // 1 (independent state)
console.log(typeof count); // "undefined" (no outside access)
```

**Explanation**

- Each call to `createCounter` creates a **new** environment with its own `count`.
- `counterA` and `counterB` are separate closures over separate environments.
- No outside code can reset or corrupt `count`; it can only be changed through the returned function.

### Example 2: Closures capture variables, not values

```javascript
function createGreeter() {
  let greeting = "Hello";

  const greet = (name) => `${greeting}, ${name}!`;
  const setGreeting = (newGreeting) => {
    greeting = newGreeting;
  };

  return { greet, setGreeting };
}

const greeter = createGreeter();
console.log(greeter.greet("Ada")); // "Hello, Ada!"

greeter.setGreeting("Welcome");
console.log(greeter.greet("Ada")); // "Welcome, Ada!"
```

**Explanation:** `greet` and `setGreeting` were created in the same call, so they share one environment. When `setGreeting` changes `greeting`, `greet` sees the new value immediately. A closure holds a **reference to the variable**, not a frozen copy of its value.

### Example 3: The classic loop puzzle explained with closures

```javascript
const handlersVar = [];
for (var i = 0; i < 3; i++) {
  handlersVar.push(() => i);
}

const handlersLet = [];
for (let j = 0; j < 3; j++) {
  handlersLet.push(() => j);
}

console.log(handlersVar.map((fn) => fn())); // [3, 3, 3]
console.log(handlersLet.map((fn) => fn())); // [0, 1, 2]
```

**Explanation:** with `var`, all three arrow functions close over the **same** `i` binding, which ends at `3`. With `let`, each iteration has a fresh binding, so each closure captures a different `j`.

### Example 4: Stale closures (a common React bug)

```javascript
function createLogger() {
  let user = "guest";

  const logLater = () => {
    const captured = user; // value read NOW and stored
    return () => console.log("captured:", captured, "| live:", user);
  };

  return {
    setUser: (name) => { user = name; },
    logLater,
  };
}

const logger = createLogger();
const log = logger.logLater(); // captured = "guest"
logger.setUser("Ada");
log(); // "captured: guest | live: Ada"
```

**Explanation:** `captured` is a new `const` created when `logLater` ran, so it holds the value at that moment. `user` is the live outer binding. In React, a callback created during an earlier render sees that render's props and state (similar to `captured`), which is why "stale closure" bugs happen in `useEffect` and `setInterval` callbacks. Fixes include dependency arrays, functional state updates, or refs.

### Example 5: Closures and memory

```javascript
function attachHandler(button) {
  const hugeData = new Array(1_000_000).fill("data"); // large array

  button.addEventListener("click", () => {
    console.log("clicked", hugeData.length); // closure keeps hugeData alive
  });
}

// Better: capture only what you need
function attachHandlerLean(button) {
  const hugeData = new Array(1_000_000).fill("data");
  const size = hugeData.length;

  button.addEventListener("click", () => {
    console.log("clicked", size); // hugeData can be garbage collected
  });
}
```

**Explanation:** as long as the listener exists, everything it references stays in memory. Capturing only the small value you need (and removing listeners when they are no longer needed) prevents unnecessary memory retention. (Modern engines often avoid retaining variables that no closure references, but you should not rely on that for large objects you do reference.)

## 5. Real-World Use Cases

- **Data privacy / module pattern:** private state with public methods (`createStore`, `createCounter`).
- **Function factories:** `createApiClient(baseUrl)`, `createValidator(rules)`, `createLogger(prefix)`.
- **Event handlers:** listeners that remember the item ID or element they were created for.
- **Memoization and caching:** a cache object kept private inside a closure.
- **Debounce/throttle:** the timer ID is stored in a closure between calls.
- **React hooks:** every render's event handlers and effects are closures over that render's props and state.
- **Express middleware factories:** `requireRole("admin")` returns middleware that remembers the role.

## 6. Common Interview Follow-Up Questions

**Q: Does a closure copy the outer variables?**
A: No. It keeps a reference to the environment, so it sees current values and can modify them.

**Q: When is a closure created?**
A: Every time a function is created. Every JavaScript function closes over its defining scope.

**Q: Can closures cause memory leaks?**
A: They can keep large objects alive longer than intended, for example via forgotten event listeners or timers. The fix is to remove listeners, clear timers, and avoid capturing large unnecessary data.

**Q: How would you implement a function that can only be called once?**
A: Use a closure with a flag:

```javascript
function once(fn) {
  let called = false;
  let result;
  return (...args) => {
    if (!called) {
      called = true;
      result = fn(...args);
    }
    return result;
  };
}

const init = once(() => {
  console.log("initializing");
  return 42;
});
console.log(init()); // "initializing", then 42
console.log(init()); // 42 (no second initialization)
```

## 7. Common Mistakes and Best Practices

- **Mistake:** using `var` in loops with callbacks.
- **Mistake:** stale closures in React effects and intervals.
- **Mistake:** capturing large objects in long-lived callbacks.
- **Mistake:** thinking closures only exist when a function is returned; any function referencing outer variables is a closure.
- **Best practice:** use closures for encapsulation, but keep captured state small and clean up long-lived references.

## 8. Key Takeaways

- A closure is a function plus its saved lexical environment.
- Closures keep outer variables alive after the outer function returns.
- They capture live bindings, not snapshots of values.
- Each outer call creates a new environment, so each closure gets its own state.
- Closures power privacy, factories, memoization, and event handlers, but can retain memory.

## References

- [MDN: Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures)
- [JavaScript.info: Variable scope, closure](https://javascript.info/closure)
- [ECMAScript: Function objects — [[Environment]] internal slot](https://tc39.es/ecma262/#sec-ecmascript-function-objects)
