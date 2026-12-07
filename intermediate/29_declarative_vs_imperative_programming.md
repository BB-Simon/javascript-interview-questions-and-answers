# Question 29: Declarative vs Imperative Programming

## 1. Interview Question

What is the difference between declarative and imperative programming? Give JavaScript examples of each, and explain when each style is appropriate.

## 2. Short Interview Answer

**Imperative** code describes **how** to achieve a result, step by step: create a variable, loop with an index, check a condition, push into an array, update a counter. **Declarative** code describes **what** result you want and leaves the step-by-step details to an abstraction: `users.filter((u) => u.active).map((u) => u.email)`. Other declarative examples are SQL, HTML, CSS, regular expressions, and React's JSX, where you describe the desired UI and React figures out the DOM updates. Declarative code is usually shorter, more readable, and less error-prone (no off-by-one errors or forgotten updates). Imperative code gives more control, which can matter for performance-critical loops, early exits in complex algorithms, or low-level operations. Declarative abstractions are themselves implemented imperatively underneath.

## 3. Detailed Explanation

### Comparison

| Aspect | Imperative | Declarative |
|---|---|---|
| Focus | How (control flow) | What (desired result) |
| State | Explicit mutable variables | Hidden inside abstractions |
| Typical JS tools | `for`, `while`, `if`, index variables, `push` | `map`, `filter`, `reduce`, `find`, JSX, SQL, CSS |
| Readability | Requires tracing steps mentally | Reads like a description |
| Control/performance | Fine-grained | Depends on the abstraction |
| Bug risk | Off-by-one, forgotten mutations | Lower; mistakes in abstraction choice |

### Declarative examples across the stack

| Domain | Declarative | Imperative equivalent |
|---|---|---|
| Arrays | `items.filter(isValid)` | `for` loop with `push` |
| UI | `<button disabled={!isValid}>` (React) | `button.disabled = !isValid` after every change |
| Data | `SELECT name FROM users WHERE active` | Iterating rows and filtering manually |
| Styling | CSS rules | Setting `element.style` in code |
| Validation | Schema (`z.object({ email: z.string().email() })`) | `if` chains checking each field |

### React as declarative UI

In imperative DOM code, you must handle every transition: "if the list was empty and now has items, remove the empty message and add list elements". In React, you declare what the UI should look like **for any state**, and React computes the minimal DOM updates (reconciliation).

## 4. Code Examples

### Example 1: Same task, both styles

```javascript
const products = [
  { name: "Laptop", price: 1200, inStock: true },
  { name: "Mouse", price: 25, inStock: false },
  { name: "Monitor", price: 300, inStock: true },
];

// Imperative
const namesImperative = [];
for (let i = 0; i < products.length; i++) {
  if (products[i].inStock && products[i].price < 1000) {
    namesImperative.push(products[i].name.toUpperCase());
  }
}

// Declarative
const namesDeclarative = products
  .filter((product) => product.inStock && product.price < 1000)
  .map((product) => product.name.toUpperCase());

console.log(namesImperative);  // ['MONITOR']
console.log(namesDeclarative); // ['MONITOR']
```

**Explanation:** the imperative version manages an index, a result array, and the loop condition. The declarative version states the criteria and transformation; iteration details are hidden inside `filter` and `map`.

### Example 2: Declarative DOM rendering

```javascript
// Imperative: manually manage each change
function renderListImperative(container, items) {
  container.innerHTML = "";
  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No items";
    container.append(empty);
    return;
  }
  const list = document.createElement("ul");
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = item;
    list.append(li);
  }
  container.append(list);
}

// Declarative (React JSX): describe the UI for any state
// function ItemList({ items }) {
//   if (items.length === 0) return <p>No items</p>;
//   return (
//     <ul>
//       {items.map((item) => <li key={item}>{item}</li>)}
//     </ul>
//   );
// }
```

**Explanation:** the imperative function must clear and rebuild the DOM (or carefully patch it). The React component only describes the output; React decides how to update the DOM efficiently when `items` changes.

### Example 3: Declarative validation with a rules table

