# Question 05: The Temporal Dead Zone (TDZ)

## 1. Interview Question

What is the Temporal Dead Zone in JavaScript? Why does it exist, and in which situations does it cause errors?

## 2. Short Interview Answer

The Temporal Dead Zone (TDZ) is the period between the **start of a scope** and the **line where a `let`, `const`, or `class` declaration is evaluated**. During that time, the variable exists (it has been hoisted) but is **uninitialized**, and any access to it, including reading, writing, or even `typeof`, throws `ReferenceError: Cannot access 'x' before initialization`. It is called "temporal" because it depends on **time of execution**, not on the position of code: a function defined above the declaration can safely use the variable if it is **called** after the declaration has run. The TDZ exists to catch bugs early, make `const` meaningful (a constant should never be observed as `undefined`), and avoid the confusing `undefined` behavior of `var`.

## 3. Detailed Explanation

### Timeline of a `let` variable

```mermaid
sequenceDiagram
    participant Scope as Block / function scope
    participant X as Binding "x" (let x = 10)
    Scope->>X: Scope entered → binding created (uninitialized)
    Note over X: 🚫 TDZ starts<br/>read / write / typeof → ReferenceError
    Scope->>X: Execution reaches "let x = 10"
    Note over X: ✅ TDZ ends: x initialized to 10
    Scope->>X: Later code reads x → 10
```

### What triggers a TDZ error

| Action before initialization | Result |
|---|---|
| Read: `console.log(x)` | `ReferenceError` |
| Write: `x = 5` | `ReferenceError` |
| `typeof x` | `ReferenceError` (unlike for undeclared variables!) |
| Call a function that reads `x` | `ReferenceError` (if called during the TDZ) |
| Default parameter referring to a later parameter | `ReferenceError` |
| `let x = x + 1` (self-reference) | `ReferenceError` |
| `new MyClass()` before `class MyClass` | `ReferenceError` |

### "Temporal", not "spatial"

The TDZ is about **when** code runs. A function written above the declaration does not cause an error unless it is **executed** during the TDZ.

### Why the TDZ exists

1. **`const` correctness:** without the TDZ, a `const` could be observed as `undefined` before it is assigned, which would contradict the idea of a constant.
2. **Early error detection:** using a variable before declaring it is almost always a bug; the TDZ makes it fail loudly instead of returning `undefined`.
3. **Consistent semantics for classes:** classes depend on their `extends` expression and should not be usable before they are fully defined.

## 4. Code Examples

### Example 1: Basic TDZ

```javascript
{
  // TDZ for `total` starts here (beginning of the block)
  try {
    console.log(total);
  } catch (error) {
    console.log(error.message); // "Cannot access 'total' before initialization"
  }

  let total = 100; // TDZ ends here
  console.log(total); // 100
}
```

**Explanation:** the binding `total` is created when the block starts but stays uninitialized until the `let` line executes.

### Example 2: Temporal, not positional

```javascript
function printConfig() {
  return config.env; // refers to the const declared below
}

const config = { env: "production" };

console.log(printConfig()); // "production"
```

**Explanation:** `printConfig` is **defined** above `config`, but it is **called** after `config` is initialized, so there is no TDZ error. Now compare:

```javascript
function printSettings() {
  return settings.env;
}

try {
  printSettings(); // called while `settings` is still in the TDZ
} catch (error) {
  console.log(error.name); // "ReferenceError"
}

const settings = { env: "staging" };
```

The only difference is **when** the function runs.

### Example 3: `typeof` is not safe in the TDZ

```javascript
console.log(typeof neverDeclared); // "undefined" (safe)

try {
  console.log(typeof declaredLater);
} catch (error) {
  console.log(error.name); // "ReferenceError"
}

let declaredLater = "value";
```

**Explanation:** `typeof` is normally safe for names that do not exist at all. But a `let`/`const` binding in its TDZ **does** exist, and the TDZ rule applies even to `typeof`.

### Example 4: Shadowing creates a TDZ for the whole block

