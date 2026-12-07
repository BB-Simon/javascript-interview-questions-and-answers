# Question 29: Arrow Functions

## 1. Interview Question

What are arrow functions, and how are they different from regular functions? When should you not use an arrow function?

## 2. Short Interview Answer

Arrow functions (ES2015) are a shorter syntax for function expressions: `(a, b) => a + b`. With a single expression body, the value is returned automatically (implicit return). Besides syntax, they behave differently from regular functions: they **do not have their own `this`** (they use `this` from the surrounding code), they have no `arguments` object, they **cannot be used as constructors** with `new`, and they have no `prototype` property. This makes them ideal for callbacks, array methods, and short helpers. Avoid them for **object methods** that need `this` to refer to the object, for prototype methods, for constructors, and for DOM event handlers that rely on `this` being the element.

## 3. Detailed Explanation

### Syntax variations

```javascript
const noParams = () => "no parameters";
const oneParam = (x) => x * 2;          // parentheses optional with one parameter: x => x * 2
const twoParams = (a, b) => a + b;
const blockBody = (a, b) => {
  const sum = a + b;
  return sum;                           // block body needs an explicit return
};
const returnObject = (name) => ({ name }); // wrap object literals in parentheses
```

### Key differences from regular functions

| Feature | Regular function | Arrow function |
|---|---|---|
| Own `this` | Yes: depends on how it is called | No: uses `this` from the surrounding scope (lexical `this`) |
| `arguments` object | Yes | No (use rest parameters `...args`) |
| Use with `new` | Yes (declarations/expressions) | No: `TypeError` |
| `prototype` property | Yes | No |
| Hoisting | Declarations are hoisted | Like any expression: only the variable |
| Implicit return | No | Yes, for expression bodies |
| Can be a generator | Yes (`function*`) | No |

### What "lexical `this`" means (introduction)

In a regular function, `this` is decided **when the function is called** (for example, `obj.method()` sets `this` to `obj`). An arrow function does not create its own `this`; it simply uses the `this` value of the code where the arrow was **written**. This fixes a very common bug with callbacks inside methods. The full rules of `this` are covered at the intermediate level.

## 4. Code Examples

### Example 1: Concise callbacks

```javascript
const products = [
  { name: "Laptop", price: 1200 },
  { name: "Mouse", price: 25 },
  { name: "Monitor", price: 300 },
];

const affordableNames = products
  .filter((product) => product.price < 500)
  .map((product) => product.name);

console.log(affordableNames); // ['Mouse', 'Monitor']
```

**Explanation:** arrow functions keep array pipelines short and readable. Each callback is a single expression, so the result is returned implicitly.

### Example 2: Lexical `this` solves the callback problem

```javascript
const timer = {
  seconds: 0,
  startRegular() {
    // A regular function callback gets its own `this` (undefined in strict mode)
    [1, 2].forEach(function () {
      console.log(this?.seconds); // undefined
    });
  },
  startArrow() {
    // The arrow uses `this` from startArrow, which is `timer`
    [1, 2].forEach(() => {
      this.seconds += 1;
    });
    console.log(this.seconds); // 2
  },
};

timer.startRegular();
timer.startArrow();
```

**Explanation**

- Inside `startRegular`, the regular callback is called by `forEach` without a receiver, so `this` is `undefined` (in strict mode or a module) or the global object (sloppy mode). Either way it is not `timer`, so `this?.seconds` logs `undefined` twice.
- Inside `startArrow`, the arrow function inherits `this` from `startArrow`, which was called as `timer.startArrow()`, so `this` is `timer`.

Before arrow functions, developers wrote `const self = this;` or used `.bind(this)` to achieve the same result.

### Example 3: Do not use arrows as object methods

```javascript
const counter = {
  count: 10,
  incrementArrow: () => {
    // `this` here is NOT counter. It comes from the outer (module/global) scope.
    return typeof this;
  },
  increment() {
    this.count += 1;
    return this.count;
  },
};

console.log(counter.increment());     // 11
console.log(counter.incrementArrow()); // "undefined" in an ES module, "object" in a CommonJS module
```

**Explanation:** the arrow function is defined inside an object literal, but object literals do **not** create a `this` scope. The arrow takes `this` from the surrounding module or global code, not from `counter`. Use method shorthand (`increment() { ... }`) for methods. (In a CommonJS module, top-level `this` is `module.exports`, an object; in an ES module it is `undefined`.)

### Example 4: No `arguments`, no `new`

```javascript
const sumAll = (...numbers) => numbers.reduce((total, n) => total + n, 0);
console.log(sumAll(1, 2, 3)); // 6

const Person = (name) => {
  this.name = name;
};

try {
  new Person("Ada");
} catch (error) {
  console.log(error.message); // "Person is not a constructor"
}
```

**Explanation**

- Arrow functions have no `arguments` object. Use rest parameters (`...numbers`), which give you a real array.
- Arrow functions cannot be called with `new`. Use a `class` or a regular function for constructors.

### Example 5: DOM event handlers

```javascript
// Assume: <button id="save">Save</button>
const button = document.querySelector("#save");

button.addEventListener("click", function () {
  this.disabled = true; // `this` is the button
});

button.addEventListener("click", (event) => {
  event.currentTarget.disabled = true; // arrow: use event.currentTarget instead of this
});
```

**Explanation:** with a regular function, the browser sets `this` to the element the listener is attached to. With an arrow function, `this` comes from the outer scope, so use `event.currentTarget` instead. Using `event.currentTarget` is clearer in both cases.

## 5. Real-World Use Cases

- **Array transformations:** `map`, `filter`, `reduce`, and `sort` callbacks.
- **Promises:** `fetch(url).then((res) => res.json())`.
- **React components and hooks:** `const Button = ({ label }) => <button>{label}</button>;` and `useEffect(() => { ... }, [])`.
- **Class fields for event handlers:** `handleClick = () => { this.setState(...) }` keeps `this` bound to the instance.
- **Express middleware and routes:** `app.get("/health", (req, res) => res.send("ok"));`

## 6. Common Interview Follow-Up Questions

**Q: Can you change `this` in an arrow function with `call`, `apply`, or `bind`?**
A: No. Arrow functions ignore the `this` argument passed to these methods; their `this` is fixed lexically.

**Q: Why does `() => { name: "Ada" }` return `undefined`?**
A: The braces are parsed as a function body. Wrap the object in parentheses: `() => ({ name: "Ada" })`.

**Q: Are arrow functions hoisted?**
A: No. They are expressions assigned to variables, so the same TDZ rules as `let`/`const` apply.

**Q: Should I always use arrow functions?**
A: No. Use them for callbacks and short functions; use regular functions or method shorthand for methods, constructors, and generators.

## 7. Common Mistakes and Best Practices

- **Mistake:** arrow functions as object methods or prototype methods that use `this`.
- **Mistake:** forgetting parentheses around returned object literals.
- **Mistake:** forgetting `return` in a block body.
- **Best practice:** use arrows for callbacks and functional pipelines.
- **Best practice:** use method shorthand for object and class methods.

## 8. Key Takeaways

- Arrow functions are compact function expressions with implicit returns.
- They use `this` from the surrounding scope and have no `arguments`.
- They cannot be constructors and have no `prototype`.
- Great for callbacks; avoid for methods that rely on `this`.

## References

- [MDN: Arrow function expressions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions)
- [JavaScript.info: Arrow functions, the basics](https://javascript.info/arrow-functions-basics)
- [JavaScript.info: Arrow functions revisited](https://javascript.info/arrow-functions)
