# Question 26: Functional Programming Principles in JavaScript

## 1. Interview Question

What is functional programming (FP)? What are its core principles, and how do they apply to everyday JavaScript development?

## 2. Short Interview Answer

Functional programming is a style of building software by **composing pure functions**, **avoiding shared mutable state**, and **treating data as immutable**. Its core principles are: (1) **pure functions** (same input → same output, no side effects); (2) **immutability** (create new data instead of changing existing data); (3) **first-class and higher-order functions** (functions as values, passed and returned); (4) **function composition** (build complex behavior by combining small functions); (5) **declarative code** (describe *what* to compute with `map`/`filter`/`reduce` rather than *how* with manual loops); and (6) **isolating side effects** at the edges of the program. JavaScript is multi-paradigm, not purely functional, but these principles make code more predictable, testable, and easier to reason about. They are visible in React (pure components, immutable state updates), Redux (pure reducers), and data pipelines.

## 3. Detailed Explanation

### Core principles

| Principle | Meaning | JavaScript practice |
|---|---|---|
| Pure functions | Output depends only on input; no side effects | Pass dependencies as arguments; avoid globals |
| Immutability | Never modify existing data | Spread, `map`, `filter`, `toSorted`, `structuredClone`, `Object.freeze` |
| First-class functions | Functions are values | Callbacks, returning functions |
| Higher-order functions | Functions that take/return functions | `map`, `filter`, `reduce`, decorators |
| Composition | Combine small functions into bigger ones | `pipe`/`compose` helpers |
| Declarative style | Describe *what*, not *how* | Array methods instead of manual loops |
| Isolated side effects | Keep I/O at the edges | "Functional core, imperative shell" |
| Referential transparency | An expression can be replaced by its value | Follows from purity (advanced topic) |

### FP vs OOP: different emphasis

| | Object-oriented | Functional |
|---|---|---|
| Primary unit | Objects (data + behavior together) | Functions (data and behavior separate) |
| State | Encapsulated, often mutable | Immutable values passed through functions |
| Reuse | Inheritance, composition of objects | Composition of functions |
| Polymorphism | Methods on objects | Higher-order functions, data-driven dispatch |

Real JavaScript code usually mixes both: classes for stateful services, FP for data transformation and business rules.

### Benefits and trade-offs

**Benefits:** predictable behavior, easy unit testing, safe caching (memoization), fewer bugs from shared state, easier reasoning about concurrency.

**Trade-offs:** creating new objects instead of mutating can cost performance in hot paths with large data; heavy FP abstractions (point-free style, monads) can hurt readability for teams unfamiliar with them; JavaScript lacks built-in persistent data structures and tail-call optimization in most engines.

## 4. Code Examples

### Example 1: Imperative vs functional style

```javascript
const orders = [
  { id: 1, customer: "Ada", total: 120, status: "paid" },
  { id: 2, customer: "Bob", total: 40, status: "pending" },
  { id: 3, customer: "Ada", total: 80, status: "paid" },
];

// Imperative: step-by-step with mutation
const imperativeTotals = {};
for (let i = 0; i < orders.length; i++) {
  const order = orders[i];
  if (order.status === "paid") {
    if (!imperativeTotals[order.customer]) imperativeTotals[order.customer] = 0;
    imperativeTotals[order.customer] += order.total;
  }
}

// Functional: describe the transformation
const paidTotalsByCustomer = (list) =>
  list
    .filter((order) => order.status === "paid")
    .reduce(
      (totals, { customer, total }) => ({
        ...totals,
        [customer]: (totals[customer] ?? 0) + total,
      }),
      {}
    );

console.log(imperativeTotals);               // { Ada: 200 }
console.log(paidTotalsByCustomer(orders));   // { Ada: 200 }
```

**Explanation:** both produce the same result. The functional version is a pure function with no shared mutable variables: it can be tested by calling it with any list. The imperative version mixes iteration mechanics, filtering, and accumulation in one block.

### Example 2: Small pure functions composed together

```javascript
const pipe = (...fns) => (input) => fns.reduce((value, fn) => fn(value), input);

const trim = (s) => s.trim();
const toLower = (s) => s.toLowerCase();
const collapseSpaces = (s) => s.replace(/\s+/g, " ");
const toSlug = (s) => s.replaceAll(" ", "-");

const slugify = pipe(trim, toLower, collapseSpaces, toSlug);

console.log(slugify("  Functional   Programming In JS ")); // "functional-programming-in-js"
```

