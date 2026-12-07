# Question 26: Loops in JavaScript

## 1. Interview Question

What types of loops does JavaScript have? What is the difference between `for...of` and `for...in`, and when should you use each loop or an array method like `forEach`?

## 2. Short Interview Answer

JavaScript has `for`, `while`, `do...while`, `for...of`, and `for...in`, plus array methods like `forEach` and `map`. Use a classic `for` loop when you need the index or custom stepping. Use `while` when the number of iterations is unknown. `do...while` always runs at least once. `for...of` (ES2015) iterates over the **values** of any iterable: arrays, strings, `Map`, `Set`. `for...in` iterates over the **enumerable property keys** (as strings) of an object, including inherited ones, so it is meant for objects, not arrays. `forEach` is convenient but cannot be stopped with `break` and does not wait for `async` callbacks; use `for...of` when you need `break` or sequential `await`.

## 3. Detailed Explanation

### Loop overview

| Loop | Iterates over | Can `break`? | Typical use |
|---|---|---|---|
| `for` | Counter you control | Yes | Index-based loops, custom steps |
| `while` | While condition is true | Yes | Unknown number of iterations |
| `do...while` | At least once, then while true | Yes | Retry/prompt loops |
| `for...of` | **Values** of an iterable | Yes | Arrays, strings, Maps, Sets |
| `for...in` | **Keys** of an object (strings) | Yes | Plain object properties |
| `array.forEach` | Each array element | No | Simple side effects |

### `for...of` vs `for...in`

```javascript
const fruits = ["apple", "banana"];

for (const value of fruits) console.log(value); // "apple", "banana"
for (const key in fruits) console.log(key);     // "0", "1" (strings!)
```

Problems with `for...in` on arrays:

- Keys are **strings**, not numbers.
- It also visits **inherited enumerable properties** and any extra properties added to the array.
- The order is generally ascending for integer-like keys, but `for...in` is designed for objects, not ordered collections.

For objects, `for...in` works, but a common modern alternative is `Object.entries(obj)` with `for...of`, which only includes the object's **own** properties.

### Iterables

An **iterable** is any object that defines how to be looped over with `for...of` (technically, it has a `Symbol.iterator` method). Built-in iterables include arrays, strings, `Map`, `Set`, `arguments`, and DOM `NodeList`s. Plain objects are **not** iterable.

## 4. Code Examples

### Example 1: Classic `for` loop

```javascript
const prices = [10, 20, 30];
let total = 0;

for (let i = 0; i < prices.length; i++) {
  total += prices[i];
}

console.log(total); // 60

// Looping backwards
for (let i = prices.length - 1; i >= 0; i--) {
  console.log(i, prices[i]); // 2 30, then 1 20, then 0 10
}
```

**Explanation:** the `for` loop has three parts: initialization (`let i = 0`), condition (`i < prices.length`), and update (`i++`). It gives full control over the index, which is useful for backwards loops, skipping items, or comparing neighbors.

### Example 2: `while` and `do...while`

```javascript
let attempts = 0;
let connected = false;

while (!connected && attempts < 3) {
  attempts += 1;
  connected = attempts === 2; // simulate success on the second try
  console.log(`Attempt ${attempts}: ${connected ? "success" : "failed"}`);
}

let count = 10;
do {
  console.log("do...while runs once even though count > 5:", count);
} while (count < 5);
```

**Expected output**

```text
Attempt 1: failed
Attempt 2: success
do...while runs once even though count > 5: 10
```

**Explanation:** `while` checks the condition first. `do...while` runs the body first and checks afterward, so it always runs at least once.

**Common mistake:** forgetting to update the condition variable inside a `while` loop, creating an infinite loop that freezes the page or server.

### Example 3: `for...of` with arrays, strings, Maps, and indices

```javascript
const colors = ["red", "green"];
for (const color of colors) {
  console.log(color); // "red", "green"
}

for (const char of "hi") {
  console.log(char); // "h", "i"
}

const roles = new Map([["ada", "admin"], ["bob", "editor"]]);
for (const [user, role] of roles) {
  console.log(`${user}: ${role}`); // "ada: admin", "bob: editor"
}

for (const [index, color] of colors.entries()) {
  console.log(index, color); // 0 "red", 1 "green"
}
```

