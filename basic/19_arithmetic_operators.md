# Question 19: Arithmetic Operators and Number Precision

## 1. Interview Question

What arithmetic operators does JavaScript provide? Why does `0.1 + 0.2` not equal `0.3`, and how do you handle money and large integers correctly?

## 2. Short Interview Answer

JavaScript provides `+`, `-`, `*`, `/`, `%` (remainder), `**` (exponentiation), `++` and `--` (increment/decrement), and unary `+` and `-`. All regular numbers are 64-bit floating-point values (IEEE 754 "double precision"). Many decimal fractions like `0.1` cannot be represented exactly in binary, so `0.1 + 0.2` is `0.30000000000000004`. To compare decimals, check whether the difference is smaller than a tiny tolerance (`Number.EPSILON`). For money, store values in the smallest unit (cents) as integers, or use a decimal library. Integers are exact only up to `Number.MAX_SAFE_INTEGER` (2^53 − 1); beyond that, use `BigInt`.

## 3. Detailed Explanation

### Operators

| Operator | Name | Example | Result |
|---|---|---|---|
| `+` | Addition (or string concatenation) | `5 + 2` | `7` |
| `-` | Subtraction | `5 - 2` | `3` |
| `*` | Multiplication | `5 * 2` | `10` |
| `/` | Division | `5 / 2` | `2.5` |
| `%` | Remainder | `5 % 2` | `1` |
| `**` | Exponentiation | `2 ** 3` | `8` |
| `++` | Increment | `x++` / `++x` | adds 1 |
| `--` | Decrement | `x--` / `--x` | subtracts 1 |
| unary `-` | Negation | `-x` | |
| unary `+` | Convert to number | `+"3"` | `3` |

Compound assignment operators combine an operation with assignment: `+=`, `-=`, `*=`, `/=`, `%=`, `**=`.

### Prefix vs postfix

- `x++` (postfix) returns the **old** value, then increments.
- `++x` (prefix) increments, then returns the **new** value.

### `%` is remainder, not modulo

The sign of the result follows the **left** operand: `-7 % 3` is `-1`, not `2`. A true mathematical modulo for negative numbers requires `((n % m) + m) % m`.

### Division by zero

Dividing by zero does not throw: `5 / 0` is `Infinity`, `-5 / 0` is `-Infinity`, and `0 / 0` is `NaN`.

### Why `0.1 + 0.2 !== 0.3`

Computers store numbers in binary. Just as `1/3` cannot be written exactly in decimal (`0.3333...`), `0.1` cannot be written exactly in binary. It is stored as the nearest possible binary value. Adding two approximations produces a tiny error:

```text
0.1 + 0.2 = 0.30000000000000004
```

This is not a JavaScript bug. It happens in every language that uses IEEE 754 doubles (Python, Java, C, and others).

### Safe integer range

Doubles have 53 bits of precision for the digits of a number. Integers between `-(2^53 - 1)` and `2^53 - 1` (`Number.MAX_SAFE_INTEGER`, which is `9007199254740991`) are represented exactly. Beyond this range, some integers cannot be represented, and calculations silently lose precision.

### BigInt

`BigInt` (ES2020) represents integers of any size. Write a BigInt with an `n` suffix (`123n`) or with `BigInt("123")`. You cannot mix BigInt and Number in arithmetic without converting explicitly.

## 4. Code Examples

### Example 1: Basic operators and prefix vs postfix

```javascript
let count = 5;

console.log(count++); // 5 (returns old value, then count becomes 6)
console.log(count);   // 6
console.log(++count); // 7 (increments first, then returns)

console.log(10 % 3);  // 1
console.log(-7 % 3);  // -1 (sign follows the left operand)
console.log(2 ** 10); // 1024
console.log(7 / 2);   // 3.5 (no integer division)
console.log(Math.trunc(7 / 2)); // 3 (integer part)
```

**Explanation:** JavaScript has no separate integer division operator. Use `Math.trunc` (toward zero) or `Math.floor` (toward negative infinity) when you need an integer result.

**Best practice:** prefer `count += 1` over `count++` in standalone statements when readability matters. Many style guides discourage `++` because of the prefix/postfix confusion.

### Example 2: Floating-point comparison

