# Question 36: Common Array Methods

## 1. Interview Question

What are the most commonly used array methods in JavaScript? Which ones mutate the original array, and what is the difference between `slice` and `splice`?

## 2. Short Interview Answer

Common array methods fall into groups. **Searching:** `find`, `findIndex`, `includes`, `indexOf`, `some`, `every`. **Transforming:** `map`, `filter`, `reduce`, `flat`, `flatMap`, `join`, `concat`. **Ordering:** `sort`, `reverse`. **Adding/removing:** `push`, `pop`, `shift`, `unshift`, `splice`. **Copying:** `slice`. The key distinction is **mutating vs non-mutating**: `push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, and `fill` change the original array, while `map`, `filter`, `slice`, `concat`, and `flat` return new arrays. `slice(start, end)` returns a copy of a portion without changing the array; `splice(start, deleteCount, ...items)` removes or inserts elements **in place** and returns the removed elements. ES2023 added non-mutating versions: `toSorted`, `toReversed`, `toSpliced`, and `with`.

## 3. Detailed Explanation

### Method reference table

| Method | Purpose | Returns | Mutates? |
|---|---|---|---|
| `push(...items)` | Add to end | New length | ✅ |
| `pop()` | Remove from end | Removed item | ✅ |
| `unshift(...items)` | Add to start | New length | ✅ |
| `shift()` | Remove from start | Removed item | ✅ |
| `splice(start, count, ...items)` | Remove/insert anywhere | Array of removed items | ✅ |
| `sort(compareFn)` | Sort | The same array | ✅ |
| `reverse()` | Reverse | The same array | ✅ |
| `fill(value)` | Fill with a value | The same array | ✅ |
| `slice(start, end)` | Copy a portion | New array | ❌ |
| `concat(...arrays)` | Combine | New array | ❌ |
| `map(fn)` | Transform each | New array | ❌ |
| `filter(fn)` | Keep matching | New array | ❌ |
| `reduce(fn, init)` | Combine into one value | Any value | ❌ |
| `find(fn)` / `findLast(fn)` | First/last match | Element or `undefined` | ❌ |
| `findIndex(fn)` | Index of first match | Index or `-1` | ❌ |
| `includes(value)` | Contains value? | Boolean | ❌ |
| `indexOf(value)` | Position of value | Index or `-1` | ❌ |
| `some(fn)` / `every(fn)` | Any / all match? | Boolean | ❌ |
| `join(separator)` | Join into string | String | ❌ |
| `flat(depth)` | Flatten nested arrays | New array | ❌ |
| `flatMap(fn)` | Map then flatten one level | New array | ❌ |
| `toSorted`, `toReversed`, `toSpliced`, `with` | Non-mutating versions (ES2023) | New array | ❌ |

### Why mutation matters

If an array is shared (React state, a cached value, a function argument), mutating it changes it for everyone holding a reference, and frameworks that compare references may not notice the change. Prefer non-mutating methods for shared data.

### `slice` vs `splice`

| | `slice(start, end)` | `splice(start, deleteCount, ...items)` |
|---|---|---|
| Mutates original | No | Yes |
| Returns | Extracted portion (copy) | Removed elements |
| `end` / `deleteCount` | `end` is an index (exclusive) | Number of items to remove |
| Can insert | No | Yes |
| Negative indexes | Supported | Supported for `start` |

## 4. Code Examples

### Example 1: `slice` vs `splice`

```javascript
const letters = ["a", "b", "c", "d", "e"];

const sliced = letters.slice(1, 3);
console.log(sliced);  // ['b', 'c']
console.log(letters); // ['a', 'b', 'c', 'd', 'e'] (unchanged)

const removed = letters.splice(1, 2, "X", "Y", "Z");
console.log(removed); // ['b', 'c']
console.log(letters); // ['a', 'X', 'Y', 'Z', 'd', 'e'] (changed!)

const lastTwo = letters.slice(-2);
console.log(lastTwo); // ['d', 'e']
```

**Explanation**

- `slice(1, 3)` copies indexes 1 and 2 (the end index is not included).
- `splice(1, 2, "X", "Y", "Z")` starts at index 1, removes 2 elements, inserts three new ones, and returns the removed elements.
- `slice(-2)` copies the last two elements.

### Example 2: Searching

```javascript
const users = [
  { id: 1, name: "Ada", role: "admin" },
  { id: 2, name: "Bob", role: "viewer" },
  { id: 3, name: "Cy", role: "admin" },
];

