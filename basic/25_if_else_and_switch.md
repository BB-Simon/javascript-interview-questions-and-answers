# Question 25: `if...else` and `switch` Statements

## 1. Interview Question

How do `if...else` and `switch` statements work? When would you choose a `switch` over `if...else`, and what are the common pitfalls of `switch`?

## 2. Short Interview Answer

`if...else` runs a block when a condition is truthy and can be chained with `else if` for multiple conditions, including ranges and complex logic. `switch` compares one expression against several `case` values using **strict equality** (`===`) and is useful for matching a single value against many fixed options. The main `switch` pitfall is **fall-through**: without `break` (or `return`), execution continues into the next case. Another pitfall is that all cases share one block scope, so declaring `let`/`const` with the same name in two cases causes an error unless each case has its own `{ }` block. For simple value-to-value mappings, an object or `Map` lookup is often cleaner than either.

## 3. Detailed Explanation

### `if...else`

```javascript
if (condition1) {
  // runs if condition1 is truthy
} else if (condition2) {
  // runs if condition1 is falsy and condition2 is truthy
} else {
  // runs if all conditions are falsy
}
```

- Conditions are checked from top to bottom; the first truthy one wins.
- Conditions can be any expression: ranges (`age >= 18`), combinations (`a && b`), or function calls.

### `switch`

```javascript
switch (expression) {
  case value1:
    // code
    break;
  case value2:
  case value3: // intentional grouping
    // code for value2 OR value3
    break;
  default:
    // runs if no case matches
}
```

How it works:

1. `expression` is evaluated once.
2. It is compared with each `case` value using `===`, from top to bottom.
3. When a match is found, execution starts there and **continues until a `break`, `return`, or the end of the switch**.
4. `default` runs if nothing matches. It can appear anywhere, but by convention it goes last.

### Choosing between them

| Situation | Best choice |
|---|---|
| Ranges or complex conditions | `if...else` |
| One variable compared to many fixed values | `switch` or a lookup object |
| Mapping a value to another value | Lookup object / `Map` |
| Mapping a value to different behavior | `switch`, or an object of functions |
| Two branches | `if...else` or ternary |

### Guard clauses (early returns)

Instead of nesting many `if` blocks, handle edge cases first and return early. This keeps the "happy path" unindented and easy to read.

## 4. Code Examples

### Example 1: `if...else` with ranges

```javascript
function getTemperatureLabel(celsius) {
  if (celsius < 0) {
    return "freezing";
  } else if (celsius < 15) {
    return "cold";
  } else if (celsius < 25) {
    return "mild";
  } else {
    return "hot";
  }
}

console.log(getTemperatureLabel(-5)); // "freezing"
console.log(getTemperatureLabel(20)); // "mild"
console.log(getTemperatureLabel(30)); // "hot"
```

**Explanation:** ranges cannot be expressed cleanly with `switch` (which tests equality), so `if...else` is the right tool. Because each branch returns, the `else` keywords are optional here; many developers would write plain `if` statements with early returns.

### Example 2: `switch` with grouped cases

```javascript
function getDayType(day) {
  switch (day) {
    case "Saturday":
    case "Sunday":
      return "weekend";
    case "Monday":
    case "Tuesday":
    case "Wednesday":
    case "Thursday":
    case "Friday":
      return "weekday";
    default:
      return "invalid day";
  }
}

console.log(getDayType("Sunday")); // "weekend"
console.log(getDayType("Monday")); // "weekday"
console.log(getDayType("Funday")); // "invalid day"
```

**Explanation:** empty `case` lines deliberately fall through to the next case, grouping values that share the same result. `return` exits the function, so `break` is not needed.

### Example 3: The fall-through bug

```javascript
function getDiscount(memberLevel) {
  let discount = 0;
  switch (memberLevel) {
    case "gold":
      discount = 20;
    case "silver":
      discount = 10;
      break;
    default:
      discount = 0;
  }
  return discount;
}

console.log(getDiscount("gold"));   // 10  ← bug: expected 20
console.log(getDiscount("silver")); // 10
```

