# Question 28: Function Composition

## 1. Interview Question

What is function composition? Implement `compose` and `pipe`, explain the difference between them, and show how composition is used to build data pipelines.

## 2. Short Interview Answer

Function composition is **combining two or more functions so the output of one becomes the input of the next**, producing a new function. Mathematically, `compose(f, g)(x)` equals `f(g(x))`. Two helpers are common: **`compose`** applies functions **right to left** (like math notation), and **`pipe`** applies them **left to right** (like reading order, and like the Unix `|` pipe). Both can be implemented in one line with `reduce` or `reduceRight`. Composition works best with **small, pure, single-argument (unary) functions**; currying helps turn multi-argument functions into unary ones. It lets you build complex transformations from simple, testable pieces, and it underpins middleware chains, data pipelines, and higher-order components.

## 3. Detailed Explanation

### `compose` vs `pipe`

```javascript
const compose = (...fns) => (input) => fns.reduceRight((value, fn) => fn(value), input);
const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);

// compose(f, g, h)(x) === f(g(h(x)))   right to left
// pipe(f, g, h)(x)    === h(g(f(x)))   left to right
```

### Visual: data flowing through a pipeline

```mermaid
flowchart LR
    In(["Input:<br/>'  Hello World  '"]) --> F1["trim<br/>→ 'Hello World'"]
    F1 --> F2["toLowerCase<br/>→ 'hello world'"]
    F2 --> F3["split(' ')<br/>→ ['hello', 'world']"]
    F3 --> F4["join('-')<br/>→ 'hello-world'"]
    F4 --> Out(["Output:<br/>'hello-world'"])

    P["pipe(trim, toLowerCase, splitWords, joinWithDash)<br/>reads left → right"] -.-> F1
    C["compose(joinWithDash, splitWords, toLowerCase, trim)<br/>reads right → left (same result)"] -.-> F4

    classDef io fill:#fde68a,stroke:#b45309,color:#000
    classDef fn fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef note fill:#f3f4f6,stroke:#6b7280,color:#000
    class In,Out io
    class F1,F2,F3,F4 fn
    class P,C note
```

**Reading the diagram:** each blue box is a small pure function. Data (yellow) flows through them in order. `pipe` lists functions in execution order; `compose` lists them in mathematical order. Both produce the same result.

### Requirements for good composition

1. **Unary functions:** each step takes one input and returns one output. Use currying or partial application to pre-configure extra arguments.
2. **Matching types:** each function's output type must match the next function's input type.
3. **Purity:** steps without side effects can be reordered, tested, and reused safely.
4. **Data-last parameters:** put the data argument last so configured functions fit into pipelines (`filterBy(predicate)(items)`).

### Async composition

When steps return promises, use an async-aware pipe: `(...fns) => (input) => fns.reduce((promise, fn) => promise.then(fn), Promise.resolve(input))`.

### Point-free style

Composition enables "point-free" code, which defines functions without mentioning their arguments: `const slugify = pipe(trim, toLower, ...)`. It is concise, but overusing it hurts readability and debuggability.

## 4. Code Examples

### Example 1: Implementing and comparing `compose` and `pipe`

```javascript
const compose = (...fns) => (input) => fns.reduceRight((value, fn) => fn(value), input);
const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);

const add2 = (n) => n + 2;
const double = (n) => n * 2;
const square = (n) => n * n;

console.log(pipe(add2, double, square)(3));    // ((3 + 2) * 2)^2 = 100
console.log(compose(add2, double, square)(3)); // (3^2 * 2) + 2 = 20
console.log(compose(square, double, add2)(3)); // 100 (same as the pipe above)
```

**Explanation:** `pipe` runs `add2`, then `double`, then `square`. `compose` with the same order runs them in reverse. Reversing the argument order makes them equivalent.

### Example 2: A real data pipeline with curried helpers

```javascript
const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);

const filter = (predicate) => (items) => items.filter(predicate);
const map = (transform) => (items) => items.map(transform);
const sortBy = (key) => (items) => items.toSorted((a, b) => b[key] - a[key]);
const take = (count) => (items) => items.slice(0, count);

const topActiveCustomers = pipe(
  filter((customer) => customer.active),
  sortBy("lifetimeValue"),
  take(2),
  map(({ name, lifetimeValue }) => `${name}: $${lifetimeValue}`)
);

const customers = [
  { name: "Ada", active: true, lifetimeValue: 5400 },
  { name: "Bob", active: false, lifetimeValue: 9000 },
  { name: "Cy", active: true, lifetimeValue: 7200 },
  { name: "Di", active: true, lifetimeValue: 1200 },
];

console.log(topActiveCustomers(customers)); // ['Cy: $7200', 'Ada: $5400']
```

