# Question 20: Comparison Operators

## 1. Interview Question

How do the comparison operators `<`, `>`, `<=`, and `>=` work in JavaScript? How are strings compared, and what happens when you compare values of different types?

## 2. Short Interview Answer

The relational operators `<`, `>`, `<=`, `>=` return a boolean. If **both** operands are strings, they are compared **lexicographically** (character by character using UTF-16 code units), so `"apple" < "banana"` is `true`, but `"10" < "9"` is also `true` and `"Z" < "a"` is `true` (uppercase letters have smaller codes). Otherwise, both operands are converted to **numbers** first: `"10" > 9` is `true`, `null >= 0` is `true`, and any comparison with `NaN` or `undefined` is `false`. For human-friendly string sorting, use `localeCompare` or `Intl.Collator`. For sorting numbers, always pass a compare function to `sort`.

## 3. Detailed Explanation

### The operators

| Operator | Meaning |
|---|---|
| `<` | less than |
| `>` | greater than |
| `<=` | less than or equal |
| `>=` | greater than or equal |
| `===` / `!==` | strict equality / inequality |
| `==` / `!=` | loose equality / inequality |

### How relational comparison works (simplified)

1. Convert both operands to primitives.
2. If **both** are strings → compare them character by character.
3. Otherwise → convert both to numbers and compare numerically.
4. If either side becomes `NaN` → the result is `false`.

### Lexicographic string comparison

Strings are compared one character at a time, using each character's numeric UTF-16 code:

- `"a"` is 97, `"b"` is 98, `"A"` is 65, `"Z"` is 90, `"0"` is 48, `"9"` is 57.
- The first differing character decides the result.
- If one string is a prefix of the other, the shorter string is smaller (`"app" < "apple"`).

| Expression | Result | Reason |
|---|---|---|
| `"apple" < "banana"` | `true` | `"a"` (97) < `"b"` (98) |
| `"Zebra" < "apple"` | `true` | `"Z"` (90) < `"a"` (97) |
| `"10" < "9"` | `true` | `"1"` (49) < `"9"` (57) |
| `"10" < 9` | `false` | Number comparison: `10 < 9` |

### Strange cases with `null` and `undefined`

| Expression | Result | Reason |
|---|---|---|
| `null > 0` | `false` | `null` → `0`; `0 > 0` is false |
| `null == 0` | `false` | Loose equality has special rules for `null` |
| `null >= 0` | `true` | `null` → `0`; `0 >= 0` is true |
| `undefined > 0` | `false` | `undefined` → `NaN` |
| `undefined < 0` | `false` | `NaN` comparisons are always false |
| `undefined == 0` | `false` | Special rule for `undefined` |

The lesson: relational operators and `==` use **different** conversion rules. Do not compare values that might be `null` or `undefined` without checking first.

## 4. Code Examples

### Example 1: String vs number comparison

```javascript
console.log("10" < "9");  // true  (string comparison: "1" < "9")
console.log("10" < 9);    // false (number comparison: 10 < 9)
console.log(10 < 9);      // false
console.log("abc" < "abd"); // true (third character: "c" < "d")
console.log("a" < "B");   // false (97 < 66 is false)
```

**Explanation:** whenever both sides are strings, JavaScript does **not** convert them to numbers. This is a common bug when comparing values from forms or CSV files, which are strings.

### Example 2: Sorting numbers correctly

```javascript
const scores = [100, 25, 9, 1000];

const wrong = [...scores].sort();
console.log(wrong); // [100, 1000, 25, 9]

const ascending = [...scores].sort((a, b) => a - b);
console.log(ascending); // [9, 25, 100, 1000]

const descending = [...scores].sort((a, b) => b - a);
console.log(descending); // [1000, 100, 25, 9]
```

**Explanation**

- Without a compare function, `sort` converts elements to strings and compares them lexicographically, so `"1000"` comes before `"25"`.
- The compare function `(a, b) => a - b` returns a negative number if `a` should come first, positive if `b` should come first, and `0` if equal.
- `[...scores]` copies the array first, because `sort` modifies the original array. (ES2023 also offers `toSorted`, which returns a new array.)

### Example 3: Human-friendly string sorting

```javascript
const names = ["émile", "Zoe", "adam", "Bob"];

console.log([...names].sort());
// ['Bob', 'Zoe', 'adam', 'émile'] (code unit order)

console.log([...names].sort((a, b) => a.localeCompare(b)));
// ['adam', 'Bob', 'émile', 'Zoe'] (language-aware order)

const files = ["file10.txt", "file2.txt", "file1.txt"];
const collator = new Intl.Collator(undefined, { numeric: true });
console.log([...files].sort(collator.compare));
// ['file1.txt', 'file2.txt', 'file10.txt']
```

**Explanation**

- Default sorting uses code units: uppercase letters come before lowercase, and accented letters come after `z`.
- `localeCompare` sorts the way people expect in their language.
- `Intl.Collator` with `numeric: true` sorts embedded numbers naturally ("natural sort"). Reusing one collator is faster than calling `localeCompare` repeatedly for large arrays.

### Example 4: Comparing dates

```javascript
const start = new Date("2024-01-01");
const end = new Date("2024-06-01");

console.log(start < end);   // true (dates are converted to timestamps)
console.log(start === new Date("2024-01-01")); // false (different objects)
console.log(start.getTime() === new Date("2024-01-01").getTime()); // true
```

**Explanation:** relational operators convert `Date` objects to numbers (milliseconds since 1970), so `<` and `>` work. But `===` compares references; compare `getTime()` values to check equality.

## 5. Real-World Use Cases

- **Tables and lists:** sorting by price, name, or date in admin dashboards.
- **Validation:** checking ranges, such as `age >= 18 && age <= 120`.
- **Scheduling:** comparing dates for deadlines and expirations.
- **Search UIs:** locale-aware sorting of names in international applications.
- **Version checks:** never compare version strings like `"1.10.0" < "1.9.0"` lexicographically; split and compare numerically or use a semver library.

## 6. Common Interview Follow-Up Questions

**Q: Why does `[10, 9, 1].sort()` return `[1, 10, 9]`?**
A: The default sort compares elements as strings. Use `sort((a, b) => a - b)` for numbers.

**Q: Why is `null >= 0` true but `null == 0` false?**
A: Relational operators convert `null` to `0`, but `==` has a special rule: `null` only loosely equals `undefined`.

**Q: How do you compare two dates for equality?**
A: Compare their timestamps: `a.getTime() === b.getTime()`.

## 7. Common Mistakes and Best Practices

- **Mistake:** comparing numeric strings without converting.
- **Mistake:** calling `sort()` on numbers without a compare function.
- **Mistake:** comparing `Date` objects with `===`.
- **Mistake:** comparing version strings lexicographically.
- **Best practice:** convert to numbers explicitly; use `localeCompare` or `Intl.Collator` for text.
- **Best practice:** copy arrays before sorting (or use `toSorted`) to avoid mutation.

## 8. Key Takeaways

- Two strings are compared lexicographically; otherwise values are converted to numbers.
- `"10" < "9"` is `true`; `"10" < 9` is `false`.
- Any relational comparison involving `NaN` (or `undefined`) is `false`.
- Default `sort()` compares as strings; always pass a compare function for numbers.
- Use `localeCompare`/`Intl.Collator` for human-friendly text sorting.

## References

- [MDN: Less than (<)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Less_than)
- [MDN: Array.prototype.sort()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)
- [MDN: Intl.Collator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator)
- [JavaScript.info: Comparisons](https://javascript.info/comparison)
