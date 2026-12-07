# Question 11: Dynamic Typing

## 1. Interview Question

JavaScript is described as a "dynamically typed" language. What does that mean, and what are its advantages and disadvantages?

## 2. Short Interview Answer

Dynamic typing means **types belong to values, not to variables**, and types are checked **while the program runs**, not before. A variable declared with `let` can hold a number, then a string, then an object. There is no compile step that rejects type mistakes, so errors like calling a method on `undefined` appear only at runtime. JavaScript is also **weakly typed**: it often converts types automatically (for example, `"5" + 1` gives `"51"`). Benefits are flexibility and fast prototyping; drawbacks are runtime type errors and harder refactoring in large codebases, which is why many teams add TypeScript or JSDoc type checking.

## 3. Detailed Explanation

### Static vs dynamic typing

| | Static typing (Java, C#, TypeScript) | Dynamic typing (JavaScript, Python, Ruby) |
|---|---|---|
| When are types checked? | Before running (compile time) | While running (runtime) |
| Do variables have types? | Yes, declared or inferred | No, only values have types |
| Type error discovered | During compilation or in the editor | When the code path executes |

### Strong vs weak typing (a separate idea)

Dynamic/static describes **when** types are checked. Strong/weak describes **how strictly** types are kept separate.

- **Weak typing:** the language converts types automatically when they are mixed (`"5" * 2` is `10`). JavaScript is weakly typed.
- **Strong typing:** mixing types raises an error. Python is dynamically but strongly typed (`"5" + 1` raises `TypeError` in Python).

### How JavaScript knows a value's type at runtime

Every value carries its type information with it. The engine checks this information when performing an operation. You can inspect it yourself with:

- `typeof value` for primitives and functions
- `Array.isArray(value)` for arrays
- `value instanceof SomeClass` for objects created by classes or constructors

### Pros and cons

**Advantages**

- Less boilerplate; quick to write and prototype.
- Flexible data handling, such as JSON from APIs whose shape may vary.

**Disadvantages**

- Type errors surface at runtime, sometimes in production.
- Large refactors are risky without tooling.
- Implicit conversions can produce surprising results.

## 4. Code Examples

### Example 1: One variable, many types

```javascript
let data = 42;
console.log(typeof data); // "number"

data = "forty-two";
console.log(typeof data); // "string"

data = { value: 42 };
console.log(typeof data); // "object"

data = null;
console.log(typeof data); // "object" (historical quirk)
```

**Explanation:** `data` has no fixed type. Each assignment stores a value of a different type, and `typeof` reports the type of the current value. The last line shows a known quirk: `typeof null` is `"object"`.

**Best practice:** even though it is allowed, avoid changing a variable's type. It makes code harder to read and can slow down engine optimizations.

### Example 2: A runtime type error

```javascript
function getInitials(user) {
  return user.firstName[0] + user.lastName[0];
}

console.log(getInitials({ firstName: "Ada", lastName: "Lovelace" })); // "AL"

try {
  console.log(getInitials({ firstName: "Ada" })); // lastName is missing
} catch (error) {
  console.log(error.name);    // "TypeError"
  console.log(error.message); // "Cannot read properties of undefined (reading '0')"
}
```

**Explanation**

- The first call works.
- In the second call, `user.lastName` is `undefined`, and reading `[0]` from `undefined` throws a `TypeError`. Nothing warned us before running the code. (The exact message shown is V8's wording.)

**Better implementation:** validate input, or use defaults:

```javascript
function getInitials({ firstName = "", lastName = "" } = {}) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

console.log(getInitials({ firstName: "Ada" })); // "A"
console.log(getInitials());                     // ""
```

Destructuring with default values (`= ""`) protects against missing properties, and `= {}` protects against calling the function with no argument at all. `charAt(0)` returns `""` for an empty string instead of `undefined`.

### Example 3: Adding type safety with JSDoc

```javascript
// @ts-check

/**
 * @param {number} price
 * @param {number} quantity
 * @returns {number}
 */
function lineTotal(price, quantity) {
  return price * quantity;
}

lineTotal(10, 3);      // OK
// lineTotal("10", 3); // Editor error: Argument of type 'string' is not assignable to parameter of type 'number'.
```

**Explanation:** with the `// @ts-check` comment, editors like VS Code use the TypeScript checker on plain JavaScript and report type errors before you run the code. The JavaScript engine ignores these comments; the code still runs as normal JavaScript.

## 5. Real-World Use Cases

- **Handling API responses:** JSON payloads may have missing or extra fields. Dynamic typing makes parsing easy, but you should validate the shape (for example, with Zod or a JSON schema) at system boundaries.
- **Large applications:** teams adopt TypeScript for safer refactoring and better editor support.
- **Scripts and prototypes:** dynamic typing makes quick scripts fast to write.
- **Library design:** functions often accept several input types (for example, a string URL or a `URL` object) and check types at runtime.

## 6. Common Interview Follow-Up Questions

**Q: Is JavaScript strongly or weakly typed?**
A: Weakly typed. It performs implicit type conversion when mixing types.

**Q: Does TypeScript change how JavaScript runs?**
A: No. TypeScript types are removed during compilation. Runtime behavior is the same as plain JavaScript, so runtime validation is still necessary for external data.

**Q: How do you check if a value is an array?**
A: `Array.isArray(value)`. `typeof []` returns `"object"`, so `typeof` cannot distinguish arrays.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming input data always has the expected shape.
- **Mistake:** reusing one variable for values of different types.
- **Mistake:** believing TypeScript validates API responses at runtime.
- **Best practice:** validate data at boundaries (user input, API responses, file contents).
- **Best practice:** use TypeScript or `// @ts-check` with JSDoc in large projects.

## 8. Key Takeaways

- Types belong to values; variables can hold any type.
- Type errors in JavaScript appear at runtime.
- JavaScript is also weakly typed, so it converts types implicitly.
- Use validation, defaults, and static type tools to reduce runtime type errors.

## References

- [MDN: JavaScript data types and data structures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Data_structures)
- [MDN: typeof](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof)
- [TypeScript: JS Projects Utilizing TypeScript](https://www.typescriptlang.org/docs/handbook/intro-to-js-ts.html)
