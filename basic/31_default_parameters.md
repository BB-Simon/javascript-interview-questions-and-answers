# Question 31: Default Parameters

## 1. Interview Question

How do default parameters work in JavaScript? When are default values applied, and when are they evaluated?

## 2. Short Interview Answer

Default parameters (ES2015) let you give a parameter a fallback value in the function signature: `function greet(name = "Guest")`. The default is used **only when the argument is `undefined`**, whether it was omitted or passed explicitly as `undefined`. Passing `null`, `0`, `""`, or `false` does **not** trigger the default. Default expressions are evaluated **at call time, every time** they are needed, so `function add(item, list = [])` gets a fresh array on each call. Defaults can refer to earlier parameters (`function f(a, b = a * 2)`), and they combine well with destructuring for options objects.

## 3. Detailed Explanation

### The old way vs the new way

```javascript
// Before ES2015
function greetOld(name) {
  name = name || "Guest"; // bug: also replaces "", 0, false
  return `Hello, ${name}`;
}

// ES2015+
function greet(name = "Guest") {
  return `Hello, ${name}`;
}
```

### When the default is used

| Call | `name` value |
|---|---|
| `greet()` | `"Guest"` |
| `greet(undefined)` | `"Guest"` |
| `greet(null)` | `null` |
| `greet("")` | `""` |
| `greet("Ada")` | `"Ada"` |

### Evaluation timing

- Defaults are evaluated **when the function is called**, not when it is defined.
- They are evaluated **left to right**, so a default can use parameters declared before it, but not after it.
- Parameters have their own scope, created before the function body runs.

This is different from Python, where default values are evaluated once at definition time. In JavaScript, `list = []` creates a new array on every call that needs the default.

### Effect on `function.length`

`length` counts parameters **before** the first one with a default: `function f(a, b = 1, c) {}` has `f.length === 1`.

## 4. Code Examples

### Example 1: Basic defaults and what triggers them

```javascript
function createGreeting(name = "Guest", punctuation = "!") {
  return `Hello, ${name}${punctuation}`;
}

console.log(createGreeting());               // "Hello, Guest!"
console.log(createGreeting("Ada"));          // "Hello, Ada!"
console.log(createGreeting(undefined, "?")); // "Hello, Guest?"
console.log(createGreeting(null));           // "Hello, null!"
console.log(createGreeting(""));             // "Hello, !"
```

**Explanation:** only `undefined` (or a missing argument) triggers the default. Passing `undefined` explicitly is a way to "skip" a parameter and still set later ones. `null` and `""` are real values, so they are used as-is.

**If `null` should also use the default**, use `??` inside the function:

```javascript
function createGreetingSafe(name) {
  const safeName = name ?? "Guest";
  return `Hello, ${safeName}!`;
}

console.log(createGreetingSafe(null)); // "Hello, Guest!"
```

### Example 2: Fresh defaults on every call

```javascript
function addItem(item, list = []) {
  list.push(item);
  return list;
}

console.log(addItem("a")); // ['a']
console.log(addItem("b")); // ['b'] (not ['a', 'b'])
```

**Explanation:** `[]` is evaluated each time the default is needed, so every call without a `list` gets a brand-new array. There is no shared state between calls.

### Example 3: Defaults that depend on other parameters

```javascript
function createRectangle(width, height = width) {
  return { width, height, area: width * height };
}

console.log(createRectangle(5));    // { width: 5, height: 5, area: 25 }
console.log(createRectangle(5, 2)); // { width: 5, height: 2, area: 10 }

function generateId(prefix = "id", timestamp = Date.now()) {
  return `${prefix}-${timestamp}`;
}

console.log(generateId("user")); // e.g. "user-1718000000000" (changes every call)
```

**Explanation:** `height = width` uses the earlier parameter. `Date.now()` runs on every call, producing a new timestamp each time.

**Common mistake:** referring to a later parameter:

```javascript
function broken(a = b, b = 1) {
  return a + b;
}

try {
  broken();
} catch (error) {
  console.log(error.name); // "ReferenceError"
}
```

`b` is still in its Temporal Dead Zone when `a`'s default is evaluated.

### Example 4: Destructured options with defaults

```javascript
function fetchUsers({ page = 1, limit = 20, sort = "name" } = {}) {
  return `GET /users?page=${page}&limit=${limit}&sort=${sort}`;
}

console.log(fetchUsers());                       // "GET /users?page=1&limit=20&sort=name"
console.log(fetchUsers({ limit: 50 }));          // "GET /users?page=1&limit=50&sort=name"
console.log(fetchUsers({ page: 3, sort: "age" })); // "GET /users?page=3&limit=20&sort=age"
```

**Explanation**

- `{ page = 1, limit = 20, sort = "name" }` destructures the options object and gives each property its own default.
- `= {}` at the end is the default for the **entire** argument. Without it, calling `fetchUsers()` would try to destructure `undefined` and throw a `TypeError`.
- Callers pass only the options they care about, in any order.

### Example 5: Required parameters

```javascript
function required(paramName) {
  throw new Error(`Missing required parameter: ${paramName}`);
}

function sendEmail(to = required("to"), subject = "No subject") {
  return `Sending "${subject}" to ${to}`;
}

console.log(sendEmail("ada@example.com")); // 'Sending "No subject" to ada@example.com'

try {
  sendEmail();
} catch (error) {
  console.log(error.message); // "Missing required parameter: to"
}
```

**Explanation:** because defaults are evaluated only when needed, `required("to")` runs only if `to` is missing, throwing a clear error. This is a neat pattern, although TypeScript or explicit validation are more common in production.

## 5. Real-World Use Cases

- **API clients:** `function request(url, { method = "GET", headers = {}, timeout = 5000 } = {})`.
- **React components:** default prop values via destructuring: `function Button({ variant = "primary", size = "md" })`.
- **Configuration loaders:** sensible defaults for optional settings.
- **Utility libraries:** pagination helpers, formatters with default locales: `formatPrice(amount, currency = "USD")`.

## 6. Common Interview Follow-Up Questions

**Q: Does passing `null` trigger a default parameter?**
A: No. Only `undefined` does.

**Q: Are default values shared between calls?**
A: No. They are evaluated fresh on each call that needs them.

**Q: Why add `= {}` after a destructured parameter?**
A: So the function can be called without any argument; otherwise destructuring `undefined` throws a `TypeError`.

**Q: Can a default value call a function?**
A: Yes. Any expression is allowed, and it runs only when the default is needed.

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting `null` to trigger defaults.
- **Mistake:** forgetting `= {}` for destructured options.
- **Mistake:** placing parameters with defaults before required parameters (forcing callers to pass `undefined`).
- **Best practice:** put optional parameters last, or use an options object.
- **Best practice:** use `??` inside the function when both `null` and `undefined` should fall back.

## 8. Key Takeaways

- Defaults apply only when the argument is `undefined`.
- Default expressions are evaluated at call time, left to right.
- Later parameters can reference earlier ones, not the other way around.
- Destructuring with defaults (and `= {}`) creates clean options APIs.
- `null` needs `??` if it should be treated as missing.

## References

- [MDN: Default parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters)
- [JavaScript.info: Functions: Default values](https://javascript.info/function-basics#default-values)
