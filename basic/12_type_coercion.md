# Question 12: Type Coercion (Implicit Type Conversion)

## 1. Interview Question

What is type coercion in JavaScript? Explain why `"5" + 1` is `"51"` but `"5" - 1` is `4`.

## 2. Short Interview Answer

Type coercion is JavaScript **automatically converting a value from one type to another** when an operation expects a different type. There are three target conversions: to **string**, to **number**, and to **boolean**. The `+` operator is special: if either operand is a string (after converting objects to primitives), it performs **string concatenation**, so `"5" + 1` becomes `"51"`. Other arithmetic operators (`-`, `*`, `/`, `%`) only work with numbers, so they convert both operands to numbers: `"5" - 1` is `4`. Loose equality (`==`) and conditions like `if (value)` also trigger coercion. Because coercion can be surprising, prefer `===` and explicit conversions.

## 3. Detailed Explanation

### The three conversions

| Target | Triggered by | Examples |
|---|---|---|
| **String** | `+` with a string, template literals, `String()` | `1 + "2"` → `"12"` |
| **Number** | `-`, `*`, `/`, `%`, unary `+`, `<`/`>` (when not both strings), `==` between different types | `"6" / "2"` → `3` |
| **Boolean** | `if`, `while`, `!`, `&&`, `\|\|`, ternary condition | `if ("hello")` → truthy |

### Number conversion rules

| Value | `Number(value)` |
|---|---|
| `""` (empty string) | `0` |
| `"  42  "` | `42` (whitespace trimmed) |
| `"42px"` | `NaN` |
| `true` / `false` | `1` / `0` |
| `null` | `0` |
| `undefined` | `NaN` |
| `[]` | `0` (`[]` → `""` → `0`) |
| `[5]` | `5` |
| `{}` | `NaN` |

### String conversion rules

| Value | `String(value)` |
|---|---|
| `123` | `"123"` |
| `true` | `"true"` |
| `null` | `"null"` |
| `undefined` | `"undefined"` |
| `[1, 2]` | `"1,2"` |
| `{}` | `"[object Object]"` |

### How `+` decides what to do (simplified)

1. Convert both operands to **primitives** (objects become primitives using `valueOf`/`toString`).
2. If **either** primitive is a string, convert both to strings and **concatenate**.
3. Otherwise, convert both to numbers and **add**.

```mermaid
flowchart TD
    A["a + b"] --> B["Convert objects to primitives"]
    B --> C{"Is either side a string?"}
    C -->|Yes| D["Convert both to strings<br/>and concatenate"]
    C -->|No| E["Convert both to numbers<br/>and add"]
    D --> F["'5' + 1 = '51'"]
    E --> G["true + 1 = 2"]

    classDef str fill:#fde68a,stroke:#b45309,color:#000
    classDef num fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class D,F str
    class E,G num
```

## 4. Code Examples

### Example 1: `+` vs other arithmetic operators

```javascript
console.log("5" + 1);   // "51"  string concatenation
console.log("5" - 1);   // 4     numeric subtraction
console.log("5" * "2"); // 10    both converted to numbers
console.log(1 + 2 + "3"); // "33" evaluated left to right: 3 + "3"
console.log("1" + 2 + 3); // "123" "12" + 3
```

**Explanation**

- `"5" + 1`: one operand is a string, so `1` becomes `"1"` and they are joined.
- `"5" - 1`: subtraction is numeric only, so `"5"` becomes `5`.
- `1 + 2 + "3"`: evaluation goes left to right. `1 + 2` is `3`, then `3 + "3"` is `"33"`.
- `"1" + 2 + 3`: `"1" + 2` is `"12"`, then `"12" + 3` is `"123"`.

### Example 2: A real bug from form input

```javascript
// Values from <input> elements are always strings
const quantityInput = "2";
const priceInput = "10";

const wrongTotal = quantityInput + priceInput;
console.log(wrongTotal); // "210"

const total = Number(quantityInput) * Number(priceInput);
console.log(total); // 20

const sum = Number(quantityInput) + Number(priceInput);
console.log(sum); // 12
```

**Explanation:** DOM input values, URL query parameters, and environment variables are **strings**. Adding them with `+` concatenates. Convert explicitly with `Number()` before doing arithmetic.

### Example 3: Surprising coercions

```javascript
console.log([] + []);         // ""     both become "" then concatenate
console.log([] + {});         // "[object Object]"
console.log(true + true);     // 2      booleans become 1 + 1
console.log(null + 1);        // 1      null becomes 0
console.log(undefined + 1);   // NaN    undefined becomes NaN
console.log("10" > "9");      // false  both strings: compared character by character
console.log("10" > 9);        // true   "10" converted to number 10
```

**Explanation**

- Arrays convert to strings by joining their elements, so an empty array becomes `""`.
- Plain objects convert to `"[object Object]"`.
- When **both** sides of `<` or `>` are strings, JavaScript compares them alphabetically by character code. `"1"` comes before `"9"`, so `"10" > "9"` is `false`.
- When one side is a number, the string is converted to a number first.

**Common mistake:** sorting or comparing numeric strings without converting them first.

## 5. Real-World Use Cases

- **Form handling:** converting input strings to numbers before calculations.
- **Query parameters and environment variables:** `process.env.PORT` is a string; convert it with `Number(process.env.PORT)`.
- **Building strings:** template literals intentionally coerce values to strings: `` `Total: ${total}` ``.
- **Debugging:** recognizing `"[object Object]"` or unexpected `"NaN"` in UI text as signs of accidental coercion.

## 6. Common Interview Follow-Up Questions

**Q: What is the result of `[] == ![]`?**
A: `true`. `![]` is `false` (arrays are truthy). Then `[] == false` converts both sides to numbers: `[]` → `""` → `0`, and `false` → `0`. `0 == 0` is `true`. This is why you should avoid `==`.

**Q: What is the difference between implicit and explicit conversion?**
A: Implicit conversion (coercion) happens automatically during operations. Explicit conversion is when you call `Number()`, `String()`, or `Boolean()` yourself.

**Q: Why is `null + 1` equal to `1` but `undefined + 1` is `NaN`?**
A: `null` converts to `0`, while `undefined` converts to `NaN`.

## 7. Common Mistakes and Best Practices

- **Mistake:** adding values from inputs without converting them.
- **Mistake:** relying on `==` coercion rules.
- **Mistake:** comparing numeric strings with `<` or `>`.
- **Best practice:** convert types explicitly at the point where data enters your code.
- **Best practice:** use `===` and template literals for clarity.

## 8. Key Takeaways

- Coercion converts values to string, number, or boolean automatically.
- `+` concatenates if either side is a string; other math operators convert to numbers.
- `null` → `0`, `undefined` → `NaN`, `""` → `0`, `[]` → `""`.
- Comparing two strings with `<`/`>` is alphabetical, not numeric.
- Be explicit with conversions to avoid bugs.

## References

- [MDN: Type coercion (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Type_coercion)
- [MDN: Addition (+)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Addition)
- [JavaScript.info: Type Conversions](https://javascript.info/type-conversions)
