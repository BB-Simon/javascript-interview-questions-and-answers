# Question 13: Currying and Partial Application

## 1. Interview Question

What is currying? How is it different from partial application? Can you write a generic `curry` function and explain where these techniques are useful?

## 2. Short Interview Answer

**Currying** transforms a function that takes several arguments into a **chain of functions that each take one argument**: `add(a, b, c)` becomes `add(a)(b)(c)`. **Partial application** fixes **some** arguments of a function now and returns a function that takes the **rest** later: `const addTen = add.bind(null, 10)` or `partial(add, 10)`. Currying always produces unary (single-argument) steps until all arguments are collected; partial application can fix any number of arguments at once and returns a single function. Both rely on **closures** to remember the earlier arguments. They are useful for creating specialized, reusable functions (`withTax(0.2)`, `log("ERROR")`), configuring functions once and using them many times, and composing data pipelines where each step expects one input.

## 3. Detailed Explanation

### Side-by-side

```javascript
// Normal function
const volume = (l, w, h) => l * w * h;

// Curried version: one argument per call
const curriedVolume = (l) => (w) => (h) => l * w * h;
curriedVolume(2)(3)(4); // 24

// Partial application: fix some arguments, get a function for the rest
const volumeWithBase = (l, w) => (h) => volume(l, w, h);
const fixedBase = volumeWithBase(2, 3);
fixedBase(4); // 24
```

| | Currying | Partial application |
|---|---|---|
| Shape | `f(a)(b)(c)` | `f(a, b)` → `g(c)` |
| Arguments per step | Exactly one (strict definition) | Any number |
| Result | A chain of unary functions | One function for the remaining arguments |
| Built-in support | None (write a helper) | `Function.prototype.bind` |

In practice, many libraries (Lodash `_.curry`, Ramda `R.curry`) implement a **flexible** currying that accepts one or more arguments per call (`f(a, b)(c)`), blending the two ideas.

### How a generic `curry` works

1. Read the target function's expected argument count from `fn.length`.
2. Collect arguments across calls.
3. When enough arguments have been collected, call the original function.
4. Otherwise, return a new function that collects more.

Closures store the collected arguments at each step.

### Limitations

- `fn.length` does not count rest parameters or parameters after the first default, so curry helpers may not work with them; pass an explicit arity instead.
- Curried calls can hurt readability if overused, and stack traces become deeper.
- Order matters: put the arguments that change **least** often first (configuration first, data last). This is the "data-last" convention of functional libraries.

## 4. Code Examples

### Example 1: Manual currying for configuration

```javascript
const applyTax = (rate) => (price) => +(price * (1 + rate)).toFixed(2);

const withUkVat = applyTax(0.2);
const withGermanVat = applyTax(0.19);

console.log(withUkVat(100));        // 120
console.log(withGermanVat(100));    // 119
console.log([10, 20].map(withUkVat)); // [12, 24]
```

**Explanation:** `applyTax(0.2)` returns a function that remembers `rate = 0.2` through a closure. Because the configured function takes a single argument, it plugs directly into `map`.

### Example 2: A generic `curry` helper

```javascript
function curry(fn, arity = fn.length) {
  return function curried(...args) {
    if (args.length >= arity) {
      return fn.apply(this, args);
    }
    return (...moreArgs) => curried.apply(this, [...args, ...moreArgs]);
  };
}

const sendEmail = (from, to, subject) => `${from} → ${to}: ${subject}`;
const curriedSend = curry(sendEmail);

console.log(curriedSend("noreply@app.com")("ada@example.com")("Welcome"));
console.log(curriedSend("noreply@app.com", "bob@example.com")("Reset password"));
console.log(curriedSend("noreply@app.com", "cy@example.com", "Invoice"));
```

**Expected output**

```text
noreply@app.com → ada@example.com: Welcome
noreply@app.com → bob@example.com: Reset password
noreply@app.com → cy@example.com: Invoice
```

**Explanation:** `curried` collects arguments. If it has at least `arity` arguments (3 here), it calls the original. Otherwise it returns a function that merges the previous arguments with new ones and tries again. This flexible version accepts several arguments per call, like Lodash's `curry`.