**Explanation:** each helper is curried so it can be configured first and receive data last. The pipeline reads like a specification: "filter active, sort by lifetime value, take two, format". Each step is reusable and independently testable. `toSorted` avoids mutating the input.

### Example 3: Debugging a pipeline with a `tap` helper

```javascript
const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);
const tap = (label) => (value) => {
  console.log(`[${label}]`, value);
  return value; // pass the value through unchanged
};

const process = pipe(
  (s) => s.trim(),
  tap("after trim"),
  (s) => s.split(","),
  tap("after split"),
  (parts) => parts.map(Number)
);

console.log(process(" 1,2,3 "));
```

**Expected output**

```text
[after trim] 1,2,3
[after split] [ '1', '2', '3' ]
[ 1, 2, 3 ]
```

**Explanation:** `tap` performs a side effect (logging) and returns its input unchanged, letting you inspect intermediate values without breaking the chain. Remove it once debugging is done.

### Example 4: Async pipeline

```javascript
const pipeAsync = (...fns) => (input) =>
  fns.reduce((promise, fn) => promise.then(fn), Promise.resolve(input));

const fetchUser = async (id) => ({ id, name: "Ada", teamId: 7 });       // simulated API
const fetchTeam = async (user) => ({ ...user, team: { id: user.teamId, name: "Core" } });
const toProfile = (user) => `${user.name} (${user.team.name})`;          // sync step works too

pipeAsync(fetchUser, fetchTeam, toProfile)(1).then(console.log); // "Ada (Core)"
```

**Explanation:** each step receives the resolved value of the previous one. Because `.then` handles both sync and async return values, synchronous functions can be mixed in. An error in any step rejects the whole pipeline, so attach a `.catch` (or use `try/await`) at the end.

### Example 5: Composition of middleware-like handlers

```javascript
const composeMiddleware = (...middlewares) => (context) => {
  const dispatch = (index) => {
    const middleware = middlewares[index];
    if (!middleware) return context;
    return middleware(context, () => dispatch(index + 1));
  };
  return dispatch(0);
};

const logger = (ctx, next) => { ctx.log.push("logger start"); next(); ctx.log.push("logger end"); };
const auth = (ctx, next) => { ctx.log.push("auth"); if (ctx.user) next(); };
const handler = (ctx) => { ctx.log.push("handler"); };

const ctx = { user: "ada", log: [] };
composeMiddleware(logger, auth, handler)(ctx);
console.log(ctx.log); // ['logger start', 'auth', 'handler', 'logger end']
```

**Explanation:** this is the "onion" model used by Koa and Redux middleware: each middleware can run code before and after the rest of the chain by calling `next()`. `auth` can stop the chain by not calling `next`.

## 5. Real-World Use Cases

- **Data transformation:** ETL, reporting, and API response shaping pipelines.
- **Redux:** `compose` combines store enhancers; middleware uses the curried form `store => next => action`.
- **Middleware:** Express/Koa request pipelines.
- **React:** composing higher-order components (`compose(withRouter, withAuth)(Component)`).
- **Validation and sanitization:** chains of string normalizers and validators.
- **RxJS:** `observable.pipe(map(...), filter(...))` uses the same idea for streams.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between `compose` and `pipe`?**
A: Direction: `compose` applies functions right to left; `pipe` applies them left to right.

**Q: Why should composed functions be unary?**
A: Each function returns one value, which becomes the next function's single input. Use currying/partial application for extra parameters.

**Q: How do you handle errors in a composed pipeline?**
A: Let them propagate and handle at the end (`try...catch` or `.catch`), or use a functional `Result/Either` type (advanced topic).

**Q: What is the identity of composition?**
A: The identity function `x => x`; composing with it changes nothing. `pipe()` with no functions returns the input unchanged.

## 7. Common Mistakes and Best Practices

- **Mistake:** composing functions whose input/output types do not match.
- **Mistake:** overly long point-free chains that are hard to debug.
- **Mistake:** hidden side effects in pipeline steps.
- **Best practice:** keep steps small, pure, and well named.
- **Best practice:** use `tap` for debugging and handle errors at the end of the pipeline.

## 8. Key Takeaways

- Composition combines functions so each output feeds the next input.
- `compose` = right to left; `pipe` = left to right.
- Works best with small, pure, unary, data-last functions.
- Async pipelines chain promises with `.then`.
- Composition powers middleware, Redux, RxJS, and data pipelines.

## References

- [MDN: Array.prototype.reduce()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce)
- [Redux: compose](https://redux.js.org/api/compose)
- [Koa: Cascading middleware](https://koajs.com/#cascading)
- [Ramda documentation: pipe](https://ramdajs.com/docs/#pipe)
