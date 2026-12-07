# Question 16: What Is `NaN`?

## 1. Interview Question

What is `NaN` in JavaScript? Why is `NaN === NaN` false, and how do you correctly check for `NaN`?

## 2. Short Interview Answer

`NaN` stands for "Not a Number". It is a special value of the **number** type (`typeof NaN` is `"number"`) that represents the result of an invalid or undefined numeric operation, such as `Number("abc")`, `0 / 0`, or `Math.sqrt(-1)`. It comes from the IEEE 754 floating-point standard, which says `NaN` is **not equal to anything, including itself**. So `NaN === NaN` is `false`. To check for it, use `Number.isNaN(value)` (or `Object.is(value, NaN)`). Avoid the global `isNaN()`, because it first converts its argument to a number, so `isNaN("hello")` is `true` even though `"hello"` is a string, not `NaN`.

## 3. Detailed Explanation

### How `NaN` is produced

| Operation | Result |
|---|---|
| `Number("abc")` | `NaN` |
| `parseInt("hello", 10)` | `NaN` |
| `0 / 0` | `NaN` |
| `Infinity - Infinity` | `NaN` |
| `Math.sqrt(-1)` | `NaN` |
| `undefined + 1` | `NaN` |
| `NaN + 5` | `NaN` (it spreads through calculations) |

Note: dividing a non-zero number by zero does **not** give `NaN`. `1 / 0` is `Infinity` and `-1 / 0` is `-Infinity`.

### `NaN` is "contagious"

Any arithmetic involving `NaN` produces `NaN`. One bad value early in a calculation can turn the entire result into `NaN`, which then shows up in the UI as the text "NaN".

### Why `NaN !== NaN`

JavaScript numbers follow the IEEE 754 floating-point standard. That standard defines `NaN` as unequal to every value, including itself. The reasoning: two invalid results are not necessarily "the same" invalid result (`0/0` and `Math.sqrt(-1)` are both `NaN`, but for different reasons).

A consequence: `NaN` is the **only** JavaScript value where `x !== x` is `true`.

### Checking methods compared

| Check | `NaN` | `"hello"` | `undefined` | `"42"` |
|---|---|---|---|---|
| `x === NaN` | `false` ❌ | `false` | `false` | `false` |
| `isNaN(x)` (global) | `true` | `true` ⚠️ | `true` ⚠️ | `false` |
| `Number.isNaN(x)` | `true` | `false` | `false` | `false` |
| `Object.is(x, NaN)` | `true` | `false` | `false` | `false` |

- The global `isNaN(x)` answers "would `x` become `NaN` if converted to a number?".
- `Number.isNaN(x)` (ES2015) answers "is `x` the actual `NaN` value?". This is almost always what you want.

## 4. Code Examples

### Example 1: Producing and detecting `NaN`

```javascript
const result = Number("12abc");

console.log(result);               // NaN
console.log(typeof result);        // "number"
console.log(result === NaN);       // false: never works
console.log(Number.isNaN(result)); // true
console.log(Object.is(result, NaN)); // true
```

**Explanation:** `Number("12abc")` cannot parse the whole string, so it returns `NaN`. Comparing with `===` never detects `NaN`; use `Number.isNaN` or `Object.is`.

### Example 2: Global `isNaN` vs `Number.isNaN`

```javascript
console.log(isNaN("hello"));        // true  ("hello" → NaN after conversion)
console.log(Number.isNaN("hello")); // false ("hello" is a string, not NaN)

console.log(isNaN(undefined));        // true
console.log(Number.isNaN(undefined)); // false

console.log(isNaN(""));        // false ("" → 0)
console.log(Number.isNaN("")); // false
```

**Explanation:** the global `isNaN` converts first, which produces misleading results. `Number.isNaN` performs no conversion.

### Example 3: Protecting calculations from `NaN`

```javascript
const cartItems = [
  { name: "Book", price: 12.5, quantity: 2 },
  { name: "Pen", price: "free", quantity: 3 }, // bad data
];

const naiveTotal = cartItems.reduce(
  (sum, item) => sum + item.price * item.quantity,
  0
);
console.log(naiveTotal); // NaN: one bad value ruined the total

const safeTotal = cartItems.reduce((sum, item) => {
  const price = Number(item.price);
  if (!Number.isFinite(price)) {
    console.warn(`Invalid price for ${item.name}:`, item.price);
    return sum; // skip invalid item
  }
  return sum + price * item.quantity;
}, 0);
console.log(safeTotal); // 25
```

**Explanation**

- `"free" * 3` is `NaN`, and `25 + NaN` is `NaN`, so the naive total becomes `NaN`.
- The safe version converts the price and validates it with `Number.isFinite`, which returns `false` for `NaN`, `Infinity`, and `-Infinity`.
- Logging a warning instead of silently skipping helps find bad data.

### Example 4: `NaN` in arrays

```javascript
const values = [1, NaN, 3];

console.log(values.indexOf(NaN));  // -1 (uses ===)
console.log(values.includes(NaN)); // true (uses SameValueZero)
console.log(values.findIndex(Number.isNaN)); // 1
```

**Explanation:** `indexOf` uses strict equality, so it can never find `NaN`. `includes` uses the "SameValueZero" algorithm, which treats `NaN` as equal to itself.

## 5. Real-World Use Cases

- **Form validation:** detect invalid numeric input before submitting.
- **Financial and analytics dashboards:** prevent "NaN" from appearing in totals and charts.
- **Parsing API data:** numbers sometimes arrive as strings or `null`; validate after conversion.
- **Query parameters:** `Number(searchParams.get("page"))` is `0` when the parameter is missing (`Number(null)` is `0`) and `NaN` when it is invalid text; handle both.

## 6. Common Interview Follow-Up Questions

**Q: What is `typeof NaN`?**
A: `"number"`. `NaN` is a special numeric value.

**Q: How can you check for `NaN` without `Number.isNaN`?**
A: `x !== x` is `true` only for `NaN`. It works but is less readable.

**Q: What is the difference between `Number.isNaN` and `Number.isFinite`?**
A: `Number.isNaN` is true only for `NaN`. `Number.isFinite` is true only for real, finite numbers. It is false for `NaN`, `Infinity`, `-Infinity`, and non-numbers.

**Q: Is `[NaN].includes(NaN)` true?**
A: Yes, because `includes` uses SameValueZero.

## 7. Common Mistakes and Best Practices

- **Mistake:** `if (value === NaN)`, which never matches.
- **Mistake:** using global `isNaN` on non-numbers.
- **Mistake:** not validating numbers before calculations, so `NaN` appears in the UI.
- **Best practice:** use `Number.isNaN` or `Number.isFinite`.
- **Best practice:** validate at the boundaries where data enters your application.

## 8. Key Takeaways

- `NaN` is a number value meaning "invalid numeric result".
- `NaN` is not equal to anything, including itself.
- Use `Number.isNaN()` or `Object.is()`, not `===` or global `isNaN()`.
- `NaN` spreads through arithmetic; validate inputs with `Number.isFinite`.
- `includes` finds `NaN`; `indexOf` does not.

## References

- [MDN: NaN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/NaN)
- [MDN: Number.isNaN()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isNaN)
- [MDN: Equality comparisons and sameness](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness)
