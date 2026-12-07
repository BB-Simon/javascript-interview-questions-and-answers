# Question 14: The `typeof` Operator

## 1. Interview Question

What does the `typeof` operator return for each kind of value? What are its limitations, and how do you reliably check for arrays and `null`?

## 2. Short Interview Answer

`typeof` returns a string describing the type of a value: `"string"`, `"number"`, `"bigint"`, `"boolean"`, `"undefined"`, `"symbol"`, `"object"`, or `"function"`. Its two well-known limitations: `typeof null` is `"object"` (a historical bug), and arrays, dates, and other objects all return `"object"`. To check for `null`, use `value === null`. To check for arrays, use `Array.isArray(value)`. For class instances, use `instanceof`. A useful feature of `typeof` is that it does **not** throw on undeclared variables, so `typeof window !== "undefined"` is a safe environment check.

## 3. Detailed Explanation

### Complete result table

| Value | `typeof` result |
|---|---|
| `"hello"` | `"string"` |
| `42`, `NaN`, `Infinity` | `"number"` |
| `10n` | `"bigint"` |
| `true` | `"boolean"` |
| `undefined` | `"undefined"` |
| undeclared variable | `"undefined"` (no error) |
| `Symbol("id")` | `"symbol"` |
| `null` | `"object"` ⚠️ |
| `{}` | `"object"` |
| `[]` | `"object"` ⚠️ |
| `new Date()` | `"object"` |
| `/regex/` | `"object"` |
| `function () {}`, `() => {}`, `class A {}` | `"function"` |

Notes:

- `NaN` ("Not a Number") has type `"number"`. It is a special numeric value representing an invalid result.
- Classes are functions under the hood, so `typeof class {}` is `"function"`.
- `typeof` always returns a **string**, so `typeof typeof 42` is `"string"`.

### Why `typeof null === "object"`

In the first JavaScript implementation, values were stored with a type tag. The tag for objects was `0`, and `null` was represented as the null pointer, which also had the tag `0`. So `typeof null` returned `"object"`. Changing it now would break existing websites, so it was never fixed.

### Choosing the right check

| You want to check... | Use |
|---|---|
| String, number, boolean, bigint, symbol, function | `typeof value === "string"` etc. |
| `undefined` | `value === undefined` (or `typeof` for undeclared names) |
| `null` | `value === null` |
| Array | `Array.isArray(value)` |
| Instance of a class | `value instanceof MyClass` |
| Plain object (not null, not array) | `typeof value === "object" && value !== null && !Array.isArray(value)` |
| Valid number (not `NaN`) | `Number.isFinite(value)` or `!Number.isNaN(value)` |

## 4. Code Examples

### Example 1: Basic results

```javascript
console.log(typeof "text");      // "string"
console.log(typeof 3.14);        // "number"
console.log(typeof NaN);         // "number"
console.log(typeof 10n);         // "bigint"
console.log(typeof false);       // "boolean"
console.log(typeof undefined);   // "undefined"
console.log(typeof Symbol());    // "symbol"
console.log(typeof null);        // "object"
console.log(typeof [1, 2]);      // "object"
console.log(typeof {});          // "object"
console.log(typeof (() => {}));  // "function"
console.log(typeof class {});    // "function"
```

**Explanation:** each line logs the type string. The surprising results are `NaN` (number), `null` (object), arrays (object), and classes (function).

### Example 2: A reliable type-description helper

```javascript
function getType(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

console.log(getType(null));       // "null"
console.log(getType([1, 2, 3]));  // "array"
console.log(getType({ a: 1 }));   // "object"
console.log(getType("hi"));       // "string"
```

**Explanation**

1. Check `null` first, because `typeof null` would return `"object"`.
2. Check arrays with `Array.isArray`, which works even for arrays created in other frames (where `instanceof Array` can fail).
3. Fall back to `typeof` for everything else.

### Example 3: Safe checks for undeclared variables

```javascript
// Throws if `someGlobal` was never declared:
// if (someGlobal) { ... } // ReferenceError: someGlobal is not defined

// Safe: typeof does not throw for undeclared identifiers
if (typeof someGlobal === "undefined") {
  console.log("someGlobal is not available");
}
```

**Explanation:** reading an undeclared variable throws `ReferenceError`. `typeof` is a special case that returns `"undefined"` instead. This is useful for detecting optional globals (like `window`, `process`, or a third-party library loaded with a `<script>` tag).

**Important exception:** `typeof` **does** throw for `let`/`const` variables that are in the Temporal Dead Zone:

```javascript
try {
  console.log(typeof laterValue);
  let laterValue = 1;
} catch (error) {
  console.log(error.name); // "ReferenceError"
}
```

The variable is declared in the block but not yet initialized when `typeof` runs.

## 5. Real-World Use Cases

- **Function input validation:** `if (typeof callback !== "function") throw new TypeError("callback must be a function");`
- **Environment detection:** `typeof window !== "undefined"` to distinguish browser from server during server-side rendering.
- **Optional features:** `typeof navigator.share === "function"` before using the Web Share API.
- **Polymorphic APIs:** functions that accept either a string or an options object:

```javascript
function request(urlOrOptions) {
  const options = typeof urlOrOptions === "string"
    ? { url: urlOrOptions }
    : urlOrOptions;
  return options;
}

console.log(request("/api/users"));            // { url: '/api/users' }
console.log(request({ url: "/api/orders" }));  // { url: '/api/orders' }
```

## 6. Common Interview Follow-Up Questions

**Q: What does `typeof typeof 1` return?**
A: `"string"`, because `typeof 1` returns the string `"number"`.

**Q: How do you check whether something is an object but not `null` or an array?**
A: `typeof value === "object" && value !== null && !Array.isArray(value)`.

**Q: What does `typeof document.all` return?**
A: `"undefined"`. It is a legacy browser object with special behavior kept for backward compatibility. It is a rare trivia question.

**Q: Why use `Array.isArray` instead of `instanceof Array`?**
A: `instanceof` fails for arrays created in another realm (for example, an iframe), because each realm has its own `Array` constructor. `Array.isArray` works across realms.

## 7. Common Mistakes and Best Practices

- **Mistake:** `typeof value === "object"` to detect objects without excluding `null`.
- **Mistake:** `typeof value === "array"`, which is never true.
- **Mistake:** using `typeof value === "number"` to check for a valid number; `NaN` passes. Use `Number.isFinite`.
- **Best practice:** combine `typeof` with `=== null` and `Array.isArray` for reliable checks.

## 8. Key Takeaways

- `typeof` returns one of eight strings.
- `typeof null` is `"object"`, and arrays are `"object"` too.
- Functions and classes return `"function"`.
- `typeof` does not throw for undeclared variables, but it does throw in the TDZ.
- Use `=== null`, `Array.isArray`, `instanceof`, and `Number.isFinite` for precise checks.

## References

- [MDN: typeof](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof)
- [MDN: Array.isArray()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/isArray)
- [JavaScript.info: Data types](https://javascript.info/types)
