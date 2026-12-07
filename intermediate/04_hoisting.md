# Question 04: Hoisting

## 1. Interview Question

What is hoisting in JavaScript? How are `var`, `let`, `const`, function declarations, function expressions, and classes hoisted differently? What is the output of common hoisting puzzles?

## 2. Short Interview Answer

Hoisting is the behavior where declarations are **registered in their scope during the creation phase**, before any code in that scope runs. Code is not physically moved; the engine simply knows about all declarations in advance. The differences are in **initialization**: **function declarations** are hoisted with their full body, so they can be called before they appear. **`var`** is hoisted and initialized to `undefined`. **`let`, `const`, and `class`** are hoisted but **not initialized**; they stay in the **Temporal Dead Zone (TDZ)** until their declaration line runs, and accessing them earlier throws a `ReferenceError`. **Function expressions and arrow functions** follow the rules of the variable they are assigned to. Imports are also hoisted.

## 3. Detailed Explanation

### What "hoisting" actually means

The term describes an observable effect, not something the engine does to your source code. During the **creation phase** of an execution context (see the execution context question), the engine scans the scope and creates bindings for all declarations. When execution starts, those names already exist in the environment, in different initial states.

### Hoisting behavior by declaration type

| Declaration | Hoisted? | Initial value during creation | Access before declaration |
|---|---|---|---|
| `function f() {}` | Yes | The complete function | ✅ Works |
| `var x = 1` | Yes | `undefined` | Returns `undefined` |
| `let x = 1` | Yes | Uninitialized (TDZ) | ❌ `ReferenceError` |
| `const x = 1` | Yes | Uninitialized (TDZ) | ❌ `ReferenceError` |
| `class C {}` | Yes | Uninitialized (TDZ) | ❌ `ReferenceError` |
| `var f = function () {}` | Only `var f` | `undefined` | ❌ `TypeError: f is not a function` |
| `const f = () => {}` | Only `const f` | Uninitialized (TDZ) | ❌ `ReferenceError` |
| `import x from "./x.js"` | Yes | Module is linked before code runs | ✅ Works |

### Visual: creation phase vs execution phase

```mermaid
flowchart LR
    subgraph Source["Source code (as written)"]
        S1["console.log(a)"]
        S2["console.log(greet())"]
        S3["console.log(b)"]
        S4["var a = 1"]
        S5["let b = 2"]
        S6["function greet() { return 'hi' }"]
    end

    subgraph Memory["After creation phase (before line 1 runs)"]
        M1["a → undefined"]
        M2["b → uninitialized (TDZ)"]
        M3["greet → function (complete)"]
    end

    subgraph Run["Execution phase results"]
        R1["console.log(a) → undefined"]
        R2["console.log(greet()) → 'hi'"]
        R3["console.log(b) → ReferenceError"]
    end

    Source -->|"engine scans declarations"| Memory
    Memory -->|"runs line by line"| Run

    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    classDef warn fill:#fde68a,stroke:#b45309,color:#000
    classDef err fill:#fecaca,stroke:#b91c1c,color:#000
    class M3,R2 ok
    class M1,R1 warn
    class M2,R3 err
```

**Reading the diagram:** green = usable before declaration (function declarations), yellow = exists but `undefined` (`var`), red = exists but cannot be accessed until initialized (`let`/`const`/`class`).

### Hoisting is per scope

Declarations are hoisted to the top of **their own scope**: `var` to the enclosing function (or global/module scope), `let`/`const`/`class` to the enclosing block. A variable declared inside a function is not hoisted into the outer scope.

### Function declarations vs `var` with the same name

During creation, function declarations are processed in a way that makes them win over plain `var` declarations of the same name **until** an assignment runs. Avoid using the same name for both.

## 4. Code Examples

### Example 1: The core differences

```javascript
console.log(typeof hoistedFn); // "function"
console.log(hoistedVar);       // undefined

try {
  console.log(hoistedLet);
} catch (error) {
  console.log(error.message);  // "Cannot access 'hoistedLet' before initialization"
}

function hoistedFn() {}
var hoistedVar = "var value";
let hoistedLet = "let value";
```

**Explanation:** all three names exist from the start of the scope, but only the function is ready to use. The `var` has the placeholder value `undefined`. The `let` is in the TDZ; note the error message says "before initialization", not "is not defined", which proves the binding exists.

### Example 2: Function expression traps

```javascript
try {
  sayHello();
} catch (error) {
  console.log(error.name, "-", error.message); // "TypeError - sayHello is not a function"
}

try {
  sayBye();
} catch (error) {
  console.log(error.name, "-", error.message); // "ReferenceError - Cannot access 'sayBye' before initialization"
}

var sayHello = function () {
  return "Hello";
};

const sayBye = () => "Bye";
```

