# Question 45: Common String Methods

## 1. Interview Question

What are the most commonly used string methods in JavaScript? Are strings mutable? What is the difference between `slice`, `substring`, and `substr`?

## 2. Short Interview Answer

Strings are **immutable primitives**: every string method returns a **new** string and never changes the original. Common methods include `toUpperCase`/`toLowerCase`, `trim`/`trimStart`/`trimEnd`, `includes`, `startsWith`, `endsWith`, `indexOf`, `slice`, `substring`, `split`, `replace`/`replaceAll`, `padStart`/`padEnd`, `repeat`, and `at`. `slice(start, end)` supports negative indexes (counting from the end); `substring(start, end)` treats negatives as `0` and swaps arguments if `start > end`; `substr(start, length)` is a deprecated legacy method that should not be used. Use `split` to turn a string into an array and `join` to turn an array back into a string.

## 3. Detailed Explanation

### Strings are immutable

```javascript
const name = "ada";
name.toUpperCase(); // returns "ADA"
console.log(name);  // "ada" (unchanged)
```

You must store the result: `const upper = name.toUpperCase();`. Even `name[0] = "A"` does nothing (and throws a `TypeError` in strict mode).

### How primitives have methods

Strings are primitives, but you can call methods on them because JavaScript temporarily wraps the primitive in a `String` object (called **autoboxing**), calls the method from `String.prototype`, and then discards the wrapper.

### Method reference

| Category | Method | Example | Result |
|---|---|---|---|
| Case | `toUpperCase()`, `toLowerCase()` | `"Hi".toLowerCase()` | `"hi"` |
| Whitespace | `trim()`, `trimStart()`, `trimEnd()` | `"  hi ".trim()` | `"hi"` |
| Search | `includes(s)` | `"hello".includes("ell")` | `true` |
| | `startsWith(s)`, `endsWith(s)` | `"file.js".endsWith(".js")` | `true` |
| | `indexOf(s)`, `lastIndexOf(s)` | `"banana".indexOf("a")` | `1` |
| Extract | `slice(start, end)` | `"hello".slice(1, 3)` | `"el"` |
| | `substring(start, end)` | `"hello".substring(1, 3)` | `"el"` |
| | `at(index)` | `"hello".at(-1)` | `"o"` |
| Split/Join | `split(separator)` | `"a,b".split(",")` | `["a", "b"]` |
| Replace | `replace(pattern, replacement)` | `"a-a".replace("a", "b")` | `"b-a"` (first only) |
| | `replaceAll(pattern, replacement)` | `"a-a".replaceAll("a", "b")` | `"b-b"` |
| Padding | `padStart(len, char)`, `padEnd(len, char)` | `"7".padStart(3, "0")` | `"007"` |
| Repeat | `repeat(n)` | `"ab".repeat(3)` | `"ababab"` |
| Compare | `localeCompare(other)` | `"a".localeCompare("b")` | `-1` |

### `slice` vs `substring` vs `substr`

| Method | Arguments | Negative values | `start > end` |
|---|---|---|---|
| `slice(start, end)` | Start and end index (exclusive) | Counted from the end | Returns `""` |
| `substring(start, end)` | Start and end index (exclusive) | Treated as `0` | Swaps the arguments |
| `substr(start, length)` | Start and **length** | Start counted from end | — |

`substr` is a legacy feature (Annex B of the specification). Use `slice` in new code.

## 4. Code Examples

### Example 1: Cleaning and normalizing input

```javascript
const rawEmail = "  Ada.Lovelace@Example.COM  ";
const email = rawEmail.trim().toLowerCase();

console.log(email); // "ada.lovelace@example.com"
console.log(rawEmail.length, email.length); // 28 24
```

**Explanation:** methods are chained because each returns a new string. The original `rawEmail` remains unchanged. Normalizing emails before saving or comparing prevents duplicate accounts like `Ada@x.com` and `ada@x.com`.

### Example 2: `slice` vs `substring`

```javascript
const text = "JavaScript";

console.log(text.slice(0, 4));       // "Java"
console.log(text.slice(-6));         // "Script" (last 6 characters)
console.log(text.substring(0, 4));   // "Java"
console.log(text.substring(-6));     // "JavaScript" (negative treated as 0)
console.log(text.slice(4, 0));       // "" (start > end)
console.log(text.substring(4, 0));   // "Java" (arguments swapped)
```

**Explanation:** `slice` with a negative index counts from the end, which is often what you want. `substring` has surprising behaviors with negative or reversed arguments.

### Example 3: Searching