**Explanation:** each function does one thing and is trivially testable. `pipe` combines them left to right. Reordering, removing, or adding steps is easy. Function composition is covered in detail in its own question.

### Example 3: Immutable updates

```javascript
const state = {
  user: { name: "Ada", preferences: { theme: "light" } },
  todos: [{ id: 1, done: false }],
};

const toggleTodo = (currentState, id) => ({
  ...currentState,
  todos: currentState.todos.map((todo) =>
    todo.id === id ? { ...todo, done: !todo.done } : todo
  ),
});

const nextState = toggleTodo(state, 1);

console.log(state.todos[0].done);              // false (original untouched)
console.log(nextState.todos[0].done);          // true
console.log(nextState.user === state.user);    // true (unchanged parts are shared)
```

**Explanation:** only the changed path (`todos` and the toggled todo) is copied; unchanged parts (`user`) are reused by reference. This "structural sharing" keeps updates cheap and lets frameworks detect changes by comparing references.

### Example 4: Isolating side effects

```javascript
// Pure: decide WHAT should happen
function planReminders(users, now) {
  return users
    .filter((user) => user.trialEndsAt - now < 3 * 24 * 60 * 60 * 1000)
    .map((user) => ({ to: user.email, subject: "Your trial ends soon" }));
}

// Impure shell: DO it
async function sendReminders(db, mailer) {
  const users = await db.getTrialUsers();
  const emails = planReminders(users, Date.now());
  await Promise.all(emails.map((email) => mailer.send(email)));
  return emails.length;
}

const now = Date.parse("2025-01-10T00:00:00Z");
console.log(
  planReminders(
    [
      { email: "a@x.com", trialEndsAt: Date.parse("2025-01-11T00:00:00Z") },
      { email: "b@x.com", trialEndsAt: Date.parse("2025-02-01T00:00:00Z") },
    ],
    now
  )
);
// [{ to: 'a@x.com', subject: 'Your trial ends soon' }]
```

**Explanation:** the decision logic is pure and testable with fixed dates. The I/O (database, email) lives in a thin shell. Bugs in the rules can be caught with simple unit tests.

## 5. Real-World Use Cases

- **React:** components as pure functions of props/state; hooks for isolating effects; immutable state updates.
- **Redux:** pure reducers and selectors; middleware as composed functions.
- **Data processing:** ETL pipelines, analytics, and report generation with `map`/`filter`/`reduce`.
- **Validation:** composable validator functions.
- **Backend business logic:** pricing, permissions, and workflows as pure functions called by controllers.

## 6. Common Interview Follow-Up Questions

**Q: Is JavaScript a functional language?**
A: It is multi-paradigm. It supports FP well (first-class functions, closures, array methods) but also allows mutation and OOP.

**Q: What are the downsides of FP in JavaScript?**
A: Copying data can be expensive for large structures; deep abstraction can reduce readability; JavaScript lacks native persistent data structures.

**Q: How does FP improve testability?**
A: Pure functions need no setup or mocks; you only check outputs for given inputs.

**Q: What is the difference between declarative and imperative code?**
A: Declarative code describes the desired result; imperative code describes the steps to get it (covered in its own question).

## 7. Common Mistakes and Best Practices

- **Mistake:** "FP everywhere" with unreadable point-free chains.
- **Mistake:** mutating data inside `map` or `reduce` callbacks.
- **Mistake:** hidden side effects inside functions that look pure.
- **Best practice:** keep business logic pure; push I/O to the edges.
- **Best practice:** use clear names for small functions and compose them.
- **Best practice:** measure performance before optimizing away immutability.

## 8. Key Takeaways

- FP builds programs from pure functions, immutable data, and composition.
- Prefer declarative transformations over manual mutation-heavy loops.
- Isolate side effects at the boundaries of the program.
- FP improves predictability and testability; balance it with readability and performance.
- JavaScript mixes FP and OOP; use each where it fits.

## References

- [MDN: Functional programming (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Functional_programming)
- [Eloquent JavaScript: Higher-Order Functions](https://eloquentjavascript.net/05_higher_order.html)
- [Redux: Immutable update patterns](https://redux.js.org/usage/structuring-reducers/immutable-update-patterns)
- [React: Keeping Components Pure](https://react.dev/learn/keeping-components-pure)