```javascript
const rules = {
  email: [(v) => v.includes("@") || "Email must contain @"],
  password: [
    (v) => v.length >= 8 || "Password must be at least 8 characters",
    (v) => /\d/.test(v) || "Password must contain a number",
  ],
};

const validate = (values) =>
  Object.fromEntries(
    Object.entries(rules)
      .map(([field, checks]) => [
        field,
        checks.map((check) => check(values[field] ?? "")).filter((r) => r !== true),
      ])
      .filter(([, errors]) => errors.length > 0)
  );

console.log(validate({ email: "ada@example.com", password: "short" }));
// { password: ['Password must be at least 8 characters', 'Password must contain a number'] }
```

**Explanation:** the rules are **data** describing what is valid. The `validate` function applies them generically. Adding a rule means adding data, not writing new control flow.

### Example 4: When imperative is the better choice

```javascript
function findFirstDuplicate(numbers) {
  const seen = new Set();
  for (const n of numbers) {
    if (seen.has(n)) return n; // early exit as soon as we know
    seen.add(n);
  }
  return null;
}

console.log(findFirstDuplicate([3, 1, 4, 1, 5, 9, 2, 6, 5])); // 1
```

**Explanation:** this algorithm needs state (`seen`) and an early exit. A loop is clear and efficient. A purely declarative version (for example, with `reduce`) would be harder to read and would process every element. Good code uses the style that communicates intent best.

### Example 5: Performance consideration

```javascript
const values = Array.from({ length: 1_000_000 }, (_, i) => i);

// Declarative: creates two intermediate arrays
const declarativeSum = values
  .filter((n) => n % 2 === 0)
  .map((n) => n * 2)
  .reduce((sum, n) => sum + n, 0);

// Imperative: one pass, no intermediate arrays
let imperativeSum = 0;
for (const n of values) {
  if (n % 2 === 0) imperativeSum += n * 2;
}

console.log(declarativeSum === imperativeSum); // true
```

**Explanation:** for very large datasets in hot paths, the single-pass loop avoids allocating intermediate arrays. For typical UI data sizes (hundreds or thousands of items), the difference is negligible, and readability should win. Profile before optimizing.

## 5. Real-World Use Cases

- **Frontend:** React/Vue/Svelte templates are declarative; imperative DOM code is used for low-level integrations (canvas, third-party widgets).
- **Backend:** ORMs and query builders (`prisma.user.findMany({ where: { active: true } })`) are declarative interfaces over SQL.
- **Configuration:** declarative infrastructure (Terraform, Kubernetes YAML) and build configs.
- **Business rules:** rule tables and schemas (Zod, Joi) instead of nested `if` chains.
- **Performance-critical code:** imperative loops in parsers, games, and numeric processing.

## 6. Common Interview Follow-Up Questions

**Q: Is declarative code always better?**
A: No. It is usually more readable, but imperative code can be clearer for algorithms with complex control flow and faster for hot paths.

**Q: Is React declarative or imperative?**
A: Declarative for UI description; refs and effects provide imperative escape hatches.

**Q: Is SQL declarative?**
A: Yes. You describe the data you want, and the database's query planner decides how to retrieve it.

**Q: How do declarative and functional programming relate?**
A: FP encourages declarative style (composition, `map`/`filter`), but declarative is broader (HTML, CSS, SQL are declarative but not functional programming languages).

## 7. Common Mistakes and Best Practices

- **Mistake:** forcing everything into `reduce`, creating unreadable "declarative" code.
- **Mistake:** using `map` for side effects.
- **Mistake:** premature optimization with imperative loops in non-critical code.
- **Best practice:** default to declarative for data transformations and UI.
- **Best practice:** switch to imperative where control flow or performance demands it, and keep it well encapsulated.

## 8. Key Takeaways

- Imperative = how (steps and state); declarative = what (desired result).
- Array methods, JSX, SQL, CSS, and schemas are declarative tools.
- Declarative code is usually shorter and less error-prone.
- Imperative code gives control for complex algorithms and hot paths.
- Choose the style that communicates intent most clearly.

## References

- [MDN: Array](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array)
- [React: Reacting to Input with State (declarative UI)](https://react.dev/learn/reacting-to-input-with-state)
- [Eloquent JavaScript: Higher-Order Functions](https://eloquentjavascript.net/05_higher_order.html)