**Explanation:** only the variable is hoisted, not the function assigned to it. With `var`, the variable is `undefined`, and calling `undefined` throws a `TypeError`. With `const`, the variable is in the TDZ, so a `ReferenceError` is thrown.

### Example 3: Classic puzzle: shadowing plus hoisting

```javascript
var price = 100;

function getPrice() {
  console.log(price); // ?
  var price = 50;
  return price;
}

console.log(getPrice());
```

**Expected output**

```text
undefined
50
```

**Explanation:** inside `getPrice`, the local `var price` is hoisted to the top of the **function** and initialized to `undefined`. It **shadows** the global `price`, so the first `console.log` sees the local, still-undefined variable, not the global `100`. Many candidates incorrectly answer `100`.

### Example 4: The same puzzle with `let`

```javascript
const discount = 0.1;

function applyDiscount(amount) {
  return amount * (1 - discount); // uses the outer discount
}

function applyDiscountBroken(amount) {
  const result = amount * (1 - discount); // ReferenceError: TDZ
  const discount = 0.2;
  return result;
}

console.log(applyDiscount(100)); // 90

try {
  applyDiscountBroken(100);
} catch (error) {
  console.log(error.message); // "Cannot access 'discount' before initialization"
}
```

**Explanation:** `applyDiscount` has no local `discount`, so the lookup finds the outer one. In `applyDiscountBroken`, the local `const discount` is hoisted to the top of the function scope and shadows the outer `discount` for the **entire** function body, including the lines before the declaration. Accessing it before initialization throws. This TDZ error is helpful: it surfaces the bug instead of silently using the wrong value.

### Example 5: Function declaration vs `var` of the same name

```javascript
console.log(typeof setup); // "function"

var setup = "configured";

function setup() {}

console.log(typeof setup); // "string"
```

**Explanation:** during creation, `setup` is bound to the function (the `var` declaration does not override it with `undefined`). During execution, the assignment `setup = "configured"` replaces the function with a string. Code like this is confusing and should be avoided.

### Example 6: Classes are hoisted but in the TDZ

```javascript
try {
  const user = new User("Ada");
} catch (error) {
  console.log(error.name); // "ReferenceError"
}

class User {
  constructor(name) {
    this.name = name;
  }
}

console.log(new User("Ada").name); // "Ada"
```

**Explanation:** unlike function declarations, class declarations cannot be used before they are defined.

## 5. Real-World Use Cases

- **Code organization:** some teams put the "main" function at the top of a file and helper function declarations below it, relying on function hoisting for readability.
- **Debugging `undefined`:** a variable read before assignment in legacy `var` code often explains mysterious `undefined` values.
- **Mutual recursion:** two function declarations can call each other regardless of their order.
- **Module imports:** imports are hoisted and linked before module code runs, so import statements can technically appear anywhere at the top level (convention puts them at the top).

## 6. Common Interview Follow-Up Questions

**Q: Are `let` and `const` hoisted?**
A: Yes, they are registered in their scope during creation, but they are not initialized. Accessing them before their declaration throws a `ReferenceError` because of the TDZ.

**Q: Why does calling a `var` function expression early throw a `TypeError` instead of a `ReferenceError`?**
A: The variable exists and holds `undefined`, and calling `undefined` is a type error.

**Q: Does hoisting physically move code to the top?**
A: No. It is a mental model for the creation phase, in which declarations are registered before execution.

**Q: Are functions declared inside blocks hoisted?**
A: In strict mode, they are hoisted to the top of the block. In sloppy mode, legacy browser rules (Annex B) add extra behavior. Avoid function declarations in blocks.

## 7. Common Mistakes and Best Practices

- **Mistake:** relying on `var` hoisting and reading variables before assignment.
- **Mistake:** assuming an outer variable is used before a same-named local declaration appears.
- **Mistake:** using a function expression before it is assigned.
- **Best practice:** declare variables before using them; use `const`/`let` so mistakes throw early.
- **Best practice:** enable the ESLint rule `no-use-before-define`.

## 8. Key Takeaways

- Hoisting = declarations are registered during the creation phase.
- Function declarations are fully available before their line.
- `var` is available as `undefined`; `let`, `const`, and `class` are in the TDZ.
- Function expressions follow the hoisting rules of their variable.
- Local declarations shadow outer variables for the entire scope, even before the declaration line.

## References

- [MDN: Hoisting (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Hoisting)
- [MDN: var — hoisting](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/var#hoisting)
- [MDN: let — temporal dead zone](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let#temporal_dead_zone_tdz)
- [JavaScript.info: The old "var"](https://javascript.info/var)