```javascript
const role = "admin";

function checkAccess() {
  if (true) {
    try {
      console.log(role); // inner `role` is in the TDZ: the outer one is shadowed
    } catch (error) {
      console.log(error.message); // "Cannot access 'role' before initialization"
    }
    const role = "guest";
    console.log(role); // "guest"
  }
}

checkAccess();
```

**Explanation:** the inner `const role` belongs to the whole `if` block, so from the start of the block, `role` refers to the inner (uninitialized) binding. JavaScript does **not** fall back to the outer `role` during the TDZ.

### Example 5: Default parameters and self-reference

```javascript
function createRange(start = end - 10, end = 100) {
  return [start, end];
}

try {
  createRange();
} catch (error) {
  console.log(error.message); // "Cannot access 'end' before initialization"
}

try {
  createRange(undefined, 50); // passing `end` does not help
} catch (error) {
  console.log(error.name); // "ReferenceError"
}

console.log(createRange(5, 50)); // [5, 50]: works only because start's default is not used
```

Passing a value for `end` does not help, because `start`'s default is evaluated **before** `end` is initialized. The call only works when `start` is provided, so its default expression never runs. The correct approach is to order parameters so defaults only refer to **earlier** parameters:

```javascript
function createRangeFixed(end = 100, start = end - 10) {
  return [start, end];
}

console.log(createRangeFixed());   // [90, 100]
console.log(createRangeFixed(50)); // [40, 50]

try {
  let count = count + 1; // self-reference during initialization
} catch (error) {
  console.log(error.name); // "ReferenceError"
}
```

**Explanation:** parameters are initialized left to right, and each one has its own TDZ until it is initialized. A `let` that references itself in its initializer is also in the TDZ when the initializer runs.

### Example 6: Classes and circular module imports

```javascript
try {
  const admin = new Admin();
} catch (error) {
  console.log(error.name); // "ReferenceError"
}

class User {}
class Admin extends User {}
```

**Explanation:** classes are in the TDZ until their declaration is evaluated. In real projects, this often appears with **circular imports**: module A imports a class from module B while B is still being evaluated, leading to "Cannot access 'X' before initialization" errors at startup.

## 5. Real-World Use Cases

- **Debugging startup errors:** "Cannot access 'X' before initialization" in bundled apps frequently indicates circular dependencies between modules.
- **Code reviews:** TDZ errors reveal functions being called before configuration constants are set up.
- **Refactoring from `var`:** switching to `let`/`const` exposes hidden use-before-assignment bugs that previously produced `undefined`.
- **Test setup:** module-level `const` values used inside `beforeAll` hooks before they are defined.

## 6. Common Interview Follow-Up Questions

**Q: Is the TDZ caused by `let` not being hoisted?**
A: No. `let` is hoisted (the binding exists from the start of the scope), but it is not initialized; that uninitialized period is the TDZ.

**Q: Does `var` have a TDZ?**
A: No. `var` is initialized to `undefined` immediately.

**Q: How do circular imports cause TDZ errors?**
A: When module A imports module B and B imports A, one of them runs first and may access exports from the other that have not been initialized yet.

**Q: How do you avoid TDZ errors?**
A: Declare before use, keep initialization order clear, avoid circular module dependencies, and order default parameters correctly.

## 7. Common Mistakes and Best Practices

- **Mistake:** thinking `typeof` is always safe.
- **Mistake:** expecting an outer variable to be used before a same-named inner declaration.
- **Mistake:** creating circular dependencies between modules.
- **Best practice:** declare variables at the top of their scope.
- **Best practice:** treat TDZ errors as helpful signals of ordering problems.

## 8. Key Takeaways

- The TDZ is the time between entering a scope and initializing a `let`/`const`/`class` binding.
- Any access in the TDZ throws `ReferenceError`, even `typeof`.
- It is temporal: what matters is when code runs, not where it is written.
- Shadowing declarations put the inner binding in the TDZ for the whole block.
- Circular imports are a common real-world source of TDZ errors.

## References

- [MDN: let — temporal dead zone (TDZ)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let#temporal_dead_zone_tdz)
- [MDN: ReferenceError: can't access lexical declaration before initialization](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Cant_access_lexical_declaration_before_init)
- [JavaScript.info: Variable scope, closure](https://javascript.info/closure)
