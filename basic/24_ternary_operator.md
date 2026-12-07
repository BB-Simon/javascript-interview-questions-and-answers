# Question 24: The Ternary (Conditional) Operator

## 1. Interview Question

What is the ternary operator in JavaScript? When should you use it instead of `if...else`, and when should you avoid it?

## 2. Short Interview Answer

The ternary (conditional) operator `condition ? valueIfTrue : valueIfFalse` is the only JavaScript operator with three operands. It evaluates the condition for truthiness and returns one of two values. Because it is an **expression** (it produces a value), it can be used where statements are not allowed: in variable assignments, function arguments, template literals, return statements, and JSX. Use it for short, simple choices between two values. Avoid nesting ternaries or using them for side effects; an `if` statement, a lookup object, or a small function is more readable in those cases.

## 3. Detailed Explanation

### Syntax

```text
condition ? expressionIfTruthy : expressionIfFalsy
```

1. `condition` is evaluated and converted to a boolean (truthy/falsy rules).
2. If truthy, only `expressionIfTruthy` is evaluated and returned.
3. Otherwise, only `expressionIfFalsy` is evaluated and returned.

Only one branch runs; the other is never evaluated.

### Ternary vs `if...else`

| Aspect | Ternary | `if...else` |
|---|---|---|
| Kind | Expression (returns a value) | Statement (performs actions) |
| Use in template literals / JSX | Yes | No |
| Multiple steps per branch | Awkward | Natural |
| Best for | Choosing between two values | Control flow, side effects, complex logic |

### Associativity (nesting)

The ternary is right-associative: `a ? b : c ? d : e` is read as `a ? b : (c ? d : e)`. Nested ternaries quickly become unreadable.

## 4. Code Examples

### Example 1: Basic usage

```javascript
const age = 20;
const status = age >= 18 ? "adult" : "minor";
console.log(status); // "adult"

const itemCount = 1;
console.log(`You have ${itemCount} ${itemCount === 1 ? "item" : "items"}.`);
// "You have 1 item."
```

**Explanation:** the ternary chooses a value directly. In the template literal, it picks the correct singular or plural word, which would be impossible with an `if` statement inside `${}`.

### Example 2: Replacing a simple `if...else`

```javascript
function getShippingCost(orderTotal) {
  // Verbose version
  // let cost;
  // if (orderTotal >= 50) {
  //   cost = 0;
  // } else {
  //   cost = 4.99;
  // }
  // return cost;

  return orderTotal >= 50 ? 0 : 4.99;
}

console.log(getShippingCost(75)); // 0
console.log(getShippingCost(20)); // 4.99
```

**Explanation:** a single choice between two values is the ideal use case. The ternary version is shorter and lets us avoid a mutable `let` variable.

### Example 3: Nested ternaries and better alternatives

```javascript
const score = 85;

// Hard to read
const gradeNested =
  score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : "F";

// Clearer: a function with early returns
function getGrade(value) {
  if (value >= 90) return "A";
  if (value >= 80) return "B";
  if (value >= 70) return "C";
  return "F";
}

console.log(gradeNested);     // "B"
console.log(getGrade(score)); // "B"
```

**Explanation:** both give the same result, but the function with early returns is easier to read, debug, and extend. Formatted carefully (one condition per line), a chained ternary can be acceptable for simple mappings, but many teams forbid nesting through the ESLint rule `no-nested-ternary`.

### Example 4: Lookup objects instead of ternaries for fixed mappings

```javascript
const statusLabels = {
  pending: "Waiting for payment",
  paid: "Payment received",
  shipped: "On the way",
};

function getStatusLabel(status) {
  return statusLabels[status] ?? "Unknown status";
}

console.log(getStatusLabel("paid"));    // "Payment received"
console.log(getStatusLabel("refunded")); // "Unknown status"
```

**Explanation:** when you map many fixed values to results, an object lookup is cleaner than a chain of ternaries or a `switch`. `??` handles unknown keys.

### Example 5: Avoid ternaries for side effects

```javascript
const isValid = false;

// Avoid: a ternary used only for side effects
// isValid ? saveForm() : showError();

// Prefer an if statement
if (isValid) {
  console.log("Saving form...");
} else {
  console.log("Showing validation error"); // printed
}
```

**Explanation:** the ternary is designed to **produce a value**. Using it only to trigger actions hides intent and is flagged by many linters (`no-unused-expressions`).

## 5. Real-World Use Cases

- **React/JSX:** `{isLoading ? <Spinner /> : <Results data={data} />}`.
- **CSS class names:** `` className={`btn ${isActive ? "btn-active" : ""}`} ``.
- **Configuration by environment:** `const logLevel = isProduction ? "warn" : "debug";`.
- **API responses:** `res.status(user ? 200 : 404)`.
- **Formatting:** pluralization, sign display, and fallback labels.

## 6. Common Interview Follow-Up Questions

**Q: Is the ternary operator faster than `if...else`?**
A: No meaningful difference. Choose based on readability.

**Q: Can you call functions in ternary branches?**
A: Yes, and only the chosen branch is evaluated. But using a ternary only for side effects is discouraged.

**Q: How would you replace a long chain of ternaries?**
A: Use early-return `if` statements, a `switch`, or a lookup object/`Map`.

## 7. Common Mistakes and Best Practices

- **Mistake:** deeply nested ternaries.
- **Mistake:** using ternaries for side effects instead of values.
- **Mistake:** redundant ternaries like `isValid ? true : false` (just use `isValid`, or `Boolean(isValid)`).
- **Best practice:** keep ternaries short and on one line when possible.
- **Best practice:** use lookup objects for value mappings.

## 8. Key Takeaways

- `condition ? a : b` is an expression that returns one of two values.
- Only the selected branch is evaluated.
- Ideal for simple value choices, template literals, and JSX.
- Avoid nesting and side effects; use `if`, early returns, or lookup objects instead.

## References

- [MDN: Conditional (ternary) operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Conditional_operator)
- [JavaScript.info: Conditional branching: if, '?'](https://javascript.info/ifelse)
- [ESLint rule: no-nested-ternary](https://eslint.org/docs/latest/rules/no-nested-ternary)
