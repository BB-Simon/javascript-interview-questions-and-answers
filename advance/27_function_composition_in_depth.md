# Question 27: Function Composition in Depth

## 1. Interview Question

Go beyond `compose` and `pipe`: explain the algebraic laws of composition, point-free style, composing functions of different arities with currying, composing async and effectful functions (Kleisli composition), and how composition appears in middleware and reducers. What are the costs and limits?

## 2. Short Interview Answer

Composition builds a new function by chaining functions: `compose(f, g)(x) = f(g(x))`. It obeys two **laws**: **associativity** (`compose(f, compose(g, h))` equals `compose(compose(f, g), h)`), so grouping does not matter and pipelines can be split and reused; and **identity** (`compose(f, id)` equals `f`, where `id = x => x`), so an empty pipeline is valid. Composition requires **matching types** (each output feeds the next input) and works best with **unary, data-last, curried** functions. **Point-free style** defines functions by composition without naming arguments; it is concise but can hurt readability and debugging. When steps return wrapped values (promises, `Result`/`Either`, arrays), plain composition no longer fits; **Kleisli composition** composes functions of type `a → M<b>` by chaining (`then`, `flatMap`, `chain`): async pipelines are Kleisli composition over promises. Composition also underlies **middleware** (functions that wrap a `next` function, as in Redux and Koa), **reducer composition**, **transducers**, and **higher-order components**. Costs: harder stack traces, intermediate allocations, and overly clever abstractions.

## 3. Detailed Explanation

### The laws

```mermaid
flowchart LR
    subgraph Assoc["Associativity"]
        A1["compose(f, compose(g, h))"] <--> A2["compose(compose(f, g), h)"]
        A2 <--> A3["x ↦ f(g(h(x)))"]
    end
    subgraph Ident["Identity"]
        I1["compose(f, id)"] <--> I2["f"]
        I3["compose(id, f)"] <--> I2
    end

    classDef law fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef res fill:#bbf7d0,stroke:#15803d,color:#000
    class A1,A2,I1,I3 law
    class A3,I2 res
```

**Reading the diagram:** however you group a chain of compositions, the resulting function is the same; composing with the identity function changes nothing. These laws make refactoring pipelines safe.

### Kinds of composition

| Kind | Function shape | Combinator |
|---|---|---|
| Plain | `a → b` | `compose`/`pipe` |
| Async (Kleisli over Promise) | `a → Promise<b>` | `.then` / `pipeAsync` |
| Result/Either (Kleisli) | `a → Result<b>` | `chain`/`flatMap` |
| Array (Kleisli over arrays) | `a → b[]` | `flatMap` |
| Middleware | `next → handler` | `compose` over wrappers |
| Predicates | `a → boolean` | `and`, `or`, `not` |
| Reducers | `(state, action) → state` | `combineReducers`, `reduceReducers` |

### Currying for composition

Functions with several parameters must be turned into unary functions to fit a pipeline. Put **configuration first and data last**: `filter(predicate)(data)`, `map(fn)(data)`, `prop("name")(user)`.

## 4. Code Examples

### Example 1: Verifying composition laws

```javascript
const compose2 = (f, g) => (x) => f(g(x));
const id = (x) => x;

const f = (n) => n + 1;
const g = (n) => n * 2;
const h = (n) => n - 3;

const left = compose2(f, compose2(g, h));
const right = compose2(compose2(f, g), h);
const inputs = [-5, 0, 7, 42];

console.log(inputs.every((x) => left(x) === right(x)));                  // true (associativity)
console.log(inputs.every((x) => compose2(f, id)(x) === f(x)));            // true (right identity)
console.log(inputs.every((x) => compose2(id, f)(x) === f(x)));            // true (left identity)

const pipe = (...fns) => (x) => fns.reduce((acc, fn) => fn(acc), x);
console.log(pipe()(99)); // 99 (empty pipeline is the identity)
```

**Explanation:** because composition is associative with an identity element, functions form a **monoid** under composition, which is why `reduce` over an array of functions works and why an empty pipeline is well-defined.

### Example 2: Curried, data-last helpers and point-free style

```javascript
const curry = (fn) => {
  const curried = (...args) =>
    args.length >= fn.length ? fn(...args) : (...more) => curried(...args, ...more);
  return curried;
};

const pipe = (...fns) => (x) => fns.reduce((acc, fn) => fn(acc), x);
const map = curry((fn, list) => list.map(fn));
const filter = curry((predicate, list) => list.filter(predicate));
const prop = curry((key, obj) => obj[key]);
const propEq = curry((key, value, obj) => obj[key] === value);
const sum = (list) => list.reduce((a, b) => a + b, 0);

// Point-free: no mention of the data argument
const totalPaid = pipe(filter(propEq("status", "paid")), map(prop("amount")), sum);

const invoices = [
  { status: "paid", amount: 120 },
  { status: "open", amount: 80 },
  { status: "paid", amount: 30 },
];
console.log(totalPaid(invoices)); // 150

// Equivalent "pointed" version, often clearer for teams:
const totalPaidPointed = (list) =>
  list.filter((i) => i.status === "paid").reduce((s, i) => s + i.amount, 0);
console.log(totalPaidPointed(invoices)); // 150
```

**Explanation:** point-free code reads well when the building blocks have clear names, but chains of anonymous combinators quickly become cryptic. Many teams use pointed style for application code and point-free for small utilities.

### Example 3: Kleisli composition for async and Result-returning steps