### Example 3: Partial application with `bind` and a helper

```javascript
function log(level, scope, message) {
  return `[${level}] (${scope}) ${message}`;
}

const logError = log.bind(null, "ERROR");
const logAuthError = log.bind(null, "ERROR", "auth");

console.log(logError("db", "Connection lost"));   // "[ERROR] (db) Connection lost"
console.log(logAuthError("Invalid token"));      // "[ERROR] (auth) Invalid token"

const partial = (fn, ...presetArgs) => (...laterArgs) => fn(...presetArgs, ...laterArgs);
const logWarn = partial(log, "WARN");
console.log(logWarn("cache", "Miss rate high")); // "[WARN] (cache) Miss rate high"
```

**Explanation:** `bind` fixes leading arguments (we pass `null` for `this` because `log` does not use it). The `partial` helper does the same without involving `this`.

### Example 4: Data-last functions in pipelines

```javascript
const filterBy = (predicate) => (items) => items.filter(predicate);
const mapTo = (transform) => (items) => items.map(transform);
const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);

const getActiveEmails = pipe(
  filterBy((user) => user.active),
  mapTo((user) => user.email.toLowerCase())
);

const users = [
  { email: "ADA@EXAMPLE.COM", active: true },
  { email: "bob@example.com", active: false },
];

console.log(getActiveEmails(users)); // ['ada@example.com']
```

**Explanation:** each helper is curried so that configuration (the predicate or transform) comes first and data (`items`) comes last. This makes them composable with `pipe`, which passes the output of one function as the input of the next. Function composition is covered in its own question.

### Example 5: Event handlers with preset data

```javascript
const handleSelect = (category) => (event) => {
  console.log(`Selected ${category} via ${event.type}`);
};

// <button data-cat="books">Books</button>
// button.addEventListener("click", handleSelect("books"));
handleSelect("books")({ type: "click" }); // "Selected books via click"
```

**Explanation:** the outer call fixes the category; the returned function has the signature an event listener expects. React developers often write `onClick={() => select("books")}` for the same effect.

## 5. Real-World Use Cases

- **Configuration:** `createRequest(baseUrl)(endpoint)`, `withTax(rate)(price)`.
- **Logging:** `const logDb = createLogger("db")`.
- **Validation rules:** `minLength(8)(password)`, `matches(/@/)(email)`.
- **Redux middleware signature:** `store => next => action => { ... }` is a curried function.
- **Functional libraries:** Ramda and lodash/fp use curried, data-last functions for composition.
- **Event handlers:** factories that return handlers preloaded with IDs.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between currying and partial application?**
A: Currying turns an n-ary function into n unary functions; partial application fixes some arguments and returns a function for the remaining ones.

**Q: How does currying relate to closures?**
A: Each returned function closes over the arguments collected so far.

**Q: Why does argument order matter for currying?**
A: Arguments that change less (configuration) should come first, so you can create reusable specialized functions; data comes last for composition.

**Q: Implement `sum(1)(2)(3)() === 6` (infinite currying).**
A:

```javascript
const sum = (a) => (b) => (b === undefined ? a : sum(a + b));
console.log(sum(1)(2)(3)()); // 6
```

The function keeps returning new functions until it is called with no argument, then returns the total.

## 7. Common Mistakes and Best Practices

- **Mistake:** currying everything, which hurts readability for teammates unfamiliar with FP.
- **Mistake:** relying on `fn.length` with default or rest parameters.
- **Mistake:** wrong argument order, making partial application awkward.
- **Best practice:** use currying/partial application where it creates clear, reusable building blocks.
- **Best practice:** name specialized functions descriptively (`withUkVat`, `logAuthError`).

## 8. Key Takeaways

- Currying: `f(a, b, c)` → `f(a)(b)(c)`.
- Partial application: fix some arguments now, supply the rest later.
- Both rely on closures to remember earlier arguments.
- `bind` provides built-in partial application.
- Put configuration first and data last to enable composition.

## References

- [JavaScript.info: Currying](https://javascript.info/currying-partials)
- [MDN: Function.prototype.bind() — partially applied functions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind#partially_applied_functions)
- [Ramda documentation: curry](https://ramdajs.com/docs/#curry)