```javascript
const sum = 0.1 + 0.2;

console.log(sum);         // 0.30000000000000004
console.log(sum === 0.3); // false

function nearlyEqual(a, b, epsilon = Number.EPSILON) {
  return Math.abs(a - b) < epsilon;
}

console.log(nearlyEqual(sum, 0.3)); // true
console.log(sum.toFixed(2));        // "0.30" (string, for display)
```

**Explanation**

- `Number.EPSILON` is the smallest difference between `1` and the next representable number (about `2.22e-16`). It is a good tolerance for values close to 1. For larger values, scale the tolerance, for example `epsilon * Math.max(Math.abs(a), Math.abs(b))`.
- `toFixed(2)` rounds for **display** and returns a **string**.

### Example 3: Money in integer cents

```javascript
// Bad: floating-point dollars
const badTotal = 1.1 + 2.2;
console.log(badTotal); // 3.3000000000000003

// Good: integer cents
const pricesInCents = [110, 220];
const totalCents = pricesInCents.reduce((sum, cents) => sum + cents, 0);
console.log(totalCents); // 330

const formatted = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format(totalCents / 100);
console.log(formatted); // "$3.30"
```

**Explanation:** integer arithmetic is exact (within the safe range), so storing cents avoids rounding errors. Convert to dollars only for display, and use `Intl.NumberFormat` for correct currency formatting.

### Example 4: Large integers and BigInt

```javascript
console.log(Number.MAX_SAFE_INTEGER);     // 9007199254740991
console.log(9007199254740992 === 9007199254740993); // true (precision lost!)

const big = 9007199254740993n;
console.log(big + 1n); // 9007199254740994n

try {
  console.log(big + 1); // mixing BigInt and Number
} catch (error) {
  console.log(error.name); // "TypeError"
}
```

**Explanation:** `9007199254740993` cannot be represented as a double, so it is rounded to `9007199254740992`, and the two literals compare equal. BigInt keeps exact values but cannot be mixed with Number in arithmetic.

**Real-world gotcha:** large database IDs (for example, 64-bit IDs from Twitter/X or Snowflake-style IDs) lose precision when parsed with `JSON.parse`. APIs usually send them as strings for this reason.

## 5. Real-World Use Cases

- **E-commerce and fintech:** prices stored in cents (Stripe's API uses the smallest currency unit).
- **Pagination:** `Math.ceil(totalItems / pageSize)` to compute page counts.
- **Cyclic indexes:** `(index + 1) % items.length` for carousels and round-robin selection.
- **Large IDs:** keep 64-bit IDs as strings or BigInt.
- **Scientific and chart calculations:** use tolerance-based comparisons.

## 6. Common Interview Follow-Up Questions

**Q: How do you round a number to 2 decimal places?**
A: For display: `num.toFixed(2)` (returns a string) or `Intl.NumberFormat`. For a numeric result: `Math.round(num * 100) / 100`, keeping in mind floating-point limits for edge cases.

**Q: What is `Number.MAX_SAFE_INTEGER`?**
A: `2^53 − 1`, the largest integer that can be represented exactly and safely compared.

**Q: What is the result of `"3" * "4"`?**
A: `12`, because `*` converts both strings to numbers.

**Q: What does `5 / 0` return?**
A: `Infinity`. It does not throw an error.

## 7. Common Mistakes and Best Practices

- **Mistake:** comparing floating-point results with `===`.
- **Mistake:** storing money as floating-point dollars.
- **Mistake:** expecting `%` to behave like mathematical modulo for negative numbers.
- **Mistake:** parsing large integer IDs as numbers.
- **Best practice:** use integer cents or a decimal library for money.
- **Best practice:** use `Intl.NumberFormat` for displaying numbers and currencies.

## 8. Key Takeaways

- All regular numbers are 64-bit floating-point values.
- `0.1 + 0.2 !== 0.3` because of binary representation; compare with a tolerance.
- `%` is remainder; the sign follows the left operand.
- Integers are exact only up to `Number.MAX_SAFE_INTEGER`; use BigInt beyond that.
- Store money as integers in the smallest currency unit.

## References

- [MDN: Arithmetic operators](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators#arithmetic_operators)
- [MDN: Number.EPSILON](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/EPSILON)
- [MDN: BigInt](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt)
- [JavaScript.info: Numbers](https://javascript.info/number)