console.log(users.find((u) => u.role === "admin"));      // { id: 1, name: 'Ada', role: 'admin' }
console.log(users.findLast((u) => u.role === "admin"));  // { id: 3, name: 'Cy', role: 'admin' }
console.log(users.findIndex((u) => u.name === "Bob"));   // 1
console.log(users.some((u) => u.role === "viewer"));     // true
console.log(users.every((u) => u.id > 0));               // true
console.log(["a", "b"].includes("b"));                   // true
```

**Explanation:** `find` returns the element itself; `findIndex` returns its position. `some`/`every` return booleans and stop early. `includes` checks primitive values (for objects it compares references).

### Example 3: Sorting without mutating

```javascript
const products = [
  { name: "Mouse", price: 25 },
  { name: "Laptop", price: 1200 },
  { name: "Cable", price: 10 },
];

const byPrice = products.toSorted((a, b) => a.price - b.price);
const byName = [...products].sort((a, b) => a.name.localeCompare(b.name));

console.log(byPrice.map((p) => p.name)); // ['Cable', 'Mouse', 'Laptop']
console.log(byName.map((p) => p.name));  // ['Cable', 'Laptop', 'Mouse']
console.log(products[0].name);           // "Mouse" (original order kept)
```

**Explanation:** `sort` mutates, so either copy first (`[...products]`) or use `toSorted` (ES2023, Node.js 20+, modern browsers). The compare function returns a negative number to put `a` first.

### Example 4: `flat`, `flatMap`, `join`

```javascript
const nested = [1, [2, 3], [4, [5]]];
console.log(nested.flat());         // [1, 2, 3, 4, [5]]
console.log(nested.flat(Infinity)); // [1, 2, 3, 4, 5]

const sentences = ["hello world", "good morning"];
console.log(sentences.flatMap((s) => s.split(" ")));
// ['hello', 'world', 'good', 'morning']

console.log(["2024", "06", "15"].join("-")); // "2024-06-15"
```

**Explanation:** `flat` removes nesting levels (default depth 1). `flatMap` maps each item to an array and flattens one level, which is useful when one input produces many outputs. `join` builds a string with a separator.

### Example 5: Immutable updates with ES2023 methods

```javascript
const todos = ["write", "test", "deploy"];

const reversed = todos.toReversed();
const withoutSecond = todos.toSpliced(1, 1);
const renamed = todos.with(2, "release");

console.log(reversed);      // ['deploy', 'test', 'write']
console.log(withoutSecond); // ['write', 'deploy']
console.log(renamed);       // ['write', 'test', 'release']
console.log(todos);         // ['write', 'test', 'deploy'] (unchanged)
```

**Explanation:** each method returns a new array and leaves `todos` untouched. Older alternatives: `[...todos].reverse()`, `todos.filter((_, i) => i !== 1)`, and `todos.map((t, i) => (i === 2 ? "release" : t))`.

## 5. Real-World Use Cases

- **Tables:** `toSorted` for sorting columns, `filter` for search, `slice` for pagination (`items.slice((page - 1) * size, page * size)`).
- **Removing an item from state:** `items.filter((item) => item.id !== idToRemove)`.
- **Finding records:** `find` by ID in cached API data.
- **Permissions:** `some`/`every`/`includes` for role checks.
- **Building strings:** `join` for CSV rows, CSS class lists, or URL paths.

## 6. Common Interview Follow-Up Questions

**Q: Which array methods mutate the original array?**
A: `push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, and `copyWithin`.

**Q: What is the difference between `find` and `filter`?**
A: `find` returns the first matching element (or `undefined`) and stops early; `filter` returns an array of all matches.

**Q: How do you remove an item by index without mutating?**
A: `arr.toSpliced(index, 1)` or `arr.filter((_, i) => i !== index)`.

**Q: What does `[3, 1, 10].sort()` return?**
A: `[1, 10, 3]`, because the default sort compares strings.

## 7. Common Mistakes and Best Practices

- **Mistake:** confusing `slice` and `splice`.
- **Mistake:** calling `sort`/`reverse` on shared arrays (for example, props or state).
- **Mistake:** sorting numbers without a compare function.
- **Mistake:** using `indexOf` to find objects by property; use `findIndex`.
- **Best practice:** prefer non-mutating methods for shared data.
- **Best practice:** pick the most specific method (`some` instead of `filter(...).length > 0`).

## 8. Key Takeaways

- Know which methods mutate: `push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`.
- `slice` copies; `splice` changes the array in place.
- `find`/`some`/`every` stop early; `filter`/`map` process every element.
- ES2023 adds `toSorted`, `toReversed`, `toSpliced`, and `with` for immutable updates.
- Always pass a compare function when sorting numbers.

## References

- [MDN: Array](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array)
- [MDN: Array.prototype.splice()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/splice)
- [MDN: Array.prototype.toSorted()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)
- [JavaScript.info: Array methods](https://javascript.info/array-methods)
