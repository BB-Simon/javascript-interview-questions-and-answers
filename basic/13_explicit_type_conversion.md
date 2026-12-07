# Question 13: Explicit Type Conversion

## 1. Interview Question

How do you explicitly convert values between types in JavaScript? What is the difference between `Number()`, `parseInt()`, `parseFloat()`, and the unary `+` operator?

## 2. Short Interview Answer

Explicit conversion means converting a value on purpose using `String(value)`, `Number(value)`, or `Boolean(value)` (or `!!value`). For numbers, `Number()` and unary `+` convert the **whole** string and return `NaN` if any part is invalid (`Number("42px")` is `NaN`). `parseInt()` and `parseFloat()` read from the start of the string and **stop at the first invalid character** (`parseInt("42px")` is `42`). Always pass a radix to `parseInt`, for example `parseInt(value, 10)`. For strings, `String(value)` works with `null` and `undefined`, while `value.toString()` throws on them.

## 3. Detailed Explanation

### Converting to numbers

| Input | `Number()` / `+` | `parseInt(x, 10)` | `parseFloat(x)` |
|---|---|---|---|
| `"42"` | `42` | `42` | `42` |
| `"42.7"` | `42.7` | `42` | `42.7` |
| `"42px"` | `NaN` | `42` | `42` |
| `"px42"` | `NaN` | `NaN` | `NaN` |
| `""` | `0` | `NaN` | `NaN` |
| `"  12  "` | `12` | `12` | `12` |
| `null` | `0` | `NaN` | `NaN` |
| `true` | `1` | `NaN` | `NaN` |
| `"0x1A"` | `26` | `0` (with radix 10) | `0` |
| `"1e3"` | `1000` | `1` | `1000` |

Key differences:

- `Number()` is **strict**: the entire string must be a valid number (whitespace around it is allowed).
- `parseInt` and `parseFloat` are **lenient**: they parse as much as possible from the beginning.
- `Number("")` is `0`, which surprises many developers. Empty form inputs become `0`, not `NaN`.
- `parseInt` converts its argument to a string first, so `parseInt(0.0000005)` is `5` because the number becomes the string `"5e-7"`.

### Converting to strings

| Method | `null` | `undefined` | Notes |
|---|---|---|---|
| `String(value)` | `"null"` | `"undefined"` | Safe for any value |
| `value.toString()` | `TypeError` | `TypeError` | Numbers accept a radix: `(255).toString(16)` → `"ff"` |
| `` `${value}` `` | `"null"` | `"undefined"` | Template literal |
| `value + ""` | `"null"` | `"undefined"` | Works, but less readable |

### Converting to booleans

`Boolean(value)` or `!!value` converts using the **truthy/falsy** rules. Only these values are falsy: `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`. Everything else is truthy, including `"0"`, `"false"`, `[]`, and `{}`.

## 4. Code Examples

### Example 1: Parsing user input safely

```javascript
function parseQuantity(input) {
  const trimmed = input.trim();
  if (trimmed === "") return null;          // treat empty input as "no value"

  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 0) {
    return null;                            // reject decimals, negatives, NaN
  }
  return value;
}

console.log(parseQuantity("3"));    // 3
console.log(parseQuantity(" 10 ")); // 10
console.log(parseQuantity(""));     // null
console.log(parseQuantity("2.5"));  // null
console.log(parseQuantity("5abc")); // null
```

**Explanation**

1. `trim()` removes surrounding whitespace.
2. We handle the empty string first because `Number("")` would return `0`, which might be wrongly accepted.
3. `Number(trimmed)` converts strictly; `"5abc"` becomes `NaN`.
4. `Number.isInteger(value)` returns `false` for `NaN` and decimals, so one check rejects both.

**Common mistake:** using `parseInt("5abc", 10)`, which returns `5` and silently accepts bad input.

### Example 2: `parseInt` pitfalls