```javascript
// Async Kleisli composition: each step returns a Promise
const pipeAsync = (...fns) => (x) => fns.reduce((p, fn) => p.then(fn), Promise.resolve(x));

const fetchUser = async (id) => ({ id, teamId: 3 });
const fetchTeam = async (user) => ({ ...user, team: { id: user.teamId, name: "Core" } });
const describe = (u) => `${u.id} is in ${u.team.name}`;

console.log(await pipeAsync(fetchUser, fetchTeam, describe)(7)); // "7 is in Core"

// Result Kleisli composition: each step returns { ok, value } or { ok: false, error }
const Ok = (value) => ({ ok: true, value });
const Err = (error) => ({ ok: false, error });
const pipeResult = (...fns) => (x) =>
  fns.reduce((result, fn) => (result.ok ? fn(result.value) : result), Ok(x));

const parseNumber = (s) => (Number.isFinite(Number(s)) ? Ok(Number(s)) : Err(`"${s}" is not a number`));
const positive = (n) => (n > 0 ? Ok(n) : Err(`${n} is not positive`));
const halve = (n) => Ok(n / 2);

const parsePositiveHalf = pipeResult(parseNumber, positive, halve);
console.log(parsePositiveHalf("10"));  // { ok: true, value: 5 }
console.log(parsePositiveHalf("-4"));  // { ok: false, error: '-4 is not positive' }
console.log(parsePositiveHalf("abc")); // { ok: false, error: '"abc" is not a number' }
```

**Explanation:** plain `pipe` would pass a Promise or Result object into the next function. Kleisli composition "unwraps" between steps and short-circuits on failure. The next questions cover functors, monads, and `Either` in detail.

### Example 4: Middleware as composition of wrappers

```javascript
// Redux-style middleware: store => next => action
const compose = (...fns) => fns.reduce((f, g) => (...args) => f(g(...args)), (x) => x);

function applyMiddleware(baseDispatch, store, ...middlewares) {
  const chain = middlewares.map((mw) => mw(store));
  return compose(...chain)(baseDispatch);
}

const log = [];
const logger = (store) => (next) => (action) => {
  log.push(`before ${action.type}`);
  const result = next(action);
  log.push(`after ${action.type}`);
  return result;
};
const thunk = (store) => (next) => (action) =>
  typeof action === "function" ? action(store.dispatch) : next(action);

const state = { count: 0 };
const store = {};
const baseDispatch = (action) => {
  if (action.type === "inc") state.count++;
  return action;
};
store.dispatch = applyMiddleware(baseDispatch, store, thunk, logger);

store.dispatch({ type: "inc" });
store.dispatch((dispatch) => dispatch({ type: "inc" }));
console.log(state.count, log); // 2 ['before inc', 'after inc', 'before inc', 'after inc']
```

**Explanation:** each middleware wraps `next`; composing them produces one dispatch function where each layer can act before and after the next. This is exactly how Redux's `applyMiddleware` is built.

### Example 5: Composing predicates and validators

```javascript
const and = (...preds) => (x) => preds.every((p) => p(x));
const or = (...preds) => (x) => preds.some((p) => p(x));
const not = (pred) => (x) => !pred(x);

const isAdult = (u) => u.age >= 18;
const isAdmin = (u) => u.role === "admin";
const isBanned = (u) => u.banned;

const canAccessDashboard = and(or(isAdult, isAdmin), not(isBanned));

console.log(canAccessDashboard({ age: 20, role: "user", banned: false })); // true
console.log(canAccessDashboard({ age: 15, role: "admin", banned: false })); // true
console.log(canAccessDashboard({ age: 30, role: "user", banned: true }));  // false
```

**Explanation:** small named predicates combine into readable business rules. Each part is testable separately, and rules can be configured from data.

## 5. Real-World Use Cases

- **Redux/Koa/Express:** middleware composition.
- **Validation libraries:** composing validators (Zod refinements, Yup tests).
- **RxJS:** `pipe(operator1, operator2)` composes stream operators.
- **Data pipelines:** reusable curried transforms.
- **Authorization:** predicate combinators for permissions.

## 6. Common Interview Follow-Up Questions

**Q: Why does associativity matter?**
A: It lets you split pipelines into reusable sub-pipelines and regroup them without changing behavior.

**Q: What is Kleisli composition?**
A: Composition of functions that return wrapped values (`a → M<b>`), chaining with the wrapper's `flatMap`/`then`.

**Q: What are the downsides of point-free style?**
A: Reduced readability, harder debugging (anonymous frames in stack traces), and errors from argument order or arity mismatches.

**Q: How does Redux `compose` relate to `pipe`?**
A: It composes right to left; middleware order in `applyMiddleware` therefore determines which layer is outermost.

## 7. Common Mistakes and Best Practices

- **Mistake:** composing functions with mismatched types or arities.
- **Mistake:** passing promises/results into plain pipes.
- **Mistake:** clever point-free chains nobody can debug.
- **Best practice:** curry with data last; name intermediate pipelines.
- **Best practice:** use `tap` for debugging and Kleisli helpers for wrapped values.

## 8. Key Takeaways

- Composition is associative with identity: functions form a monoid.
- Curried, unary, data-last functions compose cleanly.
- Point-free style is concise but should not sacrifice clarity.
- Kleisli composition chains effectful functions (Promise, Result).
- Middleware, reducers, and validators are composition in practice.

## References

- [Professor Frisby's Mostly Adequate Guide: Coding by Composing](https://mostly-adequate.gitbook.io/mostly-adequate-guide/ch05)
- [Redux: compose](https://redux.js.org/api/compose)
- [Redux: Middleware](https://redux.js.org/understanding/history-and-design/middleware)
- [Ramda documentation](https://ramdajs.com/docs/)
- [RxJS: pipe and operators](https://rxjs.dev/guide/operators)
