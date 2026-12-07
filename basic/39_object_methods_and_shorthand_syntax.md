# Question 39: Object Methods and Shorthand Syntax

## 1. Interview Question

What is a method in JavaScript? How do you define methods in objects, and how does `this` work inside a method at a basic level? What are shorthand properties and methods?

## 2. Short Interview Answer

A **method** is a function stored as a property of an object. Modern syntax uses **method shorthand**: `const cart = { total() { ... } };` instead of `total: function () { ... }`. **Shorthand properties** let you write `{ name, age }` instead of `{ name: name, age: age }` when a variable has the same name as the key. Inside a method called as `object.method()`, `this` refers to the object **before the dot**, so methods can read and update the object's data. The value of `this` depends on **how** the function is called, not where it is defined, so if you extract a method (`const fn = obj.method; fn();`), `this` is lost. Arrow functions do not have their own `this` and should not be used as methods that need `this`.

## 3. Detailed Explanation

### Defining methods

```javascript
const calculator = {
  // Method shorthand (ES2015, preferred)
  add(a, b) {
    return a + b;
  },

  // Function expression as a property (older style)
  subtract: function (a, b) {
    return a - b;
  },

  // Arrow function as a property (no own `this`: avoid if `this` is needed)
  multiply: (a, b) => a * b,
};
```

### Shorthand property names

```javascript
const name = "Ada";
const role = "admin";

const user = { name, role }; // same as { name: name, role: role }
```

### Computed property names

```javascript
const key = "status";
const obj = { [key]: "active", [`${key}Code`]: 200 };
// { status: 'active', statusCode: 200 }
```

### `this` in methods (basic rule)

When you call `object.method()`, JavaScript sets `this` inside the method to `object`.

```mermaid
flowchart LR
    A["cart.getTotal()"] --> B["Object before the dot: cart"]
    B --> C["Inside getTotal: this === cart"]
    D["const fn = cart.getTotal; fn()"] --> E["No object before the call"]
    E --> F["this is undefined (strict mode)<br/>→ TypeError when reading this.items"]

    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    classDef bad fill:#fecaca,stroke:#b91c1c,color:#000
    class C ok
    class F bad
```

The full set of `this` rules (default, implicit, explicit, and `new` binding) is covered at the intermediate level. At the basic level, remember: **`this` is decided by the call site**.

## 4. Code Examples

### Example 1: A method using `this`

```javascript
const cart = {
  items: [
    { name: "Book", price: 12 },
    { name: "Pen", price: 3 },
  ],
  getTotal() {
    return this.items.reduce((sum, item) => sum + item.price, 0);
  },
  addItem(name, price) {
    this.items.push({ name, price });
    return this; // returning `this` allows method chaining
  },
};

console.log(cart.getTotal()); // 15
cart.addItem("Notebook", 5).addItem("Eraser", 1);
console.log(cart.getTotal()); // 21
```

**Explanation**

- `cart.getTotal()` sets `this` to `cart`, so `this.items` is the cart's array.
- The arrow callback inside `reduce` uses `this` from `getTotal` (lexical `this`), but it only uses its own parameters here.
- `addItem` uses shorthand properties (`{ name, price }`) and returns `this`, allowing chained calls.

### Example 2: Losing `this` when extracting a method

```javascript
"use strict";

const counter = {
  count: 0,
  increment() {
    this.count += 1;
    return this.count;
  },
};

console.log(counter.increment()); // 1

const increment = counter.increment; // copy the function, not the object
try {
  increment(); // called without an object
} catch (error) {
  console.log(error.message); // "Cannot read properties of undefined (reading 'count')"
}

const bound = counter.increment.bind(counter); // fix: bind `this`
console.log(bound()); // 2
```

**Explanation:** the function itself does not "belong" to `counter`. When called as plain `increment()`, there is no object before the dot, so `this` is `undefined` in strict mode. `bind` creates a new function with `this` permanently set. The same problem appears when passing methods as callbacks: `setTimeout(counter.increment, 100)`.

**Common fix for callbacks:** wrap the call in an arrow function: `setTimeout(() => counter.increment(), 100)`.

### Example 3: Arrow functions as methods

```javascript
const account = {
  owner: "Ada",
  describeArrow: () => `Owner: ${typeof this === "object" ? this?.owner : "no this"}`,
  describe() {
    return `Owner: ${this.owner}`;
  },
};

console.log(account.describe());      // "Owner: Ada"
console.log(account.describeArrow()); // "Owner: no this" in an ES module ("Owner: undefined" in CommonJS)
```

**Explanation:** the arrow function does not get `this` from `account`. It uses `this` from the surrounding module (`undefined` in ES modules, `module.exports` in CommonJS). Object literals do not create a `this` context. Use method shorthand for methods.

### Example 4: Shorthand and computed properties in practice

```javascript
function buildQuery(filterName, filterValue, page = 1) {
  return {
    [filterName]: filterValue, // computed key
    page,                      // shorthand
    describe() {               // method shorthand
      return `${filterName}=${filterValue}, page ${this.page}`;
    },
  };
}

const query = buildQuery("status", "active", 2);
console.log(query.status);     // "active"
console.log(query.describe()); // "status=active, page 2"
```

**Explanation:** these three syntax features make object creation concise and expressive. They are used constantly in modern code, especially in React state updates and API helpers.

## 5. Real-World Use Cases

- **Service objects:** `const userService = { async findById(id) { ... }, async create(data) { ... } };`.
- **Fluent APIs:** query builders and test assertions that return `this` for chaining (`query.where(...).orderBy(...)`).
- **Event handlers:** passing methods as callbacks requires `bind` or arrow wrappers.
- **React state:** `setForm({ ...form, [name]: value })` uses computed property names.
- **Configuration objects with behavior:** `{ validate(value) { ... }, message: "..." }`.

## 6. Common Interview Follow-Up Questions

**Q: What is the value of `this` in a method?**
A: The object before the dot at the call site. It is determined at call time.

**Q: Why does `setTimeout(obj.method, 0)` lose `this`?**
A: `setTimeout` receives only the function and later calls it without an object. Use `obj.method.bind(obj)` or `() => obj.method()`.

**Q: Are method shorthand and `key: function () {}` identical?**
A: Almost. Method shorthand cannot be used as a constructor (`new obj.method()` throws), and it can use `super` inside object literals. For everyday use they behave the same.

## 7. Common Mistakes and Best Practices

- **Mistake:** arrow functions as methods that need `this`.
- **Mistake:** passing methods as callbacks without binding.
- **Mistake:** assuming `this` refers to where the function was written.
- **Best practice:** use method shorthand for methods and arrows for callbacks inside methods.
- **Best practice:** use shorthand properties to reduce repetition.

## 8. Key Takeaways

- A method is a function stored as an object property.
- Use method shorthand (`name() {}`) and shorthand properties (`{ name }`).
- `this` in a method is the object before the dot at call time.
- Extracting a method loses `this`; use `bind` or an arrow wrapper.
- Arrow functions do not have their own `this`.

## References

- [MDN: Method definitions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Method_definitions)
- [MDN: Object initializer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Object_initializer)
- [JavaScript.info: Object methods, "this"](https://javascript.info/object-methods)
