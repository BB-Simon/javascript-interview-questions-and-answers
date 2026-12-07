# Question 44: Template Literals

## 1. Interview Question

What are template literals in JavaScript? What advantages do they have over regular strings, and what are tagged templates?

## 2. Short Interview Answer

Template literals (ES2015) are strings written with **backticks** (`` ` ``) instead of quotes. They support **interpolation** with `${expression}`, which inserts the result of any JavaScript expression into the string, and they can span **multiple lines** without `\n`. This makes them much more readable than string concatenation with `+`. **Tagged templates** let a function process a template literal: `tag`\`Hello ${name}\`` calls `tag` with the string parts and the interpolated values separately. Libraries use this for safe HTML escaping, SQL query building, CSS-in-JS (styled-components), and GraphQL queries. `String.raw` is a built-in tag that keeps backslashes as-is.

## 3. Detailed Explanation

### Features

| Feature | Regular string | Template literal |
|---|---|---|
| Delimiters | `'...'` or `"..."` | `` `...` `` |
| Interpolation | `"Hi " + name` | `` `Hi ${name}` `` |
| Multi-line | `"line1\nline2"` | Actual line breaks |
| Expressions inside | No | Any expression in `${}` |
| Custom processing | No | Tagged templates |

### Interpolation rules

- `${}` accepts any **expression**: variables, arithmetic, function calls, ternaries, property access.
- The result is converted to a string (objects become `"[object Object]"` unless they define `toString`; arrays are joined with commas).
- Statements like `if` or `for` are not allowed inside `${}`.

### Tagged templates

A tag function receives:

1. An array of the **string parts** (the text between interpolations).
2. The **values** of each `${}` expression as separate arguments.

```javascript
function tag(strings, ...values) { /* ... */ }
tag`Hello ${name}, you are ${age}`;
// strings: ['Hello ', ', you are ', '']
// values:  [name, age]
```

There is always one more string part than there are values.

## 4. Code Examples

### Example 1: Interpolation vs concatenation

```javascript
const user = { firstName: "Ada", cartCount: 3 };

const concatenated = "Hello, " + user.firstName + "! You have " + user.cartCount + " items.";
const templated = `Hello, ${user.firstName}! You have ${user.cartCount} items.`;

console.log(concatenated === templated); // true
console.log(templated); // "Hello, Ada! You have 3 items."
```

**Explanation:** both produce the same string, but the template literal is easier to read and avoids missing spaces and plus signs.

### Example 2: Expressions inside `${}`

```javascript
const price = 19.99;
const quantity = 3;
const isMember = true;

const summary = `Total: $${(price * quantity).toFixed(2)}${isMember ? " (member discount applied)" : ""}`;
console.log(summary); // "Total: $59.97 (member discount applied)"
```

**Explanation:** the first `$` is a literal dollar sign; `${...}` starts the interpolation. Any expression works, including method calls and ternaries. If the logic becomes complex, compute it in a variable first for readability.

### Example 3: Multi-line strings and whitespace

```javascript
const name = "Ada";
const email = `
Hi ${name},

Your order has shipped.

Thanks!
`.trim();

console.log(email);
```

**Expected output**

```text
Hi Ada,

Your order has shipped.

Thanks!
```

**Explanation:** line breaks are preserved exactly. Indentation inside the template is also preserved, which can add unwanted spaces; `.trim()` removes the leading and trailing newlines here.

### Example 4: Tagged template for HTML escaping

```javascript
function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeHtml(strings, ...values) {
  return strings.reduce((result, part, index) => {
    const value = index < values.length ? escapeHtml(values[index]) : "";
    return result + part + value;
  }, "");
}

const userInput = '<img src=x onerror="alert(1)">';
const html = safeHtml`<p>Comment: ${userInput}</p>`;

console.log(html);
// <p>Comment: &lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>
```

**Explanation**

- The tag receives `strings = ["<p>Comment: ", "</p>"]` and `values = [userInput]`.
- It escapes each interpolated value but leaves the developer-written HTML untouched.
- Escaping `&` first prevents double-escaping.
- The dangerous `<img>` tag becomes harmless text, preventing a cross-site scripting (XSS) attack when the HTML is inserted into a page.

**Important:** never build HTML from user input with plain template literals and `innerHTML`. Use `textContent`, a framework that escapes automatically (React, Vue), or a trusted sanitization library.

### Example 5: `String.raw`

```javascript
const windowsPath = String.raw`C:\Users\ada\new_folder`;
console.log(windowsPath); // "C:\Users\ada\new_folder"

const normal = `C:\\Users\\ada`;
console.log(normal); // "C:\Users\ada"
```

**Explanation:** in normal strings, backslashes start escape sequences (`\n` is a newline, and `\U` would be invalid in a template). `String.raw` keeps them literally, which is useful for file paths and regular expression patterns.

## 5. Real-World Use Cases

- **UI text and messages:** `` `Welcome back, ${user.name}` ``.
- **URLs:** `` `/api/users/${userId}/orders?page=${page}` `` (use `encodeURIComponent` for user-provided values).
- **Logging:** `` console.log(`[${new Date().toISOString()}] ${level}: ${message}`) ``.
- **CSS-in-JS:** styled-components uses tagged templates: `` styled.button`color: ${props => props.color};` ``.
- **GraphQL:** `` gql`query { user(id: 1) { name } }` ``.
- **Safe SQL:** libraries like `postgres` use tagged templates to turn interpolations into parameterized queries, preventing SQL injection.

## 6. Common Interview Follow-Up Questions

**Q: Can you put an `if` statement inside `${}`?**
A: No. Only expressions are allowed; use a ternary or compute the value beforehand.

**Q: Are template literals safe for building HTML from user input?**
A: No. They do not escape anything. Use escaping, `textContent`, or a framework.

**Q: What does a tag function receive?**
A: An array of string parts (with a `raw` property containing the unprocessed strings) and the interpolated values as separate arguments.

**Q: How do you include a backtick inside a template literal?**
A: Escape it with a backslash: `` `\`` ``.

## 7. Common Mistakes and Best Practices

- **Mistake:** inserting user input into `innerHTML` with template literals (XSS risk).
- **Mistake:** building SQL with template literals and string values (SQL injection risk).
- **Mistake:** putting complex logic inside `${}`.
- **Mistake:** forgetting `encodeURIComponent` for URL parameters.
- **Best practice:** use template literals for readable string building, and compute complex values first.

## 8. Key Takeaways

- Template literals use backticks and support `${expression}` interpolation.
- They support multi-line strings with preserved whitespace.
- Only expressions are allowed in `${}`.
- Tagged templates let functions process string parts and values separately.
- Template literals do not escape values; never use them alone for HTML or SQL with untrusted data.

## References

- [MDN: Template literals](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)
- [MDN: String.raw()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/raw)
- [JavaScript.info: Strings](https://javascript.info/string)
- [OWASP: Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
