# Question 15: `null` vs `undefined`

## 1. Interview Question

What is the difference between `null` and `undefined`? When does JavaScript produce `undefined`, and when should you use `null`?

## 2. Short Interview Answer

Both represent "no value", but with different meanings. `undefined` means a value was **never assigned**. JavaScript produces it automatically: uninitialized variables, missing function arguments, missing object properties, and functions without a `return`. `null` means **intentionally empty**, a value that a developer assigns on purpose. `typeof undefined` is `"undefined"` while `typeof null` is `"object"` (a historical bug). `null == undefined` is `true`, but `null === undefined` is `false`. In arithmetic, `null` becomes `0` and `undefined` becomes `NaN`. Default parameters apply only for `undefined`, not `null`.

## 3. Detailed Explanation

### Where `undefined` comes from (automatically)

| Situation | Example | Result |
|---|---|---|
| Variable declared without a value | `let x;` | `undefined` |
| Missing object property | `({}).name` | `undefined` |
| Missing function argument | `function f(a) {}` called as `f()` | `a` is `undefined` |
| Function with no `return` | `function f() {}` | returns `undefined` |
| `return;` with no value | | `undefined` |
| Array hole / out-of-range index | `[1, 2][5]` | `undefined` |
| `void` operator | `void 0` | `undefined` |

### Where `null` comes from (intentionally)

- Developers assign it: `let selectedUser = null;`
- Some APIs return it to signal "nothing found": `document.querySelector(".missing")` returns `null`, and `"abc".match(/x/)` returns `null`.
- JSON supports `null` but has no `undefined`.

### Comparison table

| | `undefined` | `null` |
|---|---|---|
| Meaning | Not assigned yet | Intentionally empty |
| Set by | JavaScript (usually) | Developers and APIs |
| `typeof` | `"undefined"` | `"object"` |
| `Number(x)` | `NaN` | `0` |
| In JSON | Property is omitted | Kept as `null` |
| Triggers default parameters | Yes | No |
| `x == null` | `true` | `true` |
| Falsy | Yes | Yes |

## 4. Code Examples

### Example 1: How each one appears

```javascript
let notAssigned;
const user = { name: "Ada" };

function greet(name) {
  console.log(name);
}

function noReturn() {}

console.log(notAssigned);         // undefined
console.log(user.age);            // undefined
greet();                          // undefined
console.log(noReturn());          // undefined

let selectedItem = null;          // explicitly "no selection"
console.log(selectedItem);        // null
console.log(typeof selectedItem); // "object"
```

**Explanation:** the first four values are `undefined` because nothing assigned them. `selectedItem` is `null` because we deliberately said "there is no selected item".

### Example 2: Equality and arithmetic

```javascript
console.log(null == undefined);  // true  (special rule for loose equality)
console.log(null === undefined); // false (different types)
console.log(null == 0);          // false (null only loosely equals undefined)
console.log(null + 5);           // 5     (null → 0)
console.log(undefined + 5);      // NaN   (undefined → NaN)
```

**Explanation**

- The specification says `null == undefined` is `true` and that neither is loosely equal to any other value. That is why `null == 0` is `false`, even though `Number(null)` is `0`.
- In arithmetic, `null` becomes `0` and `undefined` becomes `NaN`.

**Useful idiom:** `value == null` is `true` for both `null` and `undefined`, and false for everything else. Some style guides allow this as the only acceptable use of `==`. The modern alternative is the nullish coalescing operator `??`.

### Example 3: Default parameters and JSON

```javascript
function createUser(name = "Anonymous") {
  return { name };
}

console.log(createUser());          // { name: 'Anonymous' }
console.log(createUser(undefined)); // { name: 'Anonymous' }
console.log(createUser(null));      // { name: null }

const data = { a: undefined, b: null };
console.log(JSON.stringify(data));  // '{"b":null}'
```

**Explanation**

- Default parameters are used only when the argument is `undefined`. Passing `null` means "I am giving you a value, and it is `null`".
- `JSON.stringify` drops properties whose value is `undefined` but keeps `null`. This matters when sending data to APIs: a `null` tells the server to clear a field, while an omitted field might mean "do not change it".

### Example 4: Handling both safely

```javascript
const settings = { theme: null };

const theme = settings.theme ?? "light";
const fontSize = settings.fontSize ?? 14;

console.log(theme);    // "light"
console.log(fontSize); // 14
```

**Explanation:** `??` returns the right side only when the left side is `null` or `undefined`, so it treats both "missing" values the same way.

## 5. Real-World Use Cases

- **React state:** `const [user, setUser] = useState(null);` means "no user loaded yet" intentionally.
- **Database records:** SQL `NULL` maps to JavaScript `null` in most database drivers.
- **PATCH APIs:** sending `{ "middleName": null }` clears a field; omitting the field leaves it unchanged.
- **DOM queries:** `document.getElementById("x")` returns `null` when the element does not exist; check before using it.

## 6. Common Interview Follow-Up Questions

**Q: Should I ever assign `undefined` explicitly?**
A: It is usually better to use `null` for "intentionally empty" and let `undefined` mean "not set". This keeps the meaning clear.

**Q: How do you check for both `null` and `undefined`?**
A: `value == null`, or `value === null || value === undefined`. For defaults, use `value ?? fallback`.

**Q: Can `undefined` be overwritten?**
A: The global `undefined` is read-only in modern engines, but it can be shadowed by a local variable named `undefined` (bad practice). `void 0` always produces the real `undefined`.

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting default parameters to apply for `null`.
- **Mistake:** using `typeof x === "object"` to detect objects without excluding `null`.
- **Mistake:** using `||` for defaults when `0` or `""` are valid values; use `??`.
- **Best practice:** use `null` to mean "intentionally no value".
- **Best practice:** handle both with `??` and `?.`.

## 8. Key Takeaways

- `undefined`: not assigned; produced automatically by JavaScript.
- `null`: intentionally empty; assigned by developers and APIs.
- `null == undefined` is true; `===` is false.
- `null` → `0`, `undefined` → `NaN` in arithmetic.
- Default parameters and `JSON.stringify` treat them differently.

## References

- [MDN: null](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/null)
- [MDN: undefined](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/undefined)
- [JavaScript.info: Data types](https://javascript.info/types)
