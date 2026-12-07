# Question 03: Lexical Scope, Block Scope, and Function Scope

## 1. Interview Question

What is the difference between block scope and function scope in JavaScript? How do `var`, `let`, `const`, and function declarations behave in each, and what is the "classic loop with `setTimeout`" problem?

## 2. Short Interview Answer

JavaScript uses **lexical scope**: the visibility of a variable is determined by where it is written in the code. **Function scope** means a variable is visible throughout the entire function where it is declared; `var` is function-scoped, so a `var` inside an `if` or `for` block "leaks" out of that block into the surrounding function. **Block scope** means a variable is visible only inside the nearest `{ }` block; `let`, `const`, and `class` are block-scoped. In `for` loops, `let` creates a **new binding for each iteration**, while `var` has one shared binding. That is why `for (var i...) setTimeout(() => console.log(i))` logs the final value repeatedly, but `let` logs each value. Prefer block scope (`const`/`let`) to keep variables in the smallest possible scope.

## 3. Detailed Explanation

### The three main scope types

| Scope | Created by | Variables scoped here |
|---|---|---|
| Global scope | The script | Top-level declarations |
| Module scope | Each ES module | Top-level declarations of the module |
| Function scope | Each function call | `var`, parameters, and everything else declared directly in the function |
| Block scope | `{ }`, `if`, `for`, `while`, `switch`, `try/catch` | `let`, `const`, `class` |

### Visual comparison

```mermaid
flowchart TB
    subgraph Func["function process() — function scope"]
        V["var total (visible in the WHOLE function)"]
        subgraph Block["if (...) { } — block scope"]
            L["let discount (visible only in this block)"]
            C["const rate (visible only in this block)"]
            V2["var note (hoisted to the FUNCTION scope)"]
        end
        After["After the block:<br/>total ✅ note ✅<br/>discount ❌ rate ❌"]
    end

    classDef fn fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef blk fill:#bbf7d0,stroke:#15803d,color:#000
    classDef leak fill:#fecaca,stroke:#b91c1c,color:#000
    class V,After fn
    class L,C blk
    class V2 leak
```

**Reading the diagram:** `let` and `const` (green) stay inside their block. A `var` declared inside the block (red) belongs to the whole function, so it is still visible after the block ends.

### Function declarations in blocks

In strict mode (and modules), function declarations inside blocks are **block-scoped**. In sloppy mode, browsers have legacy "Annex B" behavior where they can also leak out. To avoid inconsistencies, prefer function expressions (`const fn = () => {}`) inside blocks.

### Why the loop example behaves differently

- `for (var i = 0; ...)`: there is **one** `i` in the function (or global) scope. All callbacks reference the same `i`, which is `3` by the time they run.
- `for (let i = 0; ...)`: the specification creates a **new environment for each iteration** and copies the current value into it. Each callback closes over a different `i`.

## 4. Code Examples

### Example 1: `var` leaks out of blocks

```javascript
function checkout(isMember) {
  if (isMember) {
    var discountVar = 0.1;
    let discountLet = 0.1;
  }

  console.log(discountVar);        // 0.1 (or undefined if isMember is false)
  console.log(typeof discountLet); // "undefined" (not visible outside the block)
}

checkout(true);
checkout(false);
```

**Expected output**

```text
0.1
undefined
undefined
undefined
```

**Explanation:** `discountVar` is hoisted to the function scope, so it exists outside the `if` block. When `isMember` is `false`, it exists but was never assigned, so it is `undefined`. `discountLet` exists only inside the `if` block.

### Example 2: The classic loop question

```javascript
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(`var i: ${i}`), 0);
}

for (let j = 0; j < 3; j++) {
  setTimeout(() => console.log(`let j: ${j}`), 0);
}
```

**Expected output**

```text
var i: 3
var i: 3
var i: 3
let j: 0
let j: 1
let j: 2
```

**Explanation**

1. The loops finish synchronously before any timer callback runs.
2. With `var`, all three callbacks close over the **same** `i`, which ended at `3` (the value that made the loop condition false).
3. With `let`, each iteration has its own `j`, so each callback logs the value from its iteration.

**Pre-ES2015 fix (useful to recognize in old code):** an IIFE creates a new function scope per iteration:

