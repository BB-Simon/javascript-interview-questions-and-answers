# Question 02: Lexical Environment and the Scope Chain

## 1. Interview Question

What is a lexical environment, and how does the scope chain work when JavaScript looks up a variable?

## 2. Short Interview Answer

A **lexical environment** is the internal structure JavaScript uses to store the variables of a scope. It has two parts: an **environment record** (a table of names and their values) and a **reference to the outer lexical environment**, the scope in which the current code was written. Every function, block, module, and the global code has its own lexical environment. When code uses a variable, the engine first looks in the current environment; if the name is not there, it follows the outer reference to the parent environment, and so on up to the global environment. This linked series of environments is the **scope chain**. If the name is not found anywhere, a `ReferenceError` is thrown (or, in sloppy mode, an assignment creates a global). Because the outer reference is fixed by **where code is written**, this is called **lexical (static) scoping**.

## 3. Detailed Explanation

### Anatomy of a lexical environment

```text
Lexical Environment
├── Environment Record   →  { name: value, ... }
└── Outer reference      →  parent Lexical Environment (or null for global)
```

New lexical environments are created for:

- The **global** code (once).
- Each **module**.
- Each **function call**.
- Each **block** (`{ }`, `if`, `for`, `try`, `switch`) that contains `let`, `const`, `class`, or function declarations.
- Each `catch` clause (for the error parameter).

### The scope chain lookup algorithm

1. Look up the name in the **current** environment record.
2. If found → use it.
3. If not → move to the **outer** environment and repeat.
4. If you reach the global environment and still have not found it:
   - **Reading** → `ReferenceError: x is not defined`.
   - **Assigning** in strict mode → `ReferenceError`. In sloppy mode → creates a global variable (a bug source).

The lookup always goes **outward**, never inward. A parent scope cannot see variables declared inside a child scope.

### Visual: nested scopes and lookup

```mermaid
flowchart BT
    subgraph G["Global Environment"]
        g1["appName = 'Shop'"]
        g2["createCart = function"]
    end

    subgraph F["createCart() Function Environment"]
        f1["currency = 'USD'"]
        f2["items = []"]
        f3["addItem = function"]
    end

    subgraph B["addItem() Function Environment"]
        b1["item (parameter)"]
        b2["label = ..."]
    end

    B -- "outer reference" --> F
    F -- "outer reference" --> G
    G -- "outer reference" --> N(["null"])

    L["Lookup of 'appName' inside addItem:<br/>1. addItem env: not found<br/>2. createCart env: not found<br/>3. Global env: FOUND → 'Shop'"]
    L -.-> B

    classDef global fill:#fde68a,stroke:#b45309,color:#000
    classDef fn fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef inner fill:#bbf7d0,stroke:#15803d,color:#000
    classDef note fill:#f3f4f6,stroke:#6b7280,color:#000
    class g1,g2 global
    class f1,f2,f3 fn
    class b1,b2 inner
    class L note
```

**Reading the diagram:** each box is a lexical environment. Arrows show **outer references**, which form the scope chain. A lookup starts in the innermost environment (green) and walks outward (blue, then yellow) until it finds the name or reaches `null`.

### Lexical (static) vs dynamic scoping

- **Lexical scoping (JavaScript):** the outer reference is set by where the function is **defined** in the source code.
- **Dynamic scoping (some other languages, like Bash):** variables would be looked up in the **caller's** scope.

JavaScript's `this` is the main thing that feels "dynamic": it depends on how a function is called. But variable lookup is always lexical.

### Why it matters for closures

When a function is created, it stores a hidden reference (called `[[Environment]]` in the spec) to the lexical environment where it was created. When the function is later called, its new environment's outer reference is set to that saved environment. This is exactly how **closures** work: the inner function keeps access to the outer variables even after the outer function returned.

## 4. Code Examples

### Example 1: Walking the scope chain

```javascript
const appName = "Shop";

function createCart() {
  const currency = "USD";
  const items = [];

  function addItem(item) {
    const label = `${appName}: ${item.name} (${item.price} ${currency})`;
    items.push(item);
    return label;
  }

  return addItem;
}

const addItem = createCart();
console.log(addItem({ name: "Book", price: 12 }));
// "Shop: Book (12 USD)"
```

**Explanation**

