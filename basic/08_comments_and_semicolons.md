# Question 08: Comments and Semicolons (Automatic Semicolon Insertion)

## 1. Interview Question

How do comments work in JavaScript? Are semicolons required, and what is Automatic Semicolon Insertion (ASI)?

## 2. Short Interview Answer

JavaScript has single-line comments (`// ...`) and multi-line comments (`/* ... */`). JSDoc comments (`/** ... */`) are a convention used by editors and tools for documentation and type hints. Semicolons are **technically optional** in most places because of **Automatic Semicolon Insertion (ASI)**: the parser inserts a semicolon when a line break would otherwise produce invalid code. However, ASI has traps. The most famous is `return` followed by a newline, which returns `undefined`. Another is a line that starts with `(`, `[`, or a template literal, which can be joined to the previous line. Teams either always use semicolons or follow a "no semicolons" style with a linter and formatter that guard against these cases.

## 3. Detailed Explanation

### Comments

```javascript
// Single-line comment

/*
  Multi-line comment.
  Useful for longer explanations.
*/

/**
 * JSDoc comment: a convention, not a language feature.
 * Editors use it for tooltips and type checking.
 * @param {number} price - The base price.
 * @returns {number} Price including 20% tax.
 */
function withTax(price) {
  return price * 1.2;
}
```

- Comments are ignored by the engine.
- JSDoc is understood by tools like VS Code and TypeScript, which can use it for type checking in plain JavaScript files.
- **Good comments explain *why*, not *what*.** The code already shows what it does.

### Semicolons and ASI

The ECMAScript specification defines rules for when the parser automatically inserts semicolons. Simplified, a semicolon is inserted when:

1. The next token cannot continue the current statement and there is a line break before it.
2. The end of the input (or a closing `}`) is reached.
3. A line break appears after certain keywords where the grammar forbids one, called **restricted productions**: `return`, `throw`, `break`, `continue`, `yield`, postfix `++`/`--`, and the arrow `=>`.

Rule 3 is where most surprises happen.

### The dangerous cases

| Case | Problem |
|---|---|
| `return` + newline + value | A semicolon is inserted after `return`, so the function returns `undefined`. |
| Line starts with `(` | Joined with the previous line as a function call. |
| Line starts with `[` | Joined with the previous line as property access. |
| Line starts with `` ` `` | Treated as a tagged template on the previous expression. |

## 4. Code Examples

### Example 1: The `return` trap

```javascript
function getUser() {
  return
  {
    name: "Ada"
  };
}

console.log(getUser()); // undefined
```

**Explanation**

- After `return`, a line break triggers ASI. JavaScript sees `return;` and then a separate block `{ name: "Ada" }` that is never executed (and in which `name:` is parsed as a label).
- The function returns `undefined`.

**Fix:** start the value on the same line as `return`.

```javascript
function getUser() {
  return {
    name: "Ada",
  };
}

console.log(getUser()); // { name: 'Ada' }
```

### Example 2: A line starting with `[` or `(`

```javascript
const items = ["a", "b"]
const copy = items
[0, 1].forEach((i) => console.log(i))
```

**Explanation**

- No semicolon is inserted after `items` because `items[0, 1]` is valid syntax.
- The parser reads: `const copy = items[0, 1].forEach(...)`.
- `0, 1` is the comma operator, which evaluates to `1`, so this becomes `items[1].forEach(...)`.
- `items[1]` is the string `"b"`, which has no `forEach` method, so this throws a `TypeError`. V8 reports it as `items[(0 , 1)].forEach is not a function`.

**Fix:** use semicolons, or (in no-semicolon style) put a leading semicolon before lines starting with `[`, `(`, or a backtick:

```javascript
const items = ["a", "b"];
const copy = items;
[0, 1].forEach((i) => console.log(i)); // logs 0 then 1
```

### Example 3: An IIFE after a line without a semicolon

```javascript
const greeting = "hello"
(function () {
  console.log("IIFE ran");
})()
```

**Explanation:** the parser joins the lines into `"hello"(function () {...})()`, trying to call the string `"hello"` as a function. Result: `TypeError: "hello" is not a function`.

## 5. Real-World Use Cases

- **Team code style:** tools like Prettier and ESLint enforce one consistent style (with or without semicolons). The `no-unexpected-multiline` ESLint rule catches the dangerous ASI cases.
- **Documentation:** JSDoc comments generate API docs and power IntelliSense in editors; TypeScript can type-check JavaScript files using JSDoc annotations.
- **Code reviews:** comments explaining *why* a workaround exists (for example, "Safari bug, see issue #123") save hours for future maintainers.
- **Minification:** minifiers remove comments and handle semicolons correctly; special `/*! ... */` comments are often kept for license notices.

## 6. Common Interview Follow-Up Questions

**Q: Are semicolons required in JavaScript?**
A: Not strictly, due to ASI. But ASI has edge cases, so use semicolons consistently or use a linter and formatter that handle the edge cases.

**Q: Why does `return` on its own line return `undefined`?**
A: `return` is a restricted production: a line break after it causes ASI to insert a semicolon immediately.

**Q: Is JSDoc part of JavaScript?**
A: No. It is a comment convention used by tools. The engine ignores it like any other comment.

## 7. Common Mistakes and Best Practices

- **Mistake:** putting the returned value on the line after `return`.
- **Mistake:** starting a line with `(`, `[`, or a backtick in code without semicolons.
- **Mistake:** comments that just repeat the code (`i++; // increment i`).
- **Mistake:** leaving commented-out code in the codebase. Version control already keeps history.
- **Best practice:** use a formatter (Prettier) and linter (ESLint) so the team never argues about semicolons.
- **Best practice:** document public functions with JSDoc, especially in libraries.

## 8. Key Takeaways

- Comments: `//`, `/* */`, and the JSDoc convention `/** */`.
- ASI inserts semicolons in some places, but not always where you expect.
- Never put a line break between `return` and its value.
- Lines starting with `(`, `[`, or a backtick can merge with the previous line.
- Pick a style and enforce it with tools.

## References

- [MDN: Lexical grammar: Automatic semicolon insertion](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Lexical_grammar#automatic_semicolon_insertion)
- [ECMAScript: Automatic Semicolon Insertion](https://tc39.es/ecma262/#sec-automatic-semicolon-insertion)
- [JavaScript.info: Code structure](https://javascript.info/structure)
- [JSDoc documentation](https://jsdoc.app/)
- [ESLint rule: no-unexpected-multiline](https://eslint.org/docs/latest/rules/no-unexpected-multiline)
