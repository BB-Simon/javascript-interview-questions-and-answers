# Question 21: Logical Operators (`&&`, `||`, `!`) and Short-Circuit Evaluation

## 1. Interview Question

How do the logical operators `&&`, `||`, and `!` work in JavaScript? What is short-circuit evaluation, and why do `&&` and `||` not always return booleans?

## 2. Short Interview Answer

`!` converts its operand to a boolean and inverts it. `&&` and `||` work with **truthiness** and **return one of their operands**, not necessarily `true` or `false`. `a || b` returns `a` if `a` is truthy, otherwise `b`. `a && b` returns `a` if `a` is falsy, otherwise `b`. Both **short-circuit**: they stop evaluating as soon as the result is known, so the right side may never run. This is why `user && user.name` safely guards against `null`, and `name || "Guest"` provides a default. The logical assignment operators `||=`, `&&=`, and `??=` (ES2021) combine these behaviors with assignment.

## 3. Detailed Explanation

### Return values

| Expression | Returns |
|---|---|
| `a \|\| b` | `a` if `a` is truthy; otherwise `b` |
| `a && b` | `a` if `a` is falsy; otherwise `b` |
| `!a` | `true` if `a` is falsy; otherwise `false` |

Examples:

| Expression | Result |
|---|---|
| `"Ada" \|\| "Guest"` | `"Ada"` |
| `"" \|\| "Guest"` | `"Guest"` |
| `0 \|\| 10` | `10` |
| `"Ada" && "Admin"` | `"Admin"` |
| `null && "Admin"` | `null` |
| `0 && "never"` | `0` |
| `!"text"` | `false` |
| `!!"text"` | `true` |

### Short-circuit evaluation

- In `a || b`, if `a` is truthy, the result must be `a`, so `b` is **never evaluated**.
- In `a && b`, if `a` is falsy, the result must be `a`, so `b` is **never evaluated**.

This matters when `b` has side effects, such as a function call.

### Operator precedence

`!` binds tightest, then `&&`, then `||`. So `a || b && c` means `a || (b && c)`. Use parentheses when mixing them to make intent clear.

You **cannot** mix `??` directly with `&&` or `||` without parentheses; JavaScript throws a `SyntaxError` to prevent ambiguity.

### Logical assignment (ES2021)

| Operator | Equivalent to | Assigns when |
|---|---|---|
| `a \|\|= b` | `a \|\| (a = b)` | `a` is falsy |
| `a &&= b` | `a && (a = b)` | `a` is truthy |
| `a ??= b` | `a ?? (a = b)` | `a` is `null` or `undefined` |

## 4. Code Examples

### Example 1: Operators return operands

```javascript
console.log("Ada" || "Guest");  // "Ada"
console.log("" || "Guest");     // "Guest"
console.log(null || 0 || "");   // "" (all falsy: returns the last operand)
console.log("a" && "b" && "c"); // "c" (all truthy: returns the last operand)
console.log("a" && 0 && "c");   // 0 (first falsy operand)
```

**Explanation:** `||` returns the first truthy operand (or the last operand if none is truthy). `&&` returns the first falsy operand (or the last operand if all are truthy).

### Example 2: Short-circuit prevents evaluation

```javascript
function expensiveCheck() {
  console.log("expensiveCheck called");
  return true;
}

const isCached = true;
const result = isCached || expensiveCheck();
console.log(result); // true. "expensiveCheck called" is NOT printed

const isLoggedIn = false;
isLoggedIn && console.log("Welcome back!"); // nothing printed
```

**Explanation:** because `isCached` is truthy, `||` never calls `expensiveCheck()`. Because `isLoggedIn` is falsy, `&&` never evaluates the `console.log`.

**Best practice:** using `&&` as a replacement for `if` (`condition && doSomething()`) works but is often less readable in plain JavaScript. Prefer an `if` statement for side effects. In JSX, `&&` for conditional rendering is idiomatic.

### Example 3: The `||` default-value trap

```javascript
function createTimer(options) {
  const delay = options.delay || 1000;  // bug when delay is 0
  const safeDelay = options.delay ?? 1000;
  return { delay, safeDelay };
}

console.log(createTimer({ delay: 0 }));
// { delay: 1000, safeDelay: 0 }
```

**Explanation:** `0` is falsy, so `||` replaces it with `1000` even though `0` was a deliberate choice. The nullish coalescing operator `??` only falls back for `null` or `undefined`.

### Example 4: Guarding property access

```javascript
const order = { customer: null };

// Old style: guard with &&
const nameOld = order.customer && order.customer.name;
console.log(nameOld); // null

// Modern style: optional chaining
const nameNew = order.customer?.name;
console.log(nameNew); // undefined
```

**Explanation:** `&&` stops at the first falsy value (`null`) and returns it. Optional chaining (`?.`) is the modern replacement, and it returns `undefined` when the chain is broken.

### Example 5: Logical assignment

```javascript
const config = { retries: 0, title: "", cache: null };

config.retries ||= 3; // 0 is falsy → assigned 3
config.title ||= "Untitled";
config.cache ??= new Map(); // null → assigned a new Map

console.log(config.retries); // 3
console.log(config.title);   // "Untitled"
console.log(config.cache instanceof Map); // true
```

**Explanation:** `||=` assigns when the current value is falsy. `??=` assigns only when the current value is `null` or `undefined`. Here `||=` overwrites `retries: 0`, which may be a bug if `0` retries was intentional. Using `??=` would have kept the `0`.

## 5. Real-World Use Cases

- **React conditional rendering:** `{isLoading && <Spinner />}`.
- **Lazy initialization:** `cache[key] ??= computeValue(key);`
- **Permission checks:** `if (user && user.isAdmin && featureEnabled) { ... }`
- **Fallback display text:** `const label = user.nickname || user.fullName || "Anonymous";` (here `||` is right, because empty strings should fall back).
- **Avoiding unnecessary work:** short-circuit expensive checks behind cheap ones.

## 6. Common Interview Follow-Up Questions

**Q: What does `null || undefined` return?**
A: `undefined`, the last operand, because both are falsy.

**Q: What is the difference between `||` and `??`?**
A: `||` falls back on any falsy value; `??` falls back only on `null` or `undefined`.

**Q: Why does `{count && <Badge />}` render `0` in React?**
A: When `count` is `0`, `&&` returns `0`, and React renders numbers. Use `{count > 0 && <Badge />}`.

**Q: Can you write `a || b ?? c`?**
A: No. Mixing `??` with `||` or `&&` without parentheses is a `SyntaxError`. Write `(a || b) ?? c`.

## 7. Common Mistakes and Best Practices

- **Mistake:** using `||` for defaults when `0`, `""`, or `false` are valid.
- **Mistake:** assuming `&&` and `||` always return booleans.
- **Mistake:** relying on complex chains of `&&` and `||` without parentheses.
- **Best practice:** use `??` for defaults of optional values and `?.` for safe property access.
- **Best practice:** use `!!value` or `Boolean(value)` when you need a real boolean (for example, in an API response).

## 8. Key Takeaways

- `&&` and `||` return one of their operands, not necessarily a boolean.
- Both short-circuit: the right side may never be evaluated.
- `||` defaults on any falsy value; prefer `??` when `0`/`""`/`false` are valid.
- Logical assignment operators `||=`, `&&=`, `??=` combine logic and assignment.
- Use parentheses for clarity when mixing operators.

## References

- [MDN: Logical OR (||)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR)
- [MDN: Logical AND (&&)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_AND)
- [MDN: Logical OR assignment (||=)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR_assignment)
- [JavaScript.info: Logical operators](https://javascript.info/logical-operators)