**Explanation:** `for...of` reads values directly. Destructuring (`[user, role]`) unpacks Map entries. `array.entries()` gives `[index, value]` pairs when you also need the index.

### Example 4: `for...in` with objects, and the safer alternative

```javascript
const user = { name: "Ada", role: "admin" };

for (const key in user) {
  console.log(key, user[key]); // "name Ada", "role admin"
}

for (const [key, value] of Object.entries(user)) {
  console.log(`${key} = ${value}`); // "name = Ada", "role = admin"
}
```

**Explanation:** both loop over properties. `Object.entries` returns only the object's **own** enumerable properties as `[key, value]` pairs, avoiding surprises with inherited properties.

### Example 5: `forEach` cannot break and does not await

```javascript
const numbers = [1, 2, 3, 4];

// break is a SyntaxError inside forEach; return only skips the current item
numbers.forEach((n) => {
  if (n === 2) return; // acts like "continue"
  console.log("forEach:", n); // 1, 3, 4
});

// for...of supports break
for (const n of numbers) {
  if (n === 3) break;
  console.log("for...of:", n); // 1, 2
}
```

**Explanation:** `forEach` calls a function for each element. `return` inside that function only ends that single call. There is no way to stop the whole iteration early (other than throwing). `for...of` supports `break` and `continue`.

**Async note:** `array.forEach(async (item) => { await save(item); })` starts all the async operations without waiting for them, and `forEach` itself returns immediately. Use `for...of` with `await` for sequential processing, or `Promise.all` with `map` for parallel processing. This is covered at the intermediate level.

## 5. Real-World Use Cases

- **Data processing:** `for...of` over records from a CSV or database query.
- **Retry logic:** `while (attempts < maxAttempts)` in API clients.
- **Pagination:** `do { page = await fetchPage(cursor); } while (page.nextCursor);`
- **Configuration objects:** `Object.entries(config)` to validate each setting.
- **DOM:** `for (const button of document.querySelectorAll("button")) { ... }`.

## 6. Common Interview Follow-Up Questions

**Q: Why shouldn't you use `for...in` on arrays?**
A: It returns string keys, includes inherited enumerable properties and extra properties, and is designed for objects rather than ordered collections. Use `for...of` or `forEach`.

**Q: Can you use `for...of` on a plain object?**
A: No, plain objects are not iterable. Use `Object.keys`, `Object.values`, or `Object.entries`.

**Q: How do you stop a `forEach` early?**
A: You cannot (except by throwing). Use `for...of` with `break`, or methods like `some`, `every`, or `find`, which stop when the answer is known.

**Q: Which loop is fastest?**
A: Differences are usually negligible in modern engines. Choose for readability; optimize only after profiling.

## 7. Common Mistakes and Best Practices

- **Mistake:** `for...in` on arrays.
- **Mistake:** infinite `while` loops.
- **Mistake:** `async` callbacks inside `forEach`.
- **Mistake:** modifying an array (adding or removing items) while looping over it.
- **Best practice:** prefer `for...of` for iteration and declarative methods (`map`, `filter`, `reduce`) for transformations.
- **Best practice:** use `const` in `for...of` loops since the variable is not reassigned within each iteration.

## 8. Key Takeaways

- `for` for index control, `while`/`do...while` for unknown iteration counts.
- `for...of` iterates values of iterables; `for...in` iterates object keys.
- Do not use `for...in` on arrays.
- `forEach` cannot `break` and does not wait for async callbacks.
- Plain objects need `Object.entries`/`keys`/`values` to be iterated with `for...of`.

## References

- [MDN: Loops and iteration](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Loops_and_iteration)
- [MDN: for...of](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for...of)
- [MDN: for...in](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for...in)
- [JavaScript.info: Loops: while and for](https://javascript.info/while-for)
