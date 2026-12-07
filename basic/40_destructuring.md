# Question 40: Destructuring Assignment

## 1. Interview Question

What is destructuring in JavaScript? Show how to destructure arrays and objects, including default values, renaming, nested values, and function parameters.

## 2. Short Interview Answer

Destructuring (ES2015) is syntax for unpacking values from arrays or properties from objects into separate variables. **Array destructuring** works by **position**: `const [first, second] = list;`. **Object destructuring** works by **property name**: `const { name, age } = user;`. You can rename (`const { name: userName } = user`), set defaults that apply when a value is `undefined` (`const { role = "viewer" } = user`), skip array items (`const [, second] = list`), collect the rest (`const { id, ...others } = user`), and destructure nested structures. It is especially common in function parameters, for example `function render({ title, items = [] }) {}`. Destructuring `null` or `undefined` throws a `TypeError`, so provide defaults when the source might be missing.

## 3. Detailed Explanation

### Array destructuring (by position)

```javascript
const [a, b] = [1, 2];         // a = 1, b = 2
const [x, , z] = [1, 2, 3];    // skip the second element
const [head, ...tail] = [1, 2, 3]; // head = 1, tail = [2, 3]
const [p = 10, q = 20] = [5];  // p = 5, q = 20 (default)
```

Array destructuring works with **any iterable**: strings, Sets, Maps, and so on.

### Object destructuring (by name)

```javascript
const { title, year } = movie;            // same names as properties
const { title: movieTitle } = movie;      // rename: property `title` → variable `movieTitle`
const { rating = "N/A" } = movie;         // default when undefined
const { director: { name } } = movie;     // nested
const { id, ...details } = movie;         // rest of the properties
```

The syntax `{ title: movieTitle }` can look backwards: read it as "take the property `title` and store it **in** `movieTitle`".

### Defaults apply only for `undefined`

Just like default parameters, destructuring defaults are used only when the value is `undefined`, not when it is `null`.

### Destructuring in function parameters

This is the most common real-world use: it documents what a function needs and allows options objects with defaults.

## 4. Code Examples

### Example 1: Arrays and swapping

```javascript
const coordinates = [51.5, -0.12, 35];
const [latitude, longitude] = coordinates;
console.log(latitude, longitude); // 51.5 -0.12

let first = "A";
let second = "B";
[first, second] = [second, first]; // swap without a temporary variable
console.log(first, second); // "B" "A"

const [winner, ...others] = ["Ada", "Bob", "Cy"];
console.log(winner, others); // "Ada" ['Bob', 'Cy']
```

**Explanation:** values are taken by position. The swap works because the right side creates a temporary array `[second, first]`, which is then unpacked into the variables.

### Example 2: Objects with renaming, defaults, and rest

```javascript
const response = {
  id: 7,
  title: "Destructuring",
  author: { name: "Ada", email: "ada@example.com" },
  tags: ["js"],
};

const {
  title,
  author: { name: authorName },
  views = 0,
  ...meta
} = response;

console.log(title);      // "Destructuring"
console.log(authorName); // "Ada"
console.log(views);      // 0 (default: property is missing)
console.log(meta);       // { id: 7, tags: ['js'] }
```

**Explanation**

- `author: { name: authorName }` goes into `author`, takes `name`, and stores it in `authorName`. Note that **no variable named `author` is created** by this pattern.
- `views = 0` provides a default because the property does not exist.
- `...meta` collects every property not already destructured (`id` and `tags`). `author` is not included because it was destructured.

### Example 3: Function parameters

```javascript
function formatUser({ firstName, lastName, role = "member" } = {}) {
  return `${firstName} ${lastName} (${role})`;
}

console.log(formatUser({ firstName: "Ada", lastName: "Lovelace" }));
// "Ada Lovelace (member)"

console.log(formatUser({ firstName: "Grace", lastName: "Hopper", role: "admin" }));
// "Grace Hopper (admin)"

console.log(formatUser());
// "undefined undefined (member)"
```

**Explanation:** the parameter list destructures the argument directly. `= {}` prevents a `TypeError` when the function is called with no argument. Callers can pass properties in any order, which is much clearer than many positional parameters.

### Example 4: Errors with `null`/`undefined` and the fix

```javascript
const apiResult = { data: null };

try {
  const { items } = apiResult.data; // destructuring null
} catch (error) {
  console.log(error.name); // "TypeError"
}

const { items = [] } = apiResult.data ?? {};
console.log(items); // []
```

**Explanation:** you cannot destructure `null` or `undefined`. Using `?? {}` substitutes an empty object, and the default `= []` supplies a safe value for the missing property. Note that defaults do not apply when the property value is `null`: `const { x = 1 } = { x: null }` gives `x === null`.

### Example 5: Destructuring in loops and with `Object.entries`

```javascript
const inventory = { apples: 5, pears: 0, plums: 12 };

for (const [fruit, count] of Object.entries(inventory)) {
  if (count === 0) continue;
  console.log(`${fruit}: ${count}`);
}
// apples: 5
// plums: 12

const users = [{ id: 1, name: "Ada" }, { id: 2, name: "Bob" }];
const names = users.map(({ name }) => name);
console.log(names); // ['Ada', 'Bob']
```

**Explanation:** `Object.entries` returns `[key, value]` pairs, which are unpacked in the loop header. Destructuring in callback parameters (`({ name }) => name`) keeps array pipelines short.

## 5. Real-World Use Cases

- **React:** props (`function Card({ title, children })`) and hooks (`const [count, setCount] = useState(0)`).
- **Node.js imports:** `const { readFile } = require("node:fs/promises");` and `import { useState } from "react";` (import syntax looks similar but is not destructuring).
- **Express handlers:** `const { id } = req.params; const { page = 1 } = req.query;`.
- **API responses:** `const { data, meta: { total } } = await response.json();`.
- **Removing fields:** `const { password, ...safeUser } = user;`.

## 6. Common Interview Follow-Up Questions

**Q: How do you swap two variables without a temporary variable?**
A: `[a, b] = [b, a];`

**Q: Do destructuring defaults apply for `null`?**
A: No. Only for `undefined`.

**Q: What is the difference between array and object destructuring?**
A: Arrays are destructured by position; objects by property name.

**Q: Does destructuring copy nested objects?**
A: No. Destructured variables hold the same references; it is not a deep copy.

## 7. Common Mistakes and Best Practices

- **Mistake:** destructuring a possibly `null`/`undefined` value without a fallback.
- **Mistake:** confusing renaming syntax (`{ a: b }` means "property `a` into variable `b`").
- **Mistake:** extremely deep nested destructuring that hurts readability.
- **Mistake:** forgetting parentheses when destructuring into existing variables: `({ a, b } = obj);` (without parentheses, `{` starts a block).
- **Best practice:** use destructuring for function options with defaults.
- **Best practice:** keep patterns shallow; destructure in steps if needed.

## 8. Key Takeaways

- Arrays destructure by position; objects by name.
- Supports renaming, defaults (for `undefined`), skipping, rest, and nesting.
- Widely used in function parameters, React props, and hooks.
- Destructuring `null`/`undefined` throws; use `?? {}` or parameter defaults.
- It does not deep copy; values keep their references.

## References

- [MDN: Destructuring assignment](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Destructuring_assignment)
- [JavaScript.info: Destructuring assignment](https://javascript.info/destructuring-assignment)
