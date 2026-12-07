# Question 09: `var` vs `let` vs `const`

## 1. Interview Question

What are the differences between `var`, `let`, and `const`? When should you use each one?

## 2. Short Interview Answer

`var` is **function-scoped**, can be redeclared, and is hoisted and initialized to `undefined`, so you can read it before its declaration without an error. `let` and `const` (ES2015) are **block-scoped** (limited to the nearest `{ }`), cannot be redeclared in the same scope, and are hoisted but not initialized: accessing them before the declaration throws a `ReferenceError` (the "Temporal Dead Zone"). `let` can be reassigned; `const` cannot. But `const` does **not** make objects immutable: you can still change the contents of an object or array declared with `const`. Best practice: use `const` by default, `let` when you need to reassign, and avoid `var` in modern code.

## 3. Detailed Explanation

### Comparison table

| Feature | `var` | `let` | `const` |
|---|---|---|---|
| Scope | Function | Block | Block |
| Redeclare in same scope | Yes | No (`SyntaxError`) | No (`SyntaxError`) |
| Reassign | Yes | Yes | No (`TypeError`) |
| Must be initialized at declaration | No | No | Yes |
| Access before declaration | `undefined` | `ReferenceError` | `ReferenceError` |
| Creates property on global object (top-level script) | Yes (`window.x`) | No | No |

### What "scope" means

**Scope** is the region of code where a variable can be accessed.

- **Function scope (`var`):** the variable is visible everywhere inside the function where it is declared, even outside the `if` or `for` block it was written in.
- **Block scope (`let`, `const`):** the variable is visible only inside the nearest pair of curly braces `{ }`, such as an `if` block, loop body, or plain block.

### Hoisting in one sentence

All three are "hoisted" (registered when the scope is created), but `var` is initialized to `undefined` immediately, while `let` and `const` stay uninitialized until the declaration line runs. The period before that line is called the **Temporal Dead Zone (TDZ)**. Both topics are covered in depth in the intermediate section.

### `const` means "constant binding", not "constant value"

`const` prevents **reassigning the variable** (pointing the name at a different value). It does not freeze the value itself. If the value is an object or array, its contents can still change.

## 4. Code Examples

### Example 1: Block scope vs function scope

```javascript
function testScope() {
  if (true) {
    var functionScoped = "var";
    let blockScoped = "let";
    const alsoBlockScoped = "const";
  }

  console.log(functionScoped); // "var": visible in the whole function
  console.log(typeof blockScoped); // "undefined": not visible here
  // console.log(blockScoped); // would throw ReferenceError
}

testScope();
```

**Explanation**

- `var functionScoped` belongs to the whole `testScope` function, so it is visible after the `if` block ends.
- `let` and `const` belong only to the `if` block. Outside the block, they do not exist.
- `typeof blockScoped` returns `"undefined"` because `typeof` on an undeclared name does not throw. Accessing `blockScoped` directly would throw `ReferenceError: blockScoped is not defined`.

### Example 2: Accessing before declaration

```javascript
console.log(a); // undefined
var a = 1;

try {
  console.log(b);
  let b = 2;
} catch (error) {
  console.log(error.name); // "ReferenceError"
}
```

**Explanation**

- `var a` is hoisted and initialized to `undefined` before any code runs, so reading it early gives `undefined`. This often hides bugs.
- `let b` is hoisted but uninitialized. Reading it before the declaration line throws `ReferenceError: Cannot access 'b' before initialization`.

### Example 3: `const` with objects and arrays

```javascript
const user = { name: "Ada" };
user.name = "Grace";      // allowed: changing a property
user.role = "admin";      // allowed: adding a property
console.log(user);        // { name: 'Grace', role: 'admin' }

const tags = ["js"];
tags.push("node");        // allowed: changing array contents
console.log(tags);        // ['js', 'node']

try {
  user = { name: "Linus" }; // not allowed: reassigning the binding
} catch (error) {
  console.log(error.name);  // "TypeError"
}
```

**Explanation:** `const` locks the **variable binding**, not the object. The error message is `TypeError: Assignment to constant variable.` To make the object itself read-only (one level deep), use `Object.freeze(user)`.

### Example 4: The classic loop problem

```javascript
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log("var:", i), 0);
}

for (let j = 0; j < 3; j++) {
  setTimeout(() => console.log("let:", j), 0);
}
```

**Expected output**

```text
var: 3
var: 3
var: 3
let: 0
let: 1
let: 2
```

**Explanation**

- With `var`, there is **one** `i` for the whole function (or script). The timers run after the loop finishes, when `i` is already `3`.
- With `let`, each loop iteration gets a **new** `j` binding. Each callback remembers its own `j`.
- This is one of the most frequently asked interview questions. It also relates to **closures** (intermediate level).

## 5. Real-World Use Cases

- **Configuration and imports:** `const API_URL = "...";`, `const express = require("express");`. These should never be reassigned.
- **Counters and accumulators:** `let retries = 0;` inside retry logic.
- **Loops with async callbacks:** `let` in `for` loops gives each iteration its own variable, avoiding the classic bug.
- **Legacy code maintenance:** recognizing `var` behavior helps debug older codebases.

## 6. Common Interview Follow-Up Questions

**Q: Is `const` faster than `let`?**
A: Not meaningfully. Choose based on intent: `const` tells readers the binding never changes.

**Q: How do you make an object truly immutable?**
A: `Object.freeze()` makes it shallowly immutable. For nested objects, freeze each level recursively or use immutable data patterns.

**Q: Why does `var` at the top level create a `window` property?**
A: Top-level `var` declarations in classic scripts become properties of the global object. `let` and `const` are stored in a separate declarative environment and do not.

**Q: Can you declare `const` without a value?**
A: No. `const x;` is a `SyntaxError` because a constant must be initialized.

## 7. Common Mistakes and Best Practices

- **Mistake:** thinking `const` makes objects immutable.
- **Mistake:** using `var` in loops with asynchronous callbacks.
- **Mistake:** redeclaring `var` variables accidentally in large functions.
- **Best practice:** `const` by default, `let` when reassignment is required, no `var`.
- **Best practice:** declare variables in the smallest scope possible.

## 8. Key Takeaways

- `var` is function-scoped; `let` and `const` are block-scoped.
- `var` reads as `undefined` before its declaration; `let`/`const` throw (TDZ).
- `const` prevents reassignment, not mutation.
- `let` in a `for` loop creates a new binding per iteration.
- Use `const` by default, `let` when needed, and avoid `var`.

## References

- [MDN: let](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let)
- [MDN: const](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/const)
- [MDN: var](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/var)
- [JavaScript.info: The old "var"](https://javascript.info/var)