**Explanation:** the `"gold"` case is missing `break`, so after setting `discount = 20`, execution falls into the `"silver"` case and overwrites it with `10`.

**Fix:** add `break` (or return directly):

```javascript
function getDiscount(memberLevel) {
  switch (memberLevel) {
    case "gold":
      return 20;
    case "silver":
      return 10;
    default:
      return 0;
  }
}

console.log(getDiscount("gold")); // 20
```

### Example 4: Block scope inside `case`

```javascript
function describe(shape) {
  switch (shape.type) {
    case "circle": {
      const area = Math.PI * shape.radius ** 2;
      return `Circle area: ${area.toFixed(2)}`;
    }
    case "square": {
      const area = shape.side ** 2;
      return `Square area: ${area}`;
    }
    default:
      return "Unknown shape";
  }
}

console.log(describe({ type: "circle", radius: 1 })); // "Circle area: 3.14"
console.log(describe({ type: "square", side: 3 }));   // "Square area: 9"
```

**Explanation:** without the `{ }` around each case, both `const area` declarations would be in the same block scope, causing `SyntaxError: Identifier 'area' has already been declared`. Wrapping each case in braces gives it its own scope.

### Example 5: `switch` uses strict equality

```javascript
const code = "1";

switch (code) {
  case 1:
    console.log("number one");
    break;
  case "1":
    console.log("string one"); // printed
    break;
}
```

**Explanation:** `"1" === 1` is `false`, so only the string case matches.

### Example 6: Lookup object alternative

```javascript
const HTTP_MESSAGES = {
  200: "OK",
  201: "Created",
  404: "Not Found",
  500: "Internal Server Error",
};

const getHttpMessage = (status) => HTTP_MESSAGES[status] ?? "Unknown Status";

console.log(getHttpMessage(404)); // "Not Found"
console.log(getHttpMessage(418)); // "Unknown Status"
```

**Explanation:** a lookup object turns a value mapping into data rather than control flow. It is shorter and easy to extend.

## 5. Real-World Use Cases

- **Redux reducers:** `switch (action.type)` is the classic pattern for handling actions.
- **Request routing and validation:** `if` chains with guard clauses in Express handlers.
- **Permission checks:** `if (!user) return res.status(401)...; if (!user.isAdmin) return res.status(403)...;`
- **State machines:** `switch` on the current state to decide transitions.
- **Status labels and mappings:** lookup objects for codes, labels, icons, and colors.

## 6. Common Interview Follow-Up Questions

**Q: What comparison does `switch` use?**
A: Strict equality (`===`).

**Q: Is fall-through ever useful?**
A: Yes, for grouping multiple cases with the same behavior. When fall-through is intentional after code (not just empty cases), add a comment such as `// falls through` so linters and readers know it is deliberate.

**Q: Can you use ranges in a `switch`?**
A: Only with the `switch (true)` pattern (`case score >= 90:`), which works but is often considered less readable than `if...else`.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting `break` in a `switch`.
- **Mistake:** declaring `let`/`const` in cases without braces.
- **Mistake:** deeply nested `if` statements ("arrow code").
- **Best practice:** use guard clauses and early returns.
- **Best practice:** always include a `default` case to handle unexpected values.
- **Best practice:** use lookup objects for simple mappings.

## 8. Key Takeaways

- `if...else` handles any condition, including ranges and combinations.
- `switch` matches one value against many cases with `===`.
- Missing `break` causes fall-through bugs.
- Wrap `case` bodies in `{ }` when declaring variables.
- Lookup objects and early returns often produce cleaner code.

## References

- [MDN: if...else](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/if...else)
- [MDN: switch](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/switch)
- [JavaScript.info: The "switch" statement](https://javascript.info/switch)
