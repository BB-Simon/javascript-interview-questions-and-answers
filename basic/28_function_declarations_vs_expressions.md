# Question 28: Function Declarations vs Function Expressions

## 1. Interview Question

What is the difference between a function declaration and a function expression? How does hoisting affect each one?

## 2. Short Interview Answer

A **function declaration** starts with the `function` keyword as a statement: `function add(a, b) { ... }`. It is **hoisted completely**, so you can call it before the line where it is written. A **function expression** creates a function as part of an expression, usually assigned to a variable: `const add = function (a, b) { ... };`. Only the variable is hoisted, not the function. With `const`/`let`, calling it before the assignment throws a `ReferenceError`; with `var`, it throws a `TypeError` because the variable is `undefined`. Function expressions can be anonymous or **named**; a name improves stack traces and allows recursion. Arrow functions are a special, shorter kind of function expression.

## 3. Detailed Explanation

### Syntax comparison

```javascript
// Function declaration
function greet(name) {
  return `Hello, ${name}`;
}

// Function expression (anonymous)
const greetExpr = function (name) {
  return `Hello, ${name}`;
};

// Named function expression
const greetNamed = function greeting(name) {
  return `Hello, ${name}`;
};

// Arrow function expression
const greetArrow = (name) => `Hello, ${name}`;
```

### Hoisting difference

Before code runs, JavaScript registers declarations in the current scope:

| Form | What is hoisted | Calling before definition |
|---|---|---|
| `function f() {}` | Name **and** function body | Works |
| `var f = function () {}` | Variable `f` (as `undefined`) | `TypeError: f is not a function` |
| `let/const f = function () {}` | Variable `f` (uninitialized, TDZ) | `ReferenceError: Cannot access 'f' before initialization` |

### Other differences

| | Declaration | Expression |
|---|---|---|
| Requires a name | Yes | No (can be anonymous) |
| Can be used as a value inline | No | Yes (callbacks, IIFEs) |
| Can be conditionally defined | Avoid (behavior in blocks varies) | Yes, cleanly |
| Can be reassigned | Yes (it is like a `var` binding) | Not if declared with `const` |

### Named function expressions

The name of a named function expression is **only visible inside the function itself**. This is useful for:

- **Recursion** that does not depend on the outer variable name.
- **Debugging**: the name appears in stack traces. Modern engines also infer names for anonymous functions assigned to variables (`const f = function () {}` gets the name `"f"`), but not in every situation (for example, inline callbacks).

## 4. Code Examples

### Example 1: Hoisting in action

```javascript
console.log(add(2, 3)); // 5 (declaration is fully hoisted)

function add(a, b) {
  return a + b;
}

try {
  multiply(2, 3);
} catch (error) {
  console.log(error.name, "-", error.message);
  // "ReferenceError - Cannot access 'multiply' before initialization"
}

const multiply = function (a, b) {
  return a * b;
};

console.log(multiply(2, 3)); // 6
```

**Explanation**

- `add` is a declaration, so the whole function exists before any code runs.
- `multiply` is a `const` holding a function expression. The variable exists but is in the Temporal Dead Zone until its line executes, so the early call throws.

### Example 2: The `var` version

```javascript
try {
  subtract(5, 2);
} catch (error) {
  console.log(error.name, "-", error.message);
  // "TypeError - subtract is not a function"
}

var subtract = function (a, b) {
  return a - b;
};
```

**Explanation:** `var subtract` is hoisted and initialized to `undefined`. Calling `undefined(5, 2)` throws a `TypeError`, not a `ReferenceError`. This difference is a classic interview question.

### Example 3: Function expressions as values

```javascript
const operations = {
  add: function (a, b) { return a + b; },
  subtract: (a, b) => a - b,
};

const numbers = [3, 1, 2];
const sorted = [...numbers].sort(function (a, b) {
  return a - b;
});

console.log(operations.add(1, 2));      // 3
console.log(operations.subtract(5, 3)); // 2
console.log(sorted);                    // [1, 2, 3]
```

**Explanation:** expressions can appear anywhere a value is expected: as object properties, callbacks, and return values. Declarations cannot be written inline like this.

### Example 4: Named function expression for recursion

```javascript
const factorial = function fact(n) {
  return n <= 1 ? 1 : n * fact(n - 1);
};

console.log(factorial(5));        // 120
console.log(typeof fact);         // "undefined" (name only visible inside)
console.log(factorial.name);      // "fact"
```

**Explanation:** `fact` refers to the function itself from inside its body, even if the outer variable `factorial` is later reassigned. Outside the function, `fact` does not exist.

### Example 5: Conditional function creation

```javascript
const isProduction = false;

const log = isProduction
  ? () => {} // no-op in production
  : (message) => console.log(`[debug] ${message}`);

log("Server starting"); // "[debug] Server starting"
```

**Explanation:** function expressions make it easy to choose an implementation based on a condition. Declaring functions conditionally inside `if` blocks has had inconsistent behavior across engines historically and should be avoided.

## 5. Real-World Use Cases

- **Utility modules:** top-level function declarations for helpers (readable, hoisted, named in stack traces).
- **Callbacks:** function expressions and arrow functions passed to `map`, `addEventListener`, and Express middleware.
- **Configuration-based behavior:** choosing implementations at runtime (logger, storage adapter).
- **React components:** both styles are common: `function Button() {}` and `const Button = () => {}`.

## 6. Common Interview Follow-Up Questions

**Q: What error do you get when calling a `var` function expression before it is assigned?**
A: `TypeError: x is not a function`, because the variable is `undefined`.

**Q: Which style should I use?**
A: Both are fine. Many teams use declarations for top-level named functions and expressions (often arrows) for callbacks. Consistency within the codebase matters most.

**Q: Is an arrow function a function expression?**
A: Yes. It is a more compact function expression, with differences in `this`, `arguments`, and use as a constructor (covered in the next question).

## 7. Common Mistakes and Best Practices

- **Mistake:** calling a function expression before it is defined.
- **Mistake:** declaring functions inside `if` blocks.
- **Mistake:** relying heavily on hoisting, which makes code harder to follow.
- **Best practice:** define functions before using them, even declarations, unless your team prefers "main code first, helpers below".
- **Best practice:** use `const` for function expressions so they cannot be reassigned accidentally.

## 8. Key Takeaways

- Declarations are hoisted completely; expressions are not.
- A `var` expression called too early → `TypeError`; `let`/`const` → `ReferenceError`.
- Function expressions can be anonymous, named, or arrow functions, and can be used inline as values.
- Named function expressions are visible only inside themselves, which is useful for recursion and debugging.

## References

- [MDN: function declaration](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function)
- [MDN: function expression](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/function)
- [JavaScript.info: Function expressions](https://javascript.info/function-expressions)
