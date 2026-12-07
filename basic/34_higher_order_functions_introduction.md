# Question 34: Higher-Order Functions (Introduction)

## 1. Interview Question

What is a higher-order function? Give examples of built-in higher-order functions and write a simple one yourself.

## 2. Short Interview Answer

A higher-order function is a function that **takes another function as an argument**, **returns a function**, or both. This is possible because JavaScript functions are first-class values. Built-in examples include `map`, `filter`, `reduce`, `forEach`, `sort`, `setTimeout`, and `addEventListener`. Higher-order functions let you separate **what** to do (the callback) from **how** to iterate or when to run (the higher-order function), which reduces duplication and makes code more reusable and declarative.

## 3. Detailed Explanation

### Two kinds of higher-order functions

1. **Functions that accept functions**: the caller supplies behavior.
   - `[1, 2, 3].map((n) => n * 2)`: `map` handles looping; you supply the transformation.
2. **Functions that return functions**: they create specialized functions.
   - `const double = createMultiplier(2);` returns a new function that multiplies by 2.

### Why they are useful

Without higher-order functions, you would write a new loop for every transformation:

```javascript
// Repeated loop logic
const doubled = [];
for (const n of numbers) doubled.push(n * 2);

const squared = [];
for (const n of numbers) squared.push(n * n);
```

With a higher-order function, the loop is written once (inside `map`), and only the changing part (the callback) is supplied:

```javascript
const doubled = numbers.map((n) => n * 2);
const squared = numbers.map((n) => n * n);
```

### Vocabulary

- **First-class functions:** the language treats functions as values. This is what makes higher-order functions possible.
- **Callback:** a function passed into a higher-order function.
- **Declarative code:** describes *what* result you want (`filter` active users) instead of *how* to compute it step by step (loops and indexes).

At the intermediate level you will see how returned functions remember variables (closures) and how higher-order functions support currying, composition, and memoization.

## 4. Code Examples

### Example 1: Built-in higher-order functions

```javascript
const users = [
  { name: "Ada", active: true, age: 36 },
  { name: "Bob", active: false, age: 25 },
  { name: "Cy", active: true, age: 41 },
];

const activeNames = users
  .filter((user) => user.active)
  .map((user) => user.name);

const totalAge = users.reduce((sum, user) => sum + user.age, 0);

console.log(activeNames); // ['Ada', 'Cy']
console.log(totalAge);    // 102
```

**Explanation:** `filter`, `map`, and `reduce` are higher-order functions because each takes a callback. The code reads like a description: "filter active users, then map to names".

### Example 2: Writing a function that accepts a function

```javascript
function repeat(times, action) {
  for (let i = 0; i < times; i++) {
    action(i);
  }
}

repeat(3, (i) => console.log(`Attempt ${i + 1}`));
```

**Expected output**

```text
Attempt 1
Attempt 2
Attempt 3
```

**Explanation:** `repeat` handles the counting; the caller decides what happens on each iteration by passing `action`.

### Example 3: Writing a function that returns a function

```javascript
function createMultiplier(factor) {
  return (number) => number * factor;
}

const double = createMultiplier(2);
const triple = createMultiplier(3);

console.log(double(5)); // 10
console.log(triple(5)); // 15
console.log([1, 2, 3].map(double)); // [2, 4, 6]
```

**Explanation**

- `createMultiplier(2)` returns a new function that multiplies its input by `2`.
- The returned function remembers `factor` even after `createMultiplier` has finished. This "remembering" is called a **closure** and is covered in depth at the intermediate level.
- Because `double` is a normal function, it can be passed directly to `map`.

### Example 4: A reusable validation helper

```javascript
function createValidator(rule, message) {
  return (value) => (rule(value) ? null : message);
}

const isRequired = createValidator(
  (value) => value.trim() !== "",
  "This field is required"
);
const isEmail = createValidator(
  (value) => value.includes("@"),
  "Enter a valid email"
);

const emailRules = [isRequired, isEmail];

function validate(value, rules) {
  return rules.map((rule) => rule(value)).filter((error) => error !== null);
}

console.log(validate("", emailRules));             // ['This field is required', 'Enter a valid email']
console.log(validate("ada", emailRules));          // ['Enter a valid email']
console.log(validate("ada@example.com", emailRules)); // []
```

**Explanation:** `createValidator` takes a function (`rule`) and returns a function (the validator), so it is higher-order in both ways. New validation rules can be created without rewriting the validation logic. (The `includes("@")` check is deliberately simple for the example; real email validation is more involved.)

### Example 5: Common mistake: calling instead of passing

```javascript
const logValue = (value) => console.log(value);

// Wrong: logValue("hi") runs now and returns undefined; setTimeout gets undefined
// setTimeout(logValue("hi"), 1000);

// Correct: pass a function that calls logValue later
setTimeout(() => logValue("hi"), 1000);
```

**Explanation:** adding parentheses calls the function immediately. Wrap it in an arrow function when you need to pass arguments.

## 5. Real-World Use Cases

- **Data transformation:** `map`/`filter`/`reduce` pipelines for API data, reports, and charts.
- **Express middleware factories:** `const requireRole = (role) => (req, res, next) => { ... };`
- **React:** passing event handlers as props (`onClick={handleClick}`), and higher-order components (`withAuth(Component)`).
- **Utilities:** `debounce(fn, 300)` and `throttle(fn, 100)` take a function and return a new one.
- **Retry wrappers:** `withRetry(fetchData, { attempts: 3 })`.

## 6. Common Interview Follow-Up Questions

**Q: Is `setTimeout` a higher-order function?**
A: Yes, because it takes a function as an argument.

**Q: What makes higher-order functions possible in JavaScript?**
A: Functions are first-class values: they can be passed, returned, and stored like any other value.

**Q: What is the benefit of higher-order functions?**
A: They abstract common patterns (looping, timing, error handling), reduce duplication, and make code more declarative and reusable.

## 7. Common Mistakes and Best Practices

- **Mistake:** calling the callback instead of passing it.
- **Mistake:** long, complex inline callbacks; extract them into named functions.
- **Mistake:** using `map` only for side effects (use `forEach` or `for...of` instead).
- **Best practice:** keep callbacks small and pure where possible (return values, avoid mutating outside state).

## 8. Key Takeaways

- A higher-order function accepts and/or returns functions.
- Built-ins: `map`, `filter`, `reduce`, `forEach`, `sort`, `setTimeout`, `addEventListener`.
- They separate "how" from "what", reducing duplicated loops.
- Returned functions can remember outer variables (closures, intermediate level).
- Pass function references; do not call them by accident.

## References

- [MDN: First-class Function (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/First-class_Function)
- [MDN: Array.prototype.map()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map)
- [Eloquent JavaScript: Higher-Order Functions](https://eloquentjavascript.net/05_higher_order.html)
