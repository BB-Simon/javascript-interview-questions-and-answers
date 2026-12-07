# Question 07: Statements vs Expressions

## 1. Interview Question

What is the difference between a statement and an expression in JavaScript? Why does this difference matter?

## 2. Short Interview Answer

An **expression** is a piece of code that **produces a value**, such as `5 + 3`, `user.name`, `isAdmin ? "Admin" : "User"`, or a function call like `getTotal()`. A **statement** is an instruction that **performs an action**, such as declaring a variable (`const x = 5;`), an `if` block, a `for` loop, or `return`. Statements do not produce a value you can use. The difference matters because some places only accept expressions: function arguments, template literal placeholders (`${...}`), the right side of an assignment, and the body of an arrow function without braces.

## 3. Detailed Explanation

### Expressions produce values

A simple test: **can you put it on the right side of `=` or inside `console.log()`?** If yes, it is an expression.

```javascript
42                       // number literal
"hello"                  // string literal
price * quantity         // arithmetic expression
isLoggedIn && user.name  // logical expression
age >= 18 ? "adult" : "minor" // conditional (ternary) expression
calculateTotal(cart)     // function call expression
[1, 2, 3]                // array literal
{ name: "Ada" }          // object literal (when used where a value is expected)
(x) => x * 2             // arrow function expression
```

### Statements perform actions

Statements tell JavaScript to **do something**:

```javascript
const total = 100;       // declaration statement
if (total > 50) { }      // if statement
for (let i = 0; i < 3; i++) { } // for statement
return total;            // return statement (inside a function)
throw new Error("Oops"); // throw statement
function greet() { }     // function declaration
```

### Expression statements

Many expressions can stand alone as statements. These are called **expression statements**:

```javascript
counter++;             // expression used as a statement
console.log("Hi");     // function call expression used as a statement
user.name = "Ada";     // assignment expression used as a statement
```

### Where only expressions are allowed

| Place | Example |
|---|---|
| Right side of assignment | `const label = isAdmin ? "Admin" : "User";` |
| Function arguments | `console.log(a + b)` |
| Template literal placeholders | `` `Total: ${price * qty}` `` |
| Array and object values | `{ total: getTotal() }` |
| Arrow function concise body | `(x) => x * 2` |
| JSX curly braces (React) | `{items.length > 0 && <List />}` |

That is why you cannot write an `if` statement inside `${}` or inside JSX braces, but you **can** use the ternary operator or `&&`, which are expressions.

## 4. Code Examples

### Example 1: `if` statement vs ternary expression

```javascript
const score = 72;

// Statement: performs actions, does not produce a value
let resultFromIf;
if (score >= 50) {
  resultFromIf = "pass";
} else {
  resultFromIf = "fail";
}

// Expression: produces a value directly
const resultFromTernary = score >= 50 ? "pass" : "fail";

console.log(resultFromIf);      // "pass"
console.log(resultFromTernary); // "pass"
```

**Explanation**

- The `if` version needs `let` because we must declare the variable first and assign it inside the branches.
- The ternary version is a single expression, so we can assign it directly to a `const`.
- Both print `"pass"`.

**Best practice:** use a ternary for simple value choices. Use `if` statements for multiple steps, side effects, or complex logic. Avoid nested ternaries, which are hard to read.

### Example 2: Template literals only accept expressions

```javascript
const items = ["apple", "banana"];

// Valid: ternary and method calls are expressions
const message = `You have ${items.length} ${items.length === 1 ? "item" : "items"}.`;
console.log(message); // "You have 2 items."

// Invalid: `if` is a statement, so this is a SyntaxError:
// const broken = `You have ${if (items.length) { items.length }} items`;
```

**Explanation:** `${...}` evaluates an expression and inserts its value into the string. A statement has no value to insert, so the parser rejects it.

### Example 3: Arrow functions and returning objects

```javascript
// Concise body: the expression is returned automatically
const double = (n) => n * 2;

// Common mistake: braces are treated as a block (statements), not an object
const makeUserWrong = (name) => { name: name };

// Fix: wrap the object literal in parentheses to make it an expression
const makeUser = (name) => ({ name });

console.log(double(4));            // 8
console.log(makeUserWrong("Ada")); // undefined
console.log(makeUser("Ada"));      // { name: 'Ada' }
```

**Explanation**

- In `makeUserWrong`, `{` starts a **block statement**. Inside it, `name:` is parsed as a **label** (a rarely used feature for naming loops), and `name` is an expression statement. The block has no `return`, so the function returns `undefined`.
- Wrapping the object in parentheses forces JavaScript to parse it as an **expression**, so it is returned.

## 5. Real-World Use Cases

- **React and JSX:** conditional rendering uses expressions like `condition && <Component />` or ternaries because `if` statements cannot be placed inside JSX braces.
- **Functional array pipelines:** callbacks such as `users.map((u) => u.name)` rely on concise expression bodies.
- **Configuration objects:** values computed with expressions, for example `{ timeout: isProd ? 5000 : 30000 }`.
- **Logging and messages:** template literals with embedded expressions.

## 6. Common Interview Follow-Up Questions

**Q: Is a function declaration a statement or an expression?**
A: `function greet() {}` at the start of a statement is a declaration (a statement). `const greet = function () {};` uses a function **expression**.

**Q: Is assignment an expression?**
A: Yes. `x = 5` evaluates to `5`, which is why `a = b = 5` works. Chaining assignments like this is usually discouraged for readability.

**Q: Why does `() => { name: "Ada" }` return `undefined`?**
A: The braces are parsed as a function body block, not an object. Wrap the object in parentheses.

## 7. Common Mistakes and Best Practices

- **Mistake:** trying to use `if`, `for`, or `switch` inside template literals or JSX braces.
- **Mistake:** forgetting parentheses when returning an object literal from an arrow function.
- **Mistake:** writing `if (x = 5)` (assignment expression) instead of `if (x === 5)` (comparison).
- **Best practice:** prefer expressions for computing values and statements for control flow and side effects.
- **Best practice:** keep ternaries short; switch to `if` when logic becomes complex.

## 8. Key Takeaways

- Expressions produce values; statements perform actions.
- Many expressions can be used as statements, but statements cannot be used where a value is expected.
- Template literals, function arguments, and JSX braces only accept expressions.
- Wrap object literals in `()` when returning them from concise arrow functions.

## References

- [MDN: Expressions and operators](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Expressions_and_operators)
- [MDN: Statements and declarations](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements)
- [MDN: Arrow function expressions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions)