```javascript
console.log(parseInt("08"));        // 8 (modern engines use base 10 here)
console.log(parseInt("0x10"));      // 16 (a "0x" prefix means hexadecimal)
console.log(parseInt("0x10", 10));  // 0  (stops at "x" when the radix is 10)
console.log(["1", "2", "3"].map(parseInt)); // [1, NaN, NaN]
console.log(["1", "2", "3"].map(Number));   // [1, 2, 3]
```

**Explanation**

- Without a radix, `parseInt` guesses the base from the prefix (`0x` means base 16). Always pass `10` to be explicit.
- `map(parseInt)` is a famous trap. `map` calls the callback with `(element, index, array)`, so it runs `parseInt("1", 0)`, `parseInt("2", 1)`, and `parseInt("3", 2)`. A radix of `0` means "guess" (base 10 → `1`). Radix `1` is invalid → `NaN`. In radix `2`, the digit `3` is invalid → `NaN`.
- `map(Number)` works because `Number` ignores extra arguments.

### Example 3: String and boolean conversion

```javascript
const values = [0, "", "0", null, undefined, [], {}, NaN];

const asBooleans = values.map(Boolean);
console.log(asBooleans);
// [false, false, true, false, false, true, true, false]

console.log(String(null));        // "null"
console.log((255).toString(16));  // "ff"
console.log((255).toString(2));   // "11111111"

try {
  const missing = null;
  missing.toString();
} catch (error) {
  console.log(error.name); // "TypeError"
}
```

**Explanation**

- `"0"`, `[]`, and `{}` are truthy. Only the listed falsy values convert to `false`.
- `String(null)` is safe, while calling `.toString()` on `null` throws.
- `toString(radix)` on numbers converts to other bases (16 = hexadecimal, 2 = binary).

## 5. Real-World Use Cases

- **Form validation:** convert and validate numeric input from `<input>` elements, which always return strings.
- **Environment configuration:** `const port = Number(process.env.PORT ?? 3000);`
- **Parsing CSS values:** `parseFloat("12.5px")` → `12.5` when reading computed styles.
- **API query parameters:** `URLSearchParams` returns strings; convert page numbers and limits explicitly.
- **Feature flags:** environment variables like `"false"` are truthy strings. Compare explicitly: `process.env.FEATURE === "true"`.

## 6. Common Interview Follow-Up Questions

**Q: Why does `["1", "2", "3"].map(parseInt)` return `[1, NaN, NaN]`?**
A: `map` passes the index as the second argument, which `parseInt` treats as the radix.

**Q: What is the difference between `Number.parseFloat` and the global `parseFloat`?**
A: They are the same function. `Number.parseFloat` was added in ES2015 to reduce the use of global functions.

**Q: Why is `Boolean("false")` true?**
A: Any non-empty string is truthy. The content of the string does not matter.

**Q: How do you convert a string to a number safely?**
A: Use `Number(value)` and check the result with `Number.isNaN` or `Number.isFinite`, after handling the empty-string case.

## 7. Common Mistakes and Best Practices

- **Mistake:** calling `parseInt` without a radix.
- **Mistake:** forgetting that `Number("")` is `0`.
- **Mistake:** treating the string `"false"` as falsy.
- **Mistake:** calling `.toString()` on values that might be `null` or `undefined`.
- **Best practice:** use `Number()` for strict numeric input and `parseFloat()` only when you intentionally want to strip units.
- **Best practice:** validate after converting with `Number.isFinite` or `Number.isInteger`.

## 8. Key Takeaways

- Use `String()`, `Number()`, and `Boolean()` for explicit conversions.
- `Number()` is strict; `parseInt`/`parseFloat` are lenient and stop at invalid characters.
- Always pass a radix to `parseInt`.
- `Number("")` is `0`, and `"0"` and `"false"` are truthy strings.
- Validate converted numbers with `Number.isFinite` or `Number.isInteger`.

## References

- [MDN: Number() constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/Number)
- [MDN: parseInt()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseInt)
- [MDN: String() constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/String)
- [JavaScript.info: Type Conversions](https://javascript.info/type-conversions)