```javascript
for (var k = 0; k < 3; k++) {
  ((captured) => {
    setTimeout(() => console.log(`IIFE k: ${captured}`), 0);
  })(k);
}
// IIFE k: 0, IIFE k: 1, IIFE k: 2
```

### Example 3: Block scope keeps temporary variables contained

```javascript
function parseRecords(lines) {
  const records = [];

  for (const line of lines) {
    const [name, ageText] = line.split(",");
    const age = Number(ageText);
    if (Number.isNaN(age)) continue;
    records.push({ name, age });
  }

  // name, ageText, age do not exist here: no accidental reuse
  return records;
}

console.log(parseRecords(["Ada,36", "Bob,x", "Cy,41"]));
// [{ name: 'Ada', age: 36 }, { name: 'Cy', age: 41 }]
```

**Explanation:** each loop iteration has its own `name`, `ageText`, and `age`. They cannot leak into later code or be accidentally reused, which prevents bugs in long functions.

### Example 4: Blocks in `switch` statements

```javascript
function area(shape) {
  switch (shape.kind) {
    case "square": {
      const size = shape.size;
      return size * size;
    }
    case "rect": {
      const size = shape.width * shape.height; // same name, different block
      return size;
    }
    default:
      return 0;
  }
}

console.log(area({ kind: "square", size: 3 }));            // 9
console.log(area({ kind: "rect", width: 2, height: 5 }));  // 10
```

**Explanation:** a `switch` body is a single block. Without the extra braces, the two `const size` declarations would conflict (`SyntaxError: Identifier 'size' has already been declared`).

### Example 5: Plain blocks to limit scope

```javascript
const report = [];

{
  const tempTotal = [1, 2, 3].reduce((a, b) => a + b, 0);
  report.push(`Total: ${tempTotal}`);
}

console.log(report);            // ['Total: 6']
console.log(typeof tempTotal);  // "undefined"
```

**Explanation:** a standalone block creates a scope for temporary variables. This is uncommon in everyday code (extracting a function is usually clearer), but it demonstrates that any `{ }` can create a scope for `let`/`const`.

## 5. Real-World Use Cases

- **Event handlers in loops:** attaching listeners to a list of buttons with `for (const button of buttons)` safely captures each button.
- **Async loops:** `for (let attempt = 1; attempt <= 3; attempt++)` with `await` or timers captures the correct attempt number in logs.
- **Readability in large functions:** block-scoped temporaries prevent name collisions.
- **Legacy code migration:** replacing `var` with `let`/`const` often exposes hidden bugs where variables were reused across blocks.

## 6. Common Interview Follow-Up Questions

**Q: What will `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))` print, and how do you fix it?**
A: `3, 3, 3`. Fix with `let`, an IIFE, or by passing `i` as an argument (`setTimeout(console.log, 0, i)`).

**Q: Is a `try...catch` error variable block-scoped?**
A: Yes. The `catch (error)` parameter exists only inside the `catch` block.

**Q: Are function parameters function-scoped or block-scoped?**
A: Function-scoped: they are visible throughout the function body.

**Q: Does `const` in a `for...of` loop work even though the variable changes every iteration?**
A: Yes. Each iteration creates a new binding, and that binding is never reassigned within its iteration.

## 7. Common Mistakes and Best Practices

- **Mistake:** using `var` inside loops with asynchronous callbacks.
- **Mistake:** declaring the same variable name in different `case` clauses without braces.
- **Mistake:** assuming `if` blocks contain `var` declarations.
- **Best practice:** `const` by default, `let` when needed, never `var` in new code.
- **Best practice:** declare variables in the narrowest scope that works.

## 8. Key Takeaways

- Scope is lexical: determined by where code is written.
- `var` is function-scoped; `let`, `const`, and `class` are block-scoped.
- `let` in a `for` loop creates a new binding per iteration.
- The `var` + `setTimeout` loop prints the final value because all callbacks share one variable.
- Keep variables in the smallest possible scope.

## References

- [MDN: Scope (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Scope)
- [MDN: block statement](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/block)
- [MDN: let — scoping rules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let)
- [JavaScript.info: The old "var"](https://javascript.info/var)