- `item` and `label` are found in `addItem`'s own environment.
- `currency` and `items` are found one level out, in `createCart`'s environment.
- `appName` is found two levels out, in the global environment.
- Even though `createCart` has already returned, `addItem` still reaches `currency` and `items` through its saved outer reference (a closure).

### Example 2: Lookups go outward, never inward

```javascript
function outer() {
  const outerValue = "outer";

  function inner() {
    const innerValue = "inner";
    return `${outerValue} can be read from inner`;
  }

  console.log(inner());
  console.log(typeof innerValue); // "undefined": outer cannot see inner's variables
}

outer();
```

**Explanation:** `inner` can read `outerValue` (outward lookup), but `outer` cannot read `innerValue`. `typeof` returns `"undefined"` for the undeclared name instead of throwing.

### Example 3: Block environments

```javascript
const status = "global";

if (true) {
  const status = "block";
  console.log(status); // "block": found in the block environment first
}

console.log(status); // "global"

for (let i = 0; i < 2; i++) {
  // each iteration gets its own block environment containing `i`
}
console.log(typeof i); // "undefined"
```

**Explanation:** the `if` block creates its own lexical environment containing a separate `status`. Lookup inside the block finds the inner one first (this is **shadowing**). After the block, the global `status` is visible again.

### Example 4: Lexical, not dynamic

```javascript
const theme = "light";

function getTheme() {
  return theme;
}

function renderDarkPage() {
  const theme = "dark";
  return getTheme(); // the caller's `theme` is irrelevant
}

console.log(renderDarkPage()); // "light"
```

**Explanation:** `getTheme`'s outer reference is the global environment, where it was written. The `theme` in `renderDarkPage` is not part of `getTheme`'s scope chain. If you need the dark theme, pass it as an argument.

### Example 5: Accidental globals and how strict mode helps

```javascript
"use strict";

function updateTotal() {
  try {
    total = 100; // no declaration anywhere on the scope chain
  } catch (error) {
    console.log(error.name); // "ReferenceError"
  }
}

updateTotal();
```

**Explanation:** the lookup for `total` walks to the global environment and fails. In strict mode (and in all ES modules), this throws; in sloppy mode it would silently create a global variable.

## 5. Real-World Use Cases

- **Module design:** module-level variables are private to the module but visible to every function inside it through the scope chain.
- **React components:** event handlers defined inside a component read props and state from the component function's environment.
- **Configuration injection:** factory functions capture configuration (`createApiClient(baseUrl)`) so inner methods can use it without passing it around.
- **Debugging "undefined" values:** knowing the lookup order helps you find which variable a name actually refers to when names are reused.
- **Performance:** deep lookups are well optimized by engines, so readability should drive structure, not lookup depth.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between scope and a lexical environment?**
A: Scope is the conceptual region where a name is visible; a lexical environment is the runtime structure (record + outer reference) that implements it.

**Q: Can an inner function modify variables from an outer scope?**
A: Yes, if they are `let` or `var` (not `const`). The inner function accesses the same binding, not a copy.

**Q: Does each `if` block create a new environment?**
A: Conceptually, a block environment is created for blocks containing block-scoped declarations. Engines optimize away empty ones.

**Q: Why is JavaScript called lexically scoped if `this` is dynamic?**
A: Variable lookup is lexical. `this` is a separate binding decided by the call site (except in arrow functions, where it is also lexical).

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting a function to see variables from the place where it is called.
- **Mistake:** relying on outer variables when a parameter would be clearer and more testable.
- **Mistake:** reusing the same variable name at several levels, making lookups confusing.
- **Best practice:** keep scopes small and prefer passing data explicitly.
- **Best practice:** use strict mode/modules so failed lookups throw instead of creating globals.

## 8. Key Takeaways

- A lexical environment = environment record + outer reference.
- Lookups start in the current environment and walk outward along the scope chain.
- The outer reference is fixed by where code is written (lexical scoping).
- Functions remember the environment where they were created, which enables closures.
- Failed lookups throw `ReferenceError` (or create globals in sloppy-mode assignments).

## References

- [ECMAScript: Environment Records](https://tc39.es/ecma262/#sec-environment-records)
- [MDN: Closures (lexical scoping)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures#lexical_scoping)
- [MDN: Scope (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Scope)
- [JavaScript.info: Variable scope, closure](https://javascript.info/closure)
