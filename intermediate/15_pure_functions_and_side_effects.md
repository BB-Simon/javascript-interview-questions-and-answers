# Question 15: Pure vs Impure Functions and Side Effects

## 1. Interview Question

What is a pure function? What are side effects? Why do pure functions matter, and how do you structure real applications that must have side effects?

## 2. Short Interview Answer

A **pure function** (1) always returns the **same output for the same input** and (2) has **no side effects**: it does not modify anything outside itself and does not depend on external mutable state. A **side effect** is any observable interaction with the outside world: mutating arguments or global variables, writing to the DOM, logging, network requests, reading the current time or random numbers, writing to storage or a database. Pure functions are easier to **test** (no mocks needed), **reason about**, **cache** (memoize), and **run in parallel**. Real applications need side effects, so the goal is not to eliminate them but to **isolate** them: keep business logic in pure functions and push side effects to the edges (event handlers, API layers, effect hooks).

## 3. Detailed Explanation

### The two rules

1. **Deterministic:** same arguments → same result, every time.
2. **No side effects:** calling the function changes nothing outside it.

### Common side effects

| Side effect | Example |
|---|---|
| Mutating arguments | `array.push(x)` on a parameter |
| Mutating external state | Updating a global or module variable |
| I/O | `fetch`, file reads/writes, database queries |
| DOM changes | `element.textContent = ...` |
| Logging | `console.log` (technically a side effect) |
| Non-determinism | `Math.random()`, `Date.now()`, `crypto.randomUUID()` |
| Throwing exceptions | Debated; often treated as an effect in strict FP |

### Benefits of purity

| Benefit | Why |
|---|---|
| Testability | Input → output assertions; no setup or mocks |
| Predictability | No hidden dependencies or "spooky action at a distance" |
| Memoization | Results can be cached safely by input |
| Refactoring | Can be moved, reordered, or parallelized safely |
| Debugging | Bugs reproduce consistently |

### "Functional core, imperative shell"

```mermaid
flowchart LR
    subgraph Shell["Imperative shell (side effects)"]
        In["Read input:<br/>HTTP request, DOM event,<br/>Date.now(), DB query"]
        Out["Write output:<br/>HTTP response, DOM update,<br/>DB write, logs"]
    end

    subgraph Core["Functional core (pure functions)"]
        P1["validateOrder(order)"]
        P2["calculateTotals(items, taxRate)"]
        P3["applyDiscount(total, coupon, now)"]
    end

    In -->|"plain data"| P1 --> P2 --> P3 -->|"plain data"| Out

    classDef shell fill:#fecaca,stroke:#b91c1c,color:#000
    classDef core fill:#bbf7d0,stroke:#15803d,color:#000
    class In,Out shell
    class P1,P2,P3 core
```

**Reading the diagram:** side effects (red) happen only at the boundaries. The core (green) receives plain data, including values like the current time passed in as arguments, and returns plain data. This makes the core fully testable. The advanced level explores this architecture further.

## 4. Code Examples

### Example 1: Pure vs impure

```javascript
// Pure
const addTax = (price, rate) => price * (1 + rate);

// Impure: depends on external mutable state
let taxRate = 0.2;
const addTaxImpure = (price) => price * (1 + taxRate);

console.log(addTax(100, 0.2));   // 120 (always)
console.log(addTaxImpure(100));  // 120
taxRate = 0.25;
console.log(addTaxImpure(100));  // 125: same input, different output
```

**Explanation:** `addTaxImpure` reads `taxRate`, which can change, so its output is not determined by its arguments alone. Passing the rate as a parameter makes the function pure.

### Example 2: Mutating arguments

```javascript
// Impure: mutates the caller's array
function addItemImpure(cart, item) {
  cart.push(item);
  return cart;
}

// Pure: returns a new array
const addItem = (cart, item) => [...cart, item];

const original = [{ id: 1 }];
const updated = addItem(original, { id: 2 });

console.log(original.length); // 1 (unchanged)
console.log(updated.length);  // 2

addItemImpure(original, { id: 3 });
console.log(original.length); // 2: the caller's data changed unexpectedly
```

**Explanation:** mutating input is a side effect that can break other code sharing the same array, and it prevents frameworks like React from detecting changes by reference.

### Example 3: Making time-dependent logic pure