```javascript
const filename = "report-2024.final.pdf";

console.log(filename.includes("2024"));     // true
console.log(filename.startsWith("report")); // true
console.log(filename.endsWith(".pdf"));     // true

const extension = filename.slice(filename.lastIndexOf(".") + 1);
console.log(extension); // "pdf"

console.log(filename.indexOf("xyz")); // -1 (not found)
```

**Explanation:** `includes`/`startsWith`/`endsWith` return booleans and are clearer than `indexOf(...) !== -1`. `lastIndexOf(".")` finds the last dot, so files with multiple dots are handled correctly.

### Example 4: `split`, `join`, `replace`, `replaceAll`

```javascript
const csvRow = "Ada,36,London";
const [name, age, city] = csvRow.split(",");
console.log(name, Number(age), city); // "Ada" 36 "London"

const slug = "Hello World From JS".toLowerCase().split(" ").join("-");
console.log(slug); // "hello-world-from-js"

const message = "error: disk full; error: retrying";
console.log(message.replace("error", "warning"));    // "warning: disk full; error: retrying"
console.log(message.replaceAll("error", "warning")); // "warning: disk full; warning: retrying"
```

**Explanation:** with a string pattern, `replace` changes only the **first** match; `replaceAll` (ES2021) changes all matches. With a regular expression, `replace` with the `g` flag also replaces all: `message.replace(/error/g, "warning")`.

### Example 5: Padding and formatting

```javascript
const invoiceNumber = 42;
console.log(String(invoiceNumber).padStart(6, "0")); // "000042"

const card = "4111111111111111";
const masked = card.slice(-4).padStart(card.length, "*");
console.log(masked); // "************1111"

const items = [["Apples", 3], ["Bananas", 12]];
for (const [label, qty] of items) {
  console.log(label.padEnd(10, ".") + String(qty).padStart(3));
}
// Apples....  3
// Bananas... 12
```

**Explanation:** `padStart`/`padEnd` add characters until the string reaches the target length. Useful for IDs, masking sensitive numbers, and aligning text output in CLIs.

### Example 6: Unicode caution

```javascript
const emoji = "👍";
console.log(emoji.length);      // 2 (two UTF-16 code units)
console.log([...emoji].length); // 1 (spread iterates by code point)
```

**Explanation:** JavaScript strings are sequences of UTF-16 code units. Some characters (many emoji, some Asian scripts) use two code units, so `length` can be larger than the number of visible characters. Spreading a string or using `Array.from` splits by code points, which is closer to what users see (complex emoji sequences can still contain several code points; `Intl.Segmenter` handles those).

## 5. Real-World Use Cases

- **Form handling:** trimming, lowercasing emails, validating with `includes` or regex.
- **URL slugs:** `title.toLowerCase().trim().replaceAll(" ", "-")`.
- **File handling:** checking extensions with `endsWith`.
- **Data import:** parsing CSV lines with `split` (real CSV with quoted commas needs a proper parser).
- **Display formatting:** padding invoice numbers, masking card numbers, truncating long text: `text.length > 100 ? text.slice(0, 97) + "..." : text`.

## 6. Common Interview Follow-Up Questions

**Q: Are strings mutable in JavaScript?**
A: No. All string methods return new strings.

**Q: How do you reverse a string?**
A: `[...str].reverse().join("")`. Spreading handles most Unicode characters better than `str.split("")`.

**Q: How do you capitalize the first letter?**
A: `str.charAt(0).toUpperCase() + str.slice(1)`.

**Q: What is the difference between `replace` and `replaceAll`?**
A: With a string pattern, `replace` changes only the first match; `replaceAll` changes every match.

## 7. Common Mistakes and Best Practices

- **Mistake:** calling a string method without storing its result.
- **Mistake:** using deprecated `substr`.
- **Mistake:** assuming `length` equals the number of visible characters for emoji.
- **Mistake:** case-sensitive comparisons of user input.
- **Best practice:** normalize input (trim, lowercase) at the boundary.
- **Best practice:** use `localeCompare` or `Intl.Collator` for user-facing sorting.

## 8. Key Takeaways

- Strings are immutable; methods return new strings.
- Prefer `slice` over `substring`; avoid `substr`.
- Use `includes`, `startsWith`, and `endsWith` for readable searches.
- `replace` with a string changes only the first match; use `replaceAll` for all.
- `split`/`join` convert between strings and arrays.

## References

- [MDN: String](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String)
- [MDN: String.prototype.slice()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/slice)
- [MDN: String.prototype.replaceAll()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replaceAll)
- [JavaScript.info: Strings](https://javascript.info/string)
