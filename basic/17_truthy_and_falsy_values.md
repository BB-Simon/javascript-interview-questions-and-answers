# Question 17: Truthy and Falsy Values

## 1. Interview Question

What are truthy and falsy values in JavaScript? List all falsy values and explain where this concept matters.

## 2. Short Interview Answer

When JavaScript needs a boolean (in an `if`, a loop condition, `!`, `&&`, `||`, or a ternary), it converts the value to `true` or `false`. Values that become `false` are **falsy**; all others are **truthy**. There are exactly eight falsy values: `false`, `0`, `-0`, `0n` (BigInt zero), `""` (empty string), `null`, `undefined`, and `NaN`. Everything else is truthy, including `"0"`, `"false"`, `" "` (a space), `[]`, `{}`, and functions. This matters because checks like `if (count)` will wrongly skip a valid `0`, and `value || default` will replace valid `0` or `""` values.

## 3. Detailed Explanation

### The complete falsy list

| Value | Type |
|---|---|
| `false` | boolean |
| `0` | number |
| `-0` | number |
| `0n` | bigint |
| `""` (also `''` and `` ` ` ``) | string (empty) |
| `null` | null |
| `undefined` | undefined |
| `NaN` | number |

(There is one browser-only legacy exception, `document.all`, which is falsy for historical reasons. You will almost never need to know this.)

### Surprising truthy values

| Value | Why it surprises people |
|---|---|
| `"0"` | Non-empty string |
| `"false"` | Non-empty string |
| `" "` | Contains a space, so it is not empty |
| `[]` | Every object is truthy, even when empty |
| `{}` | Every object is truthy |
| `new Boolean(false)` | A wrapper **object**, so it is truthy |
| `-1`, `Infinity` | Non-zero numbers |

### Where truthiness is used

- `if (value)`, `while (value)`, `for (; value; )`
- Ternary: `value ? a : b`
- Logical NOT: `!value`, and double NOT `!!value` to convert to a real boolean
- Logical operators `&&` and `||` (they return one of the operands, not necessarily a boolean)

### Truthy is not the same as `== true`

`if ("2")` runs (non-empty string is truthy), but `"2" == true` is `false`, because `==` converts `true` to `1` and `"2"` to `2`. Truthiness and loose equality follow different rules. This is another reason to avoid `==`.

## 4. Code Examples

### Example 1: Checking falsy values

```javascript
const values = [false, 0, -0, 0n, "", null, undefined, NaN, "0", "false", [], {}, " "];

for (const value of values) {
  console.log(String(value).padEnd(10), "→", Boolean(value));
}
```

**Explanation:** `Boolean(value)` converts each value using truthy/falsy rules. `padEnd` aligns the output. Note that `String([])` is `""` and `String({})` is `"[object Object]"`.

**Expected output**

```text
false      → false
0          → false
0          → false
0          → false
           → false
null       → false
undefined  → false
NaN        → false
0          → true
false      → true
           → true
[object Object] → true
           → true
```

The two `"0"`-looking lines in the middle (`-0` and `0n`) print as `0` because `String(-0)` is `"0"` and `String(0n)` is `"0"`. The truthy `"0"` row is the string `"0"`. The empty-looking rows are `""` (falsy), `[]` (truthy, converts to an empty string for display), and `" "` (truthy).

### Example 2: A real bug with `0`

```javascript
function showStock(quantity) {
  if (!quantity) {
    return "Stock information unavailable";
  }
  return `${quantity} items in stock`;
}

console.log(showStock(5));         // "5 items in stock"
console.log(showStock(0));         // "Stock information unavailable"  ← BUG
console.log(showStock(undefined)); // "Stock information unavailable"
```

**Explanation:** `!quantity` is `true` for `0`, so the function treats a valid zero stock as missing data.

**Better implementation:** check specifically for missing values.

```javascript
function showStock(quantity) {
  if (quantity == null) { // null or undefined only
    return "Stock information unavailable";
  }
  return `${quantity} items in stock`;
}

console.log(showStock(0));         // "0 items in stock"
console.log(showStock(undefined)); // "Stock information unavailable"
```

### Example 3: Empty arrays and objects are truthy

```javascript
const results = [];

if (results) {
  console.log("This runs, even though the array is empty!");
}

if (results.length > 0) {
  console.log("Has results");
} else {
  console.log("No results"); // this runs
}

const filters = {};
const hasFilters = Object.keys(filters).length > 0;
console.log(hasFilters); // false
```

**Explanation:** objects (including arrays) are always truthy. To check whether an array is empty, test `length`. To check whether an object has properties, use `Object.keys(obj).length`.

### Example 4: Converting to a real boolean

```javascript
const user = { name: "Ada", email: "" };

const hasEmail = Boolean(user.email); // false
const hasName = !!user.name;          // true

console.log({ hasEmail, hasName }); // { hasEmail: false, hasName: true }
```

**Explanation:** `Boolean(x)` and `!!x` are equivalent. The first `!` converts to a boolean and inverts; the second `!` inverts it back. `Boolean(x)` is often considered more readable.

## 5. Real-World Use Cases

- **Conditional rendering in React:** `{items.length && <List />}` renders `0` on the screen when the array is empty, because `0` is falsy and `&&` returns it. Use `{items.length > 0 && <List />}`.
- **Form validation:** `if (!email.trim())` checks for empty or whitespace-only input.
- **Default values:** `const port = process.env.PORT || 3000;` works because an empty string should fall back. But for numeric options where `0` is valid, use `??`.
- **Filtering out empty values:** `array.filter(Boolean)` removes all falsy values.

```javascript
const tags = ["js", "", null, "node", undefined];
console.log(tags.filter(Boolean)); // ['js', 'node']
```

## 6. Common Interview Follow-Up Questions

**Q: Is `[]` truthy or falsy? What about `[] == false`?**
A: `[]` is truthy. But `[] == false` is `true` because `==` converts both sides to numbers (`0 == 0`). Truthiness and loose equality are different rules.

**Q: How do you check whether a string is empty or contains only whitespace?**
A: `str.trim() === ""` or `!str.trim()`.

**Q: What does `array.filter(Boolean)` do?**
A: Passes each element to `Boolean` and keeps only truthy ones, removing `0`, `""`, `null`, `undefined`, `NaN`, and `false`. Be careful if `0` is a valid value.

## 7. Common Mistakes and Best Practices

- **Mistake:** `if (!value)` when `0` or `""` are valid values.
- **Mistake:** assuming empty arrays or objects are falsy.
- **Mistake:** `value || default` when `0`, `""`, or `false` are valid; use `value ?? default`.
- **Best practice:** be explicit: `value === undefined`, `value == null`, `array.length === 0`.

## 8. Key Takeaways

- Exactly eight falsy values: `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`.
- All objects, including `[]` and `{}`, are truthy.
- `"0"` and `"false"` are truthy strings.
- Truthiness checks can wrongly reject `0` and `""`; use explicit checks.
- Truthiness is not the same as `== true`.

## References

- [MDN: Truthy (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Truthy)
- [MDN: Falsy (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Falsy)
- [JavaScript.info: Logical operators](https://javascript.info/logical-operators)
