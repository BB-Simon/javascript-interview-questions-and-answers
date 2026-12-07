# Question 23: Optional Chaining (`?.`)

## 1. Interview Question

What is optional chaining (`?.`) in JavaScript? What problems does it solve, and what are its limitations?

## 2. Short Interview Answer

Optional chaining (ES2020) lets you safely access nested properties, call methods, or read array elements when a value in the chain might be `null` or `undefined`. If the value before `?.` is nullish, the whole expression **short-circuits** and returns `undefined` instead of throwing a `TypeError`. It has three forms: `obj?.prop`, `obj?.[expression]`, and `func?.(args)`. It replaces long guards like `user && user.address && user.address.city`. Limitations: it only checks for `null`/`undefined` (not other falsy values), you cannot assign to an optional chain (`obj?.a = 1` is a syntax error), and overusing it can hide bugs where data should never be missing.

## 3. Detailed Explanation

### The problem it solves

Accessing a property of `undefined` or `null` throws:

```text
TypeError: Cannot read properties of undefined (reading 'city')
```

Before ES2020, developers wrote defensive chains:

```javascript
const city = user && user.address && user.address.city;
```

With optional chaining:

```javascript
const city = user?.address?.city;
```

### The three forms

| Syntax | Use |
|---|---|
| `obj?.prop` | Property access |
| `obj?.[expr]` | Dynamic property or array index |
| `func?.(args)` | Call a function only if it exists |

### Short-circuiting

When the value to the left of `?.` is `null` or `undefined`, evaluation of the **rest of the chain stops**, and the result is `undefined`. Even later function calls in the same chain do not run.

```mermaid
flowchart LR
    A["user"] --> B{"user is null/undefined?"}
    B -->|Yes| U["Result: undefined<br/>(rest of chain skipped)"]
    B -->|No| C["user.address"]
    C --> D{"address is null/undefined?"}
    D -->|Yes| U
    D -->|No| E["address.city"]
    E --> R["Result: city value"]

    classDef stop fill:#fecaca,stroke:#b91c1c,color:#000
    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    class U stop
    class R ok
```

### What `?.` does NOT do

- It does not protect against **undeclared** variables: `notDeclared?.x` still throws a `ReferenceError`.
- It does not check other falsy values: `""?.length` is `0`, not `undefined`.
- It only protects the position where it is placed: in `user?.address.city`, if `user` exists but `address` is `undefined`, reading `.city` still throws.
- It cannot be used on the left side of an assignment.

## 4. Code Examples

### Example 1: Nested API data

```javascript
const responseA = { user: { address: { city: "Lisbon" } } };
const responseB = { user: null };

console.log(responseA.user?.address?.city); // "Lisbon"
console.log(responseB.user?.address?.city); // undefined

try {
  console.log(responseB.user.address.city);
} catch (error) {
  console.log(error.message);
  // "Cannot read properties of null (reading 'address')"
}
```

**Explanation:** in `responseB`, `user` is `null`. With `?.`, the chain stops and returns `undefined`. Without it, reading `.address` from `null` throws a `TypeError`. (The message shown is V8's wording.)

### Example 2: Optional method calls and dynamic keys

```javascript
const logger = {
  info: (message) => console.log(`INFO: ${message}`),
};

logger.info?.("Server started"); // "INFO: Server started"
logger.debug?.("Not printed");   // nothing happens: debug is undefined

const translations = { en: { greeting: "Hello" } };
const language = "fr";
console.log(translations[language]?.greeting ?? "Hello (default)");
// "Hello (default)"

const items = null;
console.log(items?.[0]); // undefined
```

**Explanation**

- `logger.debug?.(...)` calls the method only if it exists. This is useful for optional callbacks.
- `translations[language]?.greeting` handles a missing language. `??` provides a default.
- `items?.[0]` safely reads the first element of an array that might be `null`.

**Note:** `func?.()` only checks for `null`/`undefined`. If the property exists but is not a function (for example, a string), calling it still throws a `TypeError`.

### Example 3: Short-circuit skips side effects

```javascript
let callCount = 0;
const getId = () => {
  callCount += 1;
  return "id";
};

const data = null;
const value = data?.[getId()];

console.log(value);     // undefined
console.log(callCount); // 0 (getId was never called)
```

**Explanation:** because `data` is nullish, nothing to the right of `?.` is evaluated, including the `getId()` call inside the brackets.

### Example 4: Overuse hides bugs

```javascript
// Questionable: an order should ALWAYS have items
function getOrderTotal(order) {
  return order?.items?.reduce((sum, item) => sum + item.price, 0) ?? 0;
}

console.log(getOrderTotal({}));   // 0. The bug (missing items) is hidden

// Better: validate required data and fail loudly
function getOrderTotalStrict(order) {
  if (!Array.isArray(order?.items)) {
    throw new TypeError("Order must have an items array");
  }
  return order.items.reduce((sum, item) => sum + item.price, 0);
}

try {
  getOrderTotalStrict({});
} catch (error) {
  console.log(error.message); // "Order must have an items array"
}
```

**Explanation:** returning `0` for a corrupt order could charge a customer the wrong amount. Use `?.` for data that is **genuinely optional**. For required data, validate and throw an informative error.

## 5. Real-World Use Cases

- **API responses:** optional fields like `response.data?.pagination?.next`.
- **Optional callbacks:** `options.onSuccess?.(result)` in reusable components and libraries.
- **DOM queries:** `document.querySelector(".banner")?.remove()` when an element may not exist.
- **Feature detection:** `navigator.clipboard?.writeText?.(text)`.
- **Configuration objects:** `config.database?.pool?.max ?? 10`.

## 6. Common Interview Follow-Up Questions

**Q: What does `null?.foo.bar.baz` return?**
A: `undefined`. The entire chain short-circuits at the first `?.`.

**Q: Can you use optional chaining for assignment?**
A: No. `obj?.prop = 1` is a `SyntaxError`.

**Q: Does `user?.name` protect against `user` being undeclared?**
A: No. If `user` is not declared at all, a `ReferenceError` is thrown.

**Q: What is the difference between `a?.b` and `a && a.b`?**
A: `a?.b` returns `undefined` when `a` is nullish. `a && a.b` returns `a` itself when `a` is any falsy value (for example, `0`, `""`, or `null`).

## 7. Common Mistakes and Best Practices

- **Mistake:** using `?.` everywhere, masking bugs in data that should always exist.
- **Mistake:** placing `?.` in the wrong position (`user?.address.city` does not protect `address`).
- **Mistake:** expecting `?.` to return a default; combine it with `??`.
- **Best practice:** use `?.` at boundaries with uncertain data and validate required fields explicitly.

## 8. Key Takeaways

- `?.` safely accesses properties, indexes, and methods on possibly-nullish values.
- If the left side is `null`/`undefined`, the whole chain returns `undefined`.
- It short-circuits: later expressions in the chain are not evaluated.
- It cannot be used for assignment and does not handle undeclared variables.
- Combine with `??` for defaults, and do not use it to hide required-data bugs.

## References

- [MDN: Optional chaining (?.)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining)
- [JavaScript.info: Optional chaining '?.'](https://javascript.info/optional-chaining)
