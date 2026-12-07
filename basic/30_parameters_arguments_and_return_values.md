# Question 30: Parameters, Arguments, and Return Values

## 1. Interview Question

What is the difference between parameters and arguments? What happens if you pass too many or too few arguments to a JavaScript function, and how do return values work?

## 2. Short Interview Answer

**Parameters** are the names listed in a function definition (`function add(a, b)`); **arguments** are the actual values passed when calling it (`add(2, 3)`). JavaScript does not enforce the number of arguments: missing arguments become `undefined`, and extra arguments are ignored by the parameters (but are still accessible through rest parameters or, in regular functions, the `arguments` object). A function returns a value using `return`, which also ends the function immediately. A function without `return`, or with an empty `return;`, returns `undefined`. A function can return only one value, but that value can be an object or array, so you can effectively return multiple values and destructure them.

## 3. Detailed Explanation

### Parameters vs arguments

```javascript
function greet(firstName, lastName) { // firstName, lastName = parameters
  return `Hello, ${firstName} ${lastName}`;
}

greet("Ada", "Lovelace"); // "Ada", "Lovelace" = arguments
```

Think of parameters as **placeholders** and arguments as the **real values** that fill them.

### Argument count is flexible

| Call | What happens |
|---|---|
| Fewer arguments than parameters | Missing parameters are `undefined` |
| More arguments than parameters | Extra arguments are not bound to names |
| Need a variable number | Use rest parameters: `function f(...args)` |

`functionName.length` returns the number of declared parameters (excluding rest parameters and parameters after the first one with a default value).

### Arguments are passed by value

- Primitives: the function gets a copy; reassigning the parameter does not affect the caller.
- Objects: the function gets a copy of the **reference**; it can mutate the object, but reassigning the parameter does not affect the caller.

### The `arguments` object (legacy)

Regular (non-arrow) functions have an array-like `arguments` object containing all passed arguments. It is not a real array (no `map`, `filter`), and arrow functions do not have it. Modern code uses rest parameters instead.

### Return values

- `return value;` sends the value back to the caller and **immediately exits** the function.
- Code after `return` in the same block does not run.
- No `return` (or `return;`) → the function returns `undefined`.
- Return multiple values by returning an object or an array.

## 4. Code Examples

### Example 1: Missing and extra arguments

```javascript
function describe(name, role) {
  return `${name} is a ${role}`;
}

console.log(describe("Ada", "developer"));         // "Ada is a developer"
console.log(describe("Ada"));                      // "Ada is a undefined"
console.log(describe("Ada", "developer", "extra")); // "Ada is a developer"
console.log(describe.length);                      // 2
```

**Explanation**

- With only one argument, `role` is `undefined`, which appears in the string. JavaScript does not throw an error.
- The extra argument `"extra"` is simply ignored.
- `describe.length` is the number of declared parameters.

**Better implementation:** use default parameters (next question) or validate:

```javascript
function describeSafe(name, role = "team member") {
  if (typeof name !== "string" || name.trim() === "") {
    throw new TypeError("name must be a non-empty string");
  }
  return `${name} is a ${role}`;
}

console.log(describeSafe("Ada")); // "Ada is a team member"
```

### Example 2: Early return (guard clauses)

```javascript
function calculateDiscount(order) {
  if (!order) return 0;                    // exits immediately
  if (order.total < 100) return 0;
  if (order.isVip) return order.total * 0.2;
  return order.total * 0.1;
}

console.log(calculateDiscount(null));                      // 0
console.log(calculateDiscount({ total: 50 }));             // 0
console.log(calculateDiscount({ total: 200, isVip: true })); // 40
console.log(calculateDiscount({ total: 200 }));            // 20
```

**Explanation:** each `return` ends the function. Guard clauses handle special cases first, keeping the main logic flat and readable.

### Example 3: Returning multiple values

```javascript
function getStats(numbers) {
  const total = numbers.reduce((sum, n) => sum + n, 0);
  return {
    min: Math.min(...numbers),
    max: Math.max(...numbers),
    average: total / numbers.length,
  };
}

const { min, max, average } = getStats([4, 8, 15, 16, 23, 42]);
console.log(min, max, average); // 4 42 18

function splitName(fullName) {
  const [first, ...rest] = fullName.split(" ");
  return [first, rest.join(" ")];
}

const [first, last] = splitName("Ada King Lovelace");
console.log(first); // "Ada"
console.log(last);  // "King Lovelace"
```

**Explanation:** returning an object lets callers pick values by name, which is clearer and order-independent. Returning an array is convenient for pairs (like React's `useState` returning `[value, setValue]`). The sum is 108, and 108 / 6 = 18.

### Example 4: No `return` means `undefined`

```javascript
function logTotal(total) {
  console.log(`Total: ${total}`);
}

const result = logTotal(50); // prints "Total: 50"
console.log(result);         // undefined

const double = (n) => { n * 2 }; // block body without return
console.log(double(4));          // undefined
```

**Explanation:** `logTotal` only has a side effect (logging) and returns `undefined`. The arrow function `double` uses a block body (`{ }`) but no `return`, which is a very common bug. Fix it with `(n) => n * 2` or `(n) => { return n * 2; }`.

### Example 5: `arguments` vs rest parameters

```javascript
function oldSum() {
  // arguments is array-like, so convert it first
  return Array.from(arguments).reduce((total, n) => total + n, 0);
}

const modernSum = (...numbers) => numbers.reduce((total, n) => total + n, 0);

console.log(oldSum(1, 2, 3));    // 6
console.log(modernSum(1, 2, 3)); // 6
```

**Explanation:** both functions accept any number of arguments. The rest-parameter version is clearer, works in arrow functions, and gives a real array.

## 5. Real-World Use Cases

- **Utility functions:** returning objects such as `{ data, error }` from data-fetching helpers.
- **Validation:** guard clauses with early returns in API route handlers.
- **React hooks:** returning arrays (`[state, setState]`) or objects (`{ data, isLoading }`).
- **Logging and middleware:** functions with side effects and no return value.
- **Variadic helpers:** `Math.max(...values)`, logging helpers that accept any number of messages.

## 6. Common Interview Follow-Up Questions

**Q: Does JavaScript support function overloading?**
A: Not natively. You can only have one function per name; simulate overloading by checking the number or types of arguments inside the function.

**Q: What does a function return if it has no `return` statement?**
A: `undefined`.

**Q: What is `function.length`?**
A: The number of declared parameters before the first one with a default value, excluding rest parameters.

**Q: Why prefer rest parameters over `arguments`?**
A: Rest parameters create a real array, work in arrow functions, and make the function signature self-documenting.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting `return` in block-bodied arrow functions.
- **Mistake:** relying on missing arguments being `undefined` without handling them.
- **Mistake:** functions with many positional parameters (`createUser(name, age, email, role, active)`): easy to pass in the wrong order.
- **Best practice:** for more than 2–3 parameters, accept an options object: `createUser({ name, email, role })`.
- **Best practice:** return early for edge cases.

## 8. Key Takeaways

- Parameters are placeholders; arguments are actual values.
- Missing arguments are `undefined`; extra arguments are ignored unless collected.
- `return` sends back a value and exits the function; no `return` means `undefined`.
- Return objects or arrays to provide multiple values.
- Prefer rest parameters over the legacy `arguments` object.

## References

- [MDN: Functions guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Functions)
- [MDN: The arguments object](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/arguments)
- [MDN: return](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/return)
- [JavaScript.info: Functions](https://javascript.info/function-basics)
