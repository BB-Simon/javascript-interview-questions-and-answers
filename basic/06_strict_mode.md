# Question 06: Strict Mode

## 1. Interview Question

What is strict mode in JavaScript, how do you enable it, and what does it change?

## 2. Short Interview Answer

Strict mode is a restricted version of JavaScript, introduced in ES5, that turns some silent mistakes into thrown errors and removes confusing features. You enable it by placing `"use strict";` at the top of a script or function. ES modules and class bodies are **always** strict automatically. Key changes: assigning to an undeclared variable throws a `ReferenceError` instead of creating a global variable; `this` is `undefined` (not the global object) in plain function calls; writing to read-only properties throws; duplicate parameter names and the `with` statement are not allowed.

## 3. Detailed Explanation

### Why strict mode exists

Early JavaScript was designed to be forgiving. Many mistakes failed **silently**, which made bugs hard to find. Strict mode was added as an **opt-in** so old websites would not break, while new code could use safer rules.

### How to enable it

```javascript
"use strict"; // must be the first statement in the script or function
```

- **Whole script:** put it at the very top of the file.
- **Single function:** put it at the top of the function body.
- **Automatically strict:** ES modules (`import`/`export`, `<script type="module">`, `.mjs` files) and the bodies of `class` declarations.

The directive must be the **first statement**. If anything except comments comes before it, it is treated as an ordinary string and ignored.

### Main differences

| Behavior | Sloppy (non-strict) mode | Strict mode |
|---|---|---|
| Assign to undeclared variable | Creates a global variable | `ReferenceError` |
| `this` in a plain function call | Global object (`window`/`globalThis`) | `undefined` |
| Assign to read-only property | Silently ignored | `TypeError` |
| Delete a non-deletable property | Returns `false` silently | `TypeError` |
| Duplicate parameter names | Allowed | `SyntaxError` |
| `with` statement | Allowed | `SyntaxError` |
| Octal literal `010` | Means 8 | `SyntaxError` (use `0o10`) |
| Reserved words like `implements`, `interface`, `private` as names | Allowed | `SyntaxError` |

## 4. Code Examples

### Example 1: Accidental global variables

```javascript
function calculatePrice(quantity) {
  totl = quantity * 10; // typo: should be `total`
  return totl;
}

console.log(calculatePrice(2)); // 20
console.log(globalThis.totl);   // 20: a global variable leaked!
```

**Explanation (sloppy mode):** because `totl` was never declared, JavaScript silently creates a property on the global object. This pollutes the global scope and can cause hard-to-find bugs (two functions could overwrite the same accidental global).

```javascript
"use strict";

function calculatePrice(quantity) {
  totl = quantity * 10; // ReferenceError: totl is not defined
  return totl;
}

try {
  calculatePrice(2);
} catch (error) {
  console.log(error.name); // "ReferenceError"
}
```

**Explanation (strict mode):** the same typo now throws an error immediately, so you find the bug during development.

**Best practice version:** declare variables with `const` or `let`:

```javascript
function calculatePrice(quantity) {
  const total = quantity * 10;
  return total;
}
```

### Example 2: `this` in a plain function call

```javascript
function showThis() {
  return this;
}

function showThisStrict() {
  "use strict";
  return this;
}

console.log(showThis() === globalThis); // true (in a sloppy-mode script)
console.log(showThisStrict());          // undefined
```

**Explanation:** in sloppy mode, when a function is called without an object (`showThis()`), `this` defaults to the global object. In strict mode it stays `undefined`. This prevents functions from accidentally reading or changing global state through `this`.

**Note:** if you run this file as an ES module, the whole file is strict, so `showThis()` also returns `undefined`.

### Example 3: Silent failures become errors

```javascript
"use strict";

const config = Object.freeze({ apiUrl: "https://api.example.com" });

try {
  config.apiUrl = "https://evil.example.com";
} catch (error) {
  console.log(error instanceof TypeError); // true
}

console.log(config.apiUrl); // "https://api.example.com"
```

**Explanation:** `Object.freeze` makes properties read-only. In sloppy mode, the assignment is silently ignored, and you might think it worked. In strict mode, a `TypeError` tells you about the problem.

## 5. Real-World Use Cases

- **Modern codebases:** almost all modern code is ES modules or classes, so it is strict automatically. You rarely need to write `"use strict"` yourself.
- **Legacy scripts:** adding `"use strict"` to older, non-module scripts helps catch accidental globals and other silent bugs.
- **Library code:** libraries rely on strict-mode behavior of `this` to avoid accidentally touching global state.
- **Security:** strict mode removes features (`with`, some `eval` behaviors) that make code harder to analyze and secure.

## 6. Common Interview Follow-Up Questions

**Q: Do I need `"use strict"` in ES modules?**
A: No. ES modules are always strict.

**Q: Can you turn strict mode off inside a module?**
A: No. There is no "use sloppy" directive.

**Q: Why does `this` become `undefined` in strict mode functions?**
A: To prevent accidental access to the global object when a function is called without a receiver. It makes errors visible instead of silently modifying globals.

**Q: What happens if `"use strict"` is not the first statement?**
A: It is treated as a normal string expression and has no effect.

## 7. Common Mistakes and Best Practices

- **Mistake:** concatenating a strict script with a non-strict one in old build setups. The directive at the top of the combined file could change the behavior of the other code.
- **Mistake:** assuming strict mode is a performance feature. Its main purpose is correctness and safety.
- **Best practice:** write ES modules, which are strict by default.
- **Best practice:** always declare variables with `const` or `let`.

## 8. Key Takeaways

- Strict mode turns silent errors into thrown errors.
- Enable it with `"use strict";` as the first statement; modules and classes are always strict.
- Undeclared assignments throw `ReferenceError`.
- `this` is `undefined` in plain function calls.
- Writing to read-only properties throws `TypeError`.

## References

- [MDN: Strict mode](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode)
- [JavaScript.info: The modern mode, "use strict"](https://javascript.info/strict-mode)
