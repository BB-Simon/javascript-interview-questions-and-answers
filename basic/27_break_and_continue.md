# Question 27: `break` and `continue`

## 1. Interview Question

What do `break` and `continue` do in JavaScript loops? How do labeled statements work, and how do you exit early when using array methods?

## 2. Short Interview Answer

`break` **exits** the nearest enclosing loop (or `switch`) immediately. `continue` **skips the rest of the current iteration** and moves to the next one. Both only affect the innermost loop, unless you use a **label** to target an outer loop (`break outer;`). They work in `for`, `while`, `do...while`, `for...of`, and `for...in`, but **not** inside callback-based methods like `forEach`. For early exit with arrays, use `for...of`, or methods that stop on their own: `find`, `findIndex`, `some`, and `every`.

## 3. Detailed Explanation

### `break`

- Stops the loop entirely; execution continues after the loop.
- Also used in `switch` to prevent fall-through.

### `continue`

- Skips the remaining statements in the current iteration.
- In a `for` loop, the update expression (`i++`) still runs before the next check.
- In a `while` loop, be careful: if `continue` skips the line that updates the condition variable, you get an infinite loop.

### Labels

A **label** is a name followed by a colon placed before a loop: `outer: for (...)`. `break outer` exits the labeled loop, and `continue outer` jumps to the next iteration of the labeled loop. Labels are rarely needed; extracting the nested loop into a function and using `return` is often clearer.

### Methods that short-circuit

| Method | Stops when | Returns |
|---|---|---|
| `find` | First element matches | The element or `undefined` |
| `findIndex` | First element matches | The index or `-1` |
| `some` | First element matches | `true`/`false` |
| `every` | First element fails | `true`/`false` |
| `includes` | Value found | `true`/`false` |

## 4. Code Examples

### Example 1: `break` to stop searching

```javascript
const orders = [
  { id: 1, status: "shipped" },
  { id: 2, status: "pending" },
  { id: 3, status: "pending" },
];

let firstPending = null;

for (const order of orders) {
  console.log("Checking order", order.id);
  if (order.status === "pending") {
    firstPending = order;
    break; // stop: we found what we need
  }
}

console.log(firstPending); // { id: 2, status: 'pending' }
```

**Expected output**

```text
Checking order 1
Checking order 2
{ id: 2, status: 'pending' }
```

**Explanation:** order 3 is never checked because `break` stops the loop after finding order 2.

**Simpler alternative:**

```javascript
const pending = orders.find((order) => order.status === "pending");
console.log(pending.id); // 2
```

### Example 2: `continue` to skip invalid items

```javascript
const rawScores = [90, -1, 75, null, 60];
let total = 0;
let validCount = 0;

for (const score of rawScores) {
  if (typeof score !== "number" || score < 0) {
    continue; // skip invalid entries
  }
  total += score;
  validCount += 1;
}

console.log(total / validCount); // 75
```

**Explanation:** `continue` skips `-1` and `null`. The valid scores (90, 75, 60) sum to 225, and 225 / 3 = 75. Using `continue` as a guard keeps the main logic unindented.

**Declarative alternative:**

```javascript
const valid = rawScores.filter((s) => typeof s === "number" && s >= 0);
const average = valid.reduce((sum, s) => sum + s, 0) / valid.length;
console.log(average); // 75
```

### Example 3: Infinite loop with `continue` in `while`

```javascript
let i = 0;
while (i < 5) {
  if (i === 2) {
    // continue; // ← would loop forever: i++ below is skipped
    i++;
    continue;
  }
  console.log(i); // 0, 1, 3, 4
  i++;
}
```

**Explanation:** in a `while` loop, `continue` jumps straight back to the condition check. If the increment is after the `continue`, it never runs for `i === 2`, so `i` stays at `2` forever. Incrementing before `continue` fixes this. A `for` loop avoids the problem because its update expression always runs.

### Example 4: Labeled `break` in nested loops

```javascript
const grid = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

let found = null;

outer: for (let row = 0; row < grid.length; row++) {
  for (let col = 0; col < grid[row].length; col++) {
    if (grid[row][col] === 5) {
      found = { row, col };
      break outer; // exits BOTH loops
    }
  }
}

console.log(found); // { row: 1, col: 1 }
```

**Explanation:** a plain `break` would only exit the inner loop, and the outer loop would continue. `break outer` exits the loop labeled `outer`.

**Often clearer:** a function with `return`:

```javascript
function findInGrid(matrix, target) {
  for (let row = 0; row < matrix.length; row++) {
    for (let col = 0; col < matrix[row].length; col++) {
      if (matrix[row][col] === target) return { row, col };
    }
  }
  return null;
}

console.log(findInGrid(grid, 8)); // { row: 2, col: 1 }
```

### Example 5: Early exit with `some` and `every`

```javascript
const permissions = ["read", "write", "delete"];

const canDelete = permissions.some((p) => p === "delete");
const allLowercase = permissions.every((p) => p === p.toLowerCase());

console.log(canDelete);    // true
console.log(allLowercase); // true
```

**Explanation:** `some` stops at the first `true` result, and `every` stops at the first `false` result, just like `break`. (For a simple value check like this one, `permissions.includes("delete")` is even simpler.)

## 5. Real-World Use Cases

- **Search:** stop scanning a large list once the target is found.
- **Validation:** skip malformed records while importing data; stop at the first fatal error.
- **Batch processing with limits:** `if (processed >= MAX_BATCH) break;`
- **Grid and matrix algorithms:** labeled breaks or helper functions with `return`.
- **Permission checks:** `some`/`every` for role-based access.

## 6. Common Interview Follow-Up Questions

**Q: Can you use `break` inside `forEach`?**
A: No, it is a `SyntaxError` because the callback is a separate function. Use `for...of`, `some`, `every`, or `find`.

**Q: Does `continue` work in a `switch`?**
A: `continue` is not valid in a `switch` on its own, but inside a `switch` that is inside a loop, `continue` applies to the loop.

**Q: Are labels considered bad practice?**
A: They are legitimate but uncommon. Many teams prefer extracting a function and using `return` for readability.

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting `break` to exit all nested loops.
- **Mistake:** `continue` before the counter update in `while` loops.
- **Mistake:** trying to `break` out of `forEach`.
- **Best practice:** use `find`/`some`/`every` for search and validation.
- **Best practice:** use `continue` as a guard clause to reduce nesting.

## 8. Key Takeaways

- `break` exits the nearest loop or `switch`; `continue` skips to the next iteration.
- Labels let you target outer loops but are rarely needed.
- They do not work inside `forEach` callbacks.
- `find`, `some`, `every`, and `findIndex` stop early automatically.
- Watch for infinite loops when using `continue` in `while` loops.

## References

- [MDN: break](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/break)
- [MDN: continue](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/continue)
- [MDN: Labeled statement](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/label)
- [JavaScript.info: Loops: while and for](https://javascript.info/while-for)
