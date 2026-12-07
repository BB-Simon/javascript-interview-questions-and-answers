# Question 14: Immediately Invoked Function Expressions (IIFE)

## 1. Interview Question

What is an IIFE? Why was it widely used, what problems did it solve, and is it still relevant in modern JavaScript?

## 2. Short Interview Answer

An IIFE (Immediately Invoked Function Expression) is a function expression that is **defined and executed at the same time**: `(function () { ... })();` or `(() => { ... })();`. The parentheses around the function make the parser treat it as an **expression** (a `function` keyword at the start of a statement would be a declaration, which cannot be invoked directly). Before ES2015, IIFEs were the main way to create a **private scope**: variables declared inside do not leak into the global scope. They were used for the **module pattern**, avoiding global name collisions between scripts, and capturing loop variables with `var`. Today, ES modules and block-scoped `let`/`const` cover most of these needs, but IIFEs are still used for **async initialization** (`(async () => { await ... })()`) in environments without top-level `await`, for one-time setup with private variables, and in bundler output.

## 3. Detailed Explanation

### Syntax variations

```javascript
(function () {
  // classic IIFE
})();

(function () {
  // parentheses inside: also valid
}());

(() => {
  // arrow IIFE
})();

(async () => {
  // async IIFE
})();

(function named() {
  // named IIFE: better stack traces
})();
```

### Why the parentheses are needed

If a line starts with the `function` keyword, JavaScript parses it as a **function declaration**, and `function () {}()` is a `SyntaxError` (declarations need a name and cannot be called in place). Wrapping in `( )` forces the parser to read it as a **function expression**, which can be invoked immediately. Unary operators (`!function () {}()`, `void function () {}()`) also force expression context and appear in minified code.

### Problems IIFEs solved (pre-ES2015)

| Problem | IIFE solution | Modern alternative |
|---|---|---|
| Global namespace pollution between `<script>` files | Wrap each file in an IIFE | ES modules (each module has its own scope) |
| No private variables | Module pattern: return a public API | Modules, closures, `#private` class fields |
| `var` in loops captured one shared variable | IIFE per iteration | `let` in loops |
| No block scope | IIFE as a scope | `{ }` blocks with `let`/`const` |
| Async setup at the top level | Async IIFE | Top-level `await` in ES modules |

### Semicolon safety

When a line before an IIFE does not end with a semicolon, the IIFE's parentheses can be parsed as a function call on the previous expression (see the ASI question). Some codebases start IIFEs with a leading semicolon: `;(function () {})()`.

## 4. Code Examples

### Example 1: Private scope

```javascript
(function () {
  const secretKey = "abc123";
  var helper = "not global either";
  console.log("Initialized with key length:", secretKey.length); // 6
})();

console.log(typeof secretKey); // "undefined"
console.log(typeof helper);    // "undefined"
```

**Explanation:** both `const` and `var` declarations live inside the function scope. Before modules, this prevented scripts from overwriting each other's variables.

### Example 2: The module pattern with an IIFE

```javascript
const cartModule = (function () {
  const items = []; // private

  function calculateTotal() { // private helper
    return items.reduce((sum, item) => sum + item.price * item.qty, 0);
  }

  return {
    add(name, price, qty = 1) {
      items.push({ name, price, qty });
    },
    total: () => calculateTotal(),
    count: () => items.length,
  };
})();

cartModule.add("Book", 12, 2);
cartModule.add("Pen", 3);
console.log(cartModule.total()); // 27
console.log(cartModule.count()); // 2
console.log(cartModule.items);   // undefined
```

**Explanation:** the IIFE runs once and returns an object whose methods close over the private `items` and `calculateTotal`. This "revealing module pattern" was how libraries like jQuery organized code.

### Example 3: Capturing loop values with `var` (legacy)

```javascript
const callbacks = [];

for (var i = 0; i < 3; i++) {
  (function (index) {
    callbacks.push(() => index);
  })(i);
}

console.log(callbacks.map((fn) => fn())); // [0, 1, 2]
```

**Explanation:** each IIFE call creates a new function scope with its own `index` parameter, copying the current value of `i`. With `let`, this workaround is unnecessary.

### Example 4: Async IIFE for initialization

```javascript
// In a CommonJS script or older environment without top-level await:
(async () => {
  try {
    const config = await Promise.resolve({ port: 3000 }); // e.g. await loadConfig()
    console.log(`Starting server on port ${config.port}`);
  } catch (error) {
    console.error("Startup failed:", error);
    process.exitCode = 1;
  }
})();
```

**Explanation:** `await` is only allowed inside `async` functions (or at the top level of ES modules). An async IIFE allows `await` in startup scripts. Always handle errors; otherwise a failure becomes an unhandled promise rejection.

### Example 5: IIFE to compute a `const` with complex logic

```javascript
const environment = "staging";

const apiUrl = (() => {
  switch (environment) {
    case "production":
      return "https://api.example.com";
    case "staging":
      return "https://staging-api.example.com";
    default:
      return "http://localhost:3000";
  }
})();

console.log(apiUrl); // "https://staging-api.example.com"
```

**Explanation:** the IIFE lets you use statements (`switch`, `if`, loops) to compute a value and still assign it to a `const`. Extracting a named function (`getApiUrl(environment)`) is often more readable and testable.

### Example 6: The ASI pitfall

```javascript
const message = "Hello"
;(function () {
  console.log("IIFE runs safely");
})();
```

**Explanation:** without the leading semicolon (and without a semicolon after `"Hello"`), the parser would read `"Hello"(function () { ... })()` and throw `TypeError: "Hello" is not a function`.

## 5. Real-World Use Cases

- **Legacy browser scripts and libraries:** jQuery plugins and UMD bundles wrap code in IIFEs.
- **Bundler output:** webpack and Rollup often emit IIFE wrappers for scope isolation (Rollup's `iife` format for `<script>` tags).
- **Async startup code:** CLI scripts and CommonJS servers.
- **Inline scripts in HTML:** analytics snippets wrap code in IIFEs to avoid polluting the page's global scope.
- **Computed constants:** one-time complex initialization assigned to `const`.

## 6. Common Interview Follow-Up Questions

**Q: Why is `function () {}()` a syntax error?**
A: At the start of a statement, `function` begins a declaration, which needs a name and cannot be immediately invoked. Parentheses make it an expression.

**Q: Are IIFEs still needed with ES modules?**
A: Rarely for scope isolation, since modules have their own scope. They are still handy for async initialization in non-module code and for computing values with statements.

**Q: What is the difference between `(function(){})()` and `(function(){}())`?**
A: None in behavior; both are valid styles.

**Q: Can an arrow function be an IIFE?**
A: Yes: `(() => { ... })();`.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting the semicolon before an IIFE.
- **Mistake:** not handling errors in async IIFEs.
- **Mistake:** using IIFEs for scope in modern module code where blocks or modules suffice.
- **Best practice:** prefer ES modules for code organization.
- **Best practice:** name IIFEs (`(function init() {...})()`) for clearer stack traces.

## 8. Key Takeaways

- An IIFE is a function expression invoked immediately.
- Parentheses make the parser treat the function as an expression.
- IIFEs created private scope and the module pattern before ES2015.
- `let`/`const` and ES modules replaced most uses.
- Async IIFEs are still useful for `await` in non-module code.

## References

- [MDN: IIFE (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/IIFE)
- [MDN: function expression](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/function)
- [JavaScript.info: The old "var" — IIFE](https://javascript.info/var#iife)
