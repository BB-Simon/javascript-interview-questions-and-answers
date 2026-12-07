# Question 08: Variable Shadowing

## 1. Interview Question

What is variable shadowing in JavaScript? What is "illegal shadowing", and why can shadowing cause bugs?

## 2. Short Interview Answer

Shadowing happens when a variable declared in an inner scope has the **same name** as a variable in an outer scope. Inside the inner scope, the inner variable "hides" (shadows) the outer one, because scope chain lookups stop at the first match. The outer variable is unchanged and becomes visible again outside the inner scope. Shadowing is legal with `let`/`const` in nested blocks and with function parameters. **Illegal shadowing** occurs when a `var` declaration in an inner block would end up in the same scope as an outer `let` or `const` of the same name, for example `let x` in a function and `var x` inside an `if` block in that function; this is a `SyntaxError`. Shadowing can cause bugs when developers think they are updating the outer variable but are actually creating a new inner one.

## 3. Detailed Explanation

### How lookup creates shadowing

When the engine resolves a name, it searches the current environment first. If it finds the name there, it **stops**, even if an outer scope has a variable with the same name.

```text
Global:    status = "idle"
 └─ function: status = "loading"   ← shadows global
     └─ block: status = "done"     ← shadows function-level
```

Inside the block, `status` is `"done"`; in the function outside the block, `"loading"`; at the global level, `"idle"`.

### Legal vs illegal shadowing

| Outer | Inner | Legal? | Why |
|---|---|---|---|
| `let`/`const`/`var` | `let`/`const` in a nested block | ✅ | New block-scoped binding |
| `var` | `var` in a nested function | ✅ | Different function scope |
| any | Function parameter | ✅ | Parameters belong to the function scope |
| `let`/`const` | `var` in a nested **block** of the same function | ❌ `SyntaxError` | `var` is hoisted into the function scope, where the name is already declared with `let`/`const` |
| `let`/`const` | `var` in a nested **function** | ✅ | `var` stays inside the nested function |

### When shadowing is a problem

- **Accidental redeclaration:** writing `const result = ...` inside a block when you meant to update the outer `result`.
- **Lost access:** inside the inner scope, you cannot reach the outer variable by name at all.
- **Callbacks with common names:** `data`, `error`, `item`, `value` are often reused, making code harder to read.

ESLint's `no-shadow` rule can flag shadowing.

## 4. Code Examples

### Example 1: Basic shadowing

```javascript
const status = "idle";

function load() {
  const status = "loading"; // shadows the global status
  console.log(status);      // "loading"

  if (true) {
    const status = "done";  // shadows the function-level status
    console.log(status);    // "done"
  }

  console.log(status);      // "loading"
}

load();
console.log(status);        // "idle"
```

**Explanation:** each scope has its own `status`. Lookups stop at the nearest one. No variable is modified by the inner declarations.

### Example 2: The accidental-shadowing bug

```javascript
function findUser(users, id) {
  let result = null;

  for (const user of users) {
    if (user.id === id) {
      let result = user; // BUG: new variable, the outer result is not updated
      break;
    }
  }

  return result;
}

console.log(findUser([{ id: 1, name: "Ada" }], 1)); // null
```

**Explanation:** `let result = user;` declares a **new** variable inside the `if` block. The outer `result` stays `null`. The fix is to remove `let` and assign instead:

```javascript
function findUserFixed(users, id) {
  let result = null;
  for (const user of users) {
    if (user.id === id) {
      result = user; // assignment, not declaration
      break;
    }
  }
  return result;
}

console.log(findUserFixed([{ id: 1, name: "Ada" }], 1)); // { id: 1, name: 'Ada' }

// Even better:
const findUserBest = (users, id) => users.find((user) => user.id === id) ?? null;
console.log(findUserBest([{ id: 1, name: "Ada" }], 2)); // null
```

### Example 3: Illegal shadowing

```javascript
function demo() {
  let count = 1;
  {
    // var count = 2; // SyntaxError: Identifier 'count' has already been declared
    let count = 2;    // legal: block-scoped
    console.log(count); // 2
  }
  console.log(count); // 1
}

demo();
```

**Explanation:** `var count` inside the block would be hoisted to the function scope, where `let count` already exists, which is a redeclaration error at parse time. `let count` inside the block is a separate block-scoped binding.

### Example 4: Parameters shadow outer variables

```javascript
const config = { retries: 3 };

function connect(config) {
  // `config` here is the parameter, not the outer constant
  return `Connecting with ${config.retries} retries`;
}

console.log(connect({ retries: 5 })); // "Connecting with 5 retries"
console.log(config.retries);          // 3
```

**Explanation:** the parameter shadows the outer `config`. This is legal and sometimes intentional, but readers may be confused about which `config` is used. Naming the parameter `options` would be clearer.

### Example 5: Shadowing globals and built-ins

```javascript
function formatList(items) {
  const name = items.join(", ");   // in browsers, shadows window.name: harmless here
  const Array = "not the global";  // shadows the built-in Array: dangerous

  try {
    return Array.from(items);      // TypeError: Array.from is not a function
  } catch (error) {
    return `${name} (error: ${error.message})`;
  }
}

console.log(formatList(["a", "b"]));
// "a, b (error: Array.from is not a function)"
```

**Explanation:** shadowing built-in names like `Array`, `Object`, `Promise`, `name`, or `event` can break code in subtle ways. Avoid using names of globals for local variables.

## 5. Real-World Use Cases

- **Intentional shadowing:** loop variables or callback parameters (`items.map((item) => ...)`) that reuse a common name in a narrow scope.
- **Code reviews:** spotting `let result = ...` inside blocks where an assignment was intended.
- **Lint configuration:** many teams enable `no-shadow` (or TypeScript's equivalent) to prevent confusing code.
- **Error handling:** nested `try...catch` blocks both using `error` can hide the outer error; naming them differently (`parseError`, `networkError`) helps.

## 6. Common Interview Follow-Up Questions

**Q: Is shadowing an error?**
A: No, it is legal except for the illegal case of a `var` in a block conflicting with a `let`/`const` in the enclosing function scope.

**Q: How can you access a shadowed global variable?**
A: For globals that are properties of the global object (`var` and function declarations in classic scripts), use `globalThis.name`. For `let`/`const` globals or outer local variables, there is no way to access them by name inside the shadowing scope; rename one of them.

**Q: Does shadowing affect performance?**
A: No meaningful effect. It is a readability and correctness concern.

## 7. Common Mistakes and Best Practices

- **Mistake:** declaring with `let`/`const` when you meant to assign to an outer variable.
- **Mistake:** naming locals after built-ins or globals.
- **Mistake:** reusing `error`, `data`, or `result` across nested scopes.
- **Best practice:** use descriptive, distinct names and enable `no-shadow`.
- **Best practice:** prefer expressions (`find`, `map`) that return values instead of updating outer variables.

## 8. Key Takeaways

- Shadowing = inner variable with the same name hides the outer one.
- Lookup stops at the nearest scope that has the name.
- `var` in a block can illegally conflict with an outer `let`/`const` in the same function.
- Accidental shadowing (declaring instead of assigning) is a common bug.
- Use distinct names and linting to avoid confusion.

## References

- [MDN: let — redeclarations](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let#redeclarations)
- [ESLint rule: no-shadow](https://eslint.org/docs/latest/rules/no-shadow)
- [JavaScript.info: Variable scope, closure](https://javascript.info/closure)