```javascript
// Impure: hidden dependency on the current time
function isCouponValidImpure(coupon) {
  return Date.now() < coupon.expiresAt;
}

// Pure: the caller supplies "now"
function isCouponValid(coupon, now) {
  return now < coupon.expiresAt;
}

const coupon = { code: "SPRING", expiresAt: Date.parse("2025-04-01T00:00:00Z") };

console.log(isCouponValid(coupon, Date.parse("2025-03-15T00:00:00Z"))); // true
console.log(isCouponValid(coupon, Date.parse("2025-05-01T00:00:00Z"))); // false
```

**Explanation:** by passing `now` as an argument, the function becomes deterministic and trivially testable for any date, without mocking timers or the system clock.

### Example 4: Separating the pure core from effects

```javascript
// Pure core
function calculateInvoice(items, { taxRate, discount = 0 }) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discounted = subtotal * (1 - discount);
  const tax = discounted * taxRate;
  return {
    subtotal,
    tax: Math.round(tax * 100) / 100,
    total: Math.round((discounted + tax) * 100) / 100,
  };
}

// Imperative shell (side effects at the edges)
async function handleCheckout(request, db, logger) {
  const items = await db.getCartItems(request.userId);           // effect: I/O
  const invoice = calculateInvoice(items, { taxRate: 0.2 });     // pure
  await db.saveInvoice(request.userId, invoice);                 // effect: I/O
  logger.info("Invoice created", { userId: request.userId });    // effect: logging
  return invoice;
}

console.log(calculateInvoice([{ price: 10, qty: 3 }], { taxRate: 0.2, discount: 0.1 }));
// { subtotal: 30, tax: 5.4, total: 32.4 }
```

**Explanation:** `calculateInvoice` contains all the business rules and can be tested with plain inputs. `handleCheckout` coordinates I/O. Dependencies (`db`, `logger`) are passed in, which also makes the shell easier to test with fakes.

### Example 5: Purity enables memoization

```javascript
const memoize = (fn) => {
  const cache = new Map();
  return (n) => {
    if (!cache.has(n)) cache.set(n, fn(n));
    return cache.get(n);
  };
};

const slowSquare = (n) => {
  for (let i = 0; i < 1e6; i++); // simulate expensive work
  return n * n;
};

const fastSquare = memoize(slowSquare);
console.log(fastSquare(12)); // 144 (computed)
console.log(fastSquare(12)); // 144 (cached)
```

**Explanation:** caching is safe only because `slowSquare` is pure. If it depended on external state, a cached result could be wrong.

## 5. Real-World Use Cases

- **Redux reducers:** must be pure: `(state, action) => newState`, which enables time-travel debugging and predictable updates.
- **React rendering:** components should be pure functions of props and state; side effects go in `useEffect` or event handlers.
- **Business logic in Node.js:** pricing, validation, permissions as pure functions, with controllers handling I/O.
- **Data transformations:** `map`/`filter`/`reduce` pipelines with pure callbacks.
- **Testing:** pure functions are ideal targets for unit and property-based tests.

## 6. Common Interview Follow-Up Questions

**Q: Is `console.log` inside a function a side effect?**
A: Technically yes, because it interacts with the outside world. It is usually tolerated for debugging, but strict purity excludes it.

**Q: Can a function that uses a local variable and mutates it be pure?**
A: Yes. Local mutation that is not observable from outside does not break purity.

**Q: Is a function that throws an error pure?**
A: It is deterministic if it always throws for the same input, but many functional programmers treat exceptions as effects and prefer returning result objects (see the advanced Either/Result question).

**Q: How do you test impure code?**
A: Isolate the effects and inject dependencies (database, clock, HTTP client) so tests can provide fakes.

## 7. Common Mistakes and Best Practices

- **Mistake:** mutating function arguments.
- **Mistake:** hidden dependencies on globals, the clock, or random values.
- **Mistake:** side effects in React render functions or reducers.
- **Best practice:** pass all dependencies (including time) as arguments.
- **Best practice:** keep pure business logic separate from I/O code.

## 8. Key Takeaways

- Pure functions: same input → same output, and no side effects.
- Side effects include mutation, I/O, DOM changes, logging, randomness, and time.
- Purity makes code testable, predictable, and cacheable.
- Real apps need effects: isolate them at the edges (functional core, imperative shell).
- Pass time, random values, and dependencies in as arguments.

## References

- [MDN: Pure function (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Pure_function)
- [Redux: Reducers must be pure](https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers#rules-of-reducers)
- [React: Keeping Components Pure](https://react.dev/learn/keeping-components-pure)
