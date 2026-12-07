# Question 22: Nullish Coalescing Operator (`??`)

## 1. Interview Question

What is the nullish coalescing operator (`??`)? How is it different from `||`, and when should you use it?

## 2. Short Interview Answer

`a ?? b` returns `b` only when `a` is **nullish**, meaning `null` or `undefined`. Otherwise it returns `a`. The difference from `||` is that `||` falls back for **any falsy** value, including `0`, `""`, `false`, and `NaN`. So `0 || 10` is `10`, but `0 ?? 10` is `0`. Use `??` when `0`, empty strings, or `false` are valid values, such as configuration options, counts, and user settings. It short-circuits like `||`, and its assignment form `??=` assigns only when the current value is nullish. It was introduced in ES2020.

## 3. Detailed Explanation

### What "nullish" means

A value is **nullish** if it is `null` or `undefined`. That is all. Every other value, including all falsy values like `0` and `""`, is **not** nullish.

### `??` vs `||`

| Left value | `left \|\| "default"` | `left ?? "default"` |
|---|---|---|
| `null` | `"default"` | `"default"` |
| `undefined` | `"default"` | `"default"` |
| `0` | `"default"` | `0` |
| `""` | `"default"` | `""` |
| `false` | `"default"` | `false` |
| `NaN` | `"default"` | `NaN` |
| `"Ada"` | `"Ada"` | `"Ada"` |

### How it evaluates

```mermaid
flowchart LR
    A["a ?? b"] --> B{"Is a null or undefined?"}
    B -->|Yes| C["Evaluate and return b"]
    B -->|No| D["Return a<br/>(b is never evaluated)"]

    classDef fallback fill:#fde68a,stroke:#b45309,color:#000
    classDef keep fill:#bbf7d0,stroke:#15803d,color:#000
    class C fallback
    class D keep
```

### Rules and restrictions

- **Short-circuiting:** if `a` is not nullish, `b` is not evaluated.
- **Precedence:** `??` has low precedence. You **must** use parentheses when combining it with `&&` or `||`; otherwise you get a `SyntaxError`.
- **Chaining:** `a ?? b ?? c` returns the first non-nullish value.
- **Assignment:** `x ??= y` assigns `y` only if `x` is nullish.

## 4. Code Examples

### Example 1: Preserving valid falsy values

```javascript
const settings = {
  volume: 0,
  username: "",
  notifications: false,
  theme: undefined,
};

console.log(settings.volume || 50);           // 50     ← wrong: user chose 0
console.log(settings.volume ?? 50);           // 0      ← correct
console.log(settings.username ?? "Guest");    // ""     (empty string is kept)
console.log(settings.notifications ?? true);  // false  (explicit false is kept)
console.log(settings.theme ?? "light");       // "light" (undefined → fallback)
```

**Explanation:** the user intentionally set the volume to `0` and turned notifications off. `||` would ignore those choices; `??` respects them, only falling back when the value is missing.

### Example 2: Combining with optional chaining

```javascript
const response = {
  data: {
    user: { profile: { age: 0 } },
  },
};

const age = response.data?.user?.profile?.age ?? "unknown";
const city = response.data?.user?.address?.city ?? "unknown";

console.log(age);  // 0
console.log(city); // "unknown"
```

**Explanation:** optional chaining (`?.`) returns `undefined` if any part of the chain is missing. `??` then supplies a default. This pair is extremely common when reading API responses.

### Example 3: Parentheses are required with `||` and `&&`

```javascript
const input = null;
const fallback = "";

// const value = input || fallback ?? "default"; // SyntaxError

const value = (input || fallback) ?? "default";
console.log(JSON.stringify(value)); // '""'
```

**Explanation:** `input || fallback` gives `""` (both falsy, so `||` returns the last operand). `"" ?? "default"` returns `""` because the empty string is not nullish. `JSON.stringify` is used just to make the empty string visible in the output.

### Example 4: Nullish assignment for lazy initialization

```javascript
const cache = {};

function getUserPosts(userId) {
  cache[userId] ??= [];      // create the array only the first time
  return cache[userId];
}

getUserPosts("u1").push("First post");
getUserPosts("u1").push("Second post");

console.log(cache); // { u1: ['First post', 'Second post'] }
```

**Explanation:** the first call finds `cache["u1"]` undefined and assigns a new array. Later calls find an existing array and do not replace it.

### Example 5: Default parameters vs `??`

```javascript
function paginate(page = 1) {
  return page;
}

console.log(paginate(undefined)); // 1
console.log(paginate(null));      // null (default parameters ignore null)

function paginateSafe(page) {
  return page ?? 1;
}

console.log(paginateSafe(null)); // 1
```

**Explanation:** default parameters apply only for `undefined`. If `null` can arrive (for example, from JSON), use `??` inside the function.

## 5. Real-World Use Cases

- **Configuration with valid zero values:** timeouts, retry counts, and limits: `const timeout = options.timeout ?? 5000;`.
- **API responses:** fields may be missing or `null`: `user.bio ?? ""`.
- **Environment variables:** `const port = Number(process.env.PORT ?? 3000);`.
- **React props:** `const size = props.size ?? "medium";`.
- **Caches and memoization:** `map[key] ??= compute(key);`.

## 6. Common Interview Follow-Up Questions

**Q: What does `null ?? undefined ?? 0 ?? 5` return?**
A: `0`. It is the first non-nullish value.

**Q: Why can't you mix `??` with `||` without parentheses?**
A: The language designers made it a syntax error to avoid confusion about which operator applies first.

**Q: Is `??` the same as a default parameter?**
A: No. Default parameters only replace `undefined`; `??` replaces both `null` and `undefined`.

## 7. Common Mistakes and Best Practices

- **Mistake:** continuing to use `||` for numeric or boolean defaults.
- **Mistake:** assuming `??` treats `""` or `0` as missing.
- **Mistake:** forgetting parentheses when mixing with `||`/`&&`.
- **Best practice:** use `??` for "missing value" defaults and `||` only when **any** falsy value should be replaced (for example, an empty display name).
- **Best practice:** combine `?.` and `??` for safely reading nested data.

## 8. Key Takeaways

- `??` falls back only for `null` and `undefined`.
- It keeps valid falsy values like `0`, `""`, and `false`.
- It short-circuits; the right side runs only if needed.
- `??=` assigns only when the current value is nullish.
- Parentheses are required when mixing with `&&` or `||`.

## References

- [MDN: Nullish coalescing operator (??)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing)
- [MDN: Nullish coalescing assignment (??=)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing_assignment)
- [JavaScript.info: Nullish coalescing operator '??'](https://javascript.info/nullish-coalescing-operator)
