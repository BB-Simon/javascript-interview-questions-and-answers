# Question 37: `map`, `filter`, and `reduce`

## 1. Interview Question

Explain `map`, `filter`, and `reduce`. How do they differ from each other and from `forEach`? Can you implement a simple version of `map`?

## 2. Short Interview Answer

All three are non-mutating, higher-order array methods. **`map`** transforms each element and returns a **new array of the same length**. **`filter`** keeps elements for which the callback returns a truthy value and returns a **new, possibly shorter array**. **`reduce`** combines all elements into a **single value** (a number, object, array, or anything else) using an accumulator. Their callbacks receive `(element, index, array)`; `reduce`'s callback also receives the accumulator first. `forEach` only runs a function for each element and returns `undefined`, so it is for side effects, not for producing data. Always pass an initial value to `reduce` to avoid errors on empty arrays.

## 3. Detailed Explanation

### At a glance

| Method | Callback returns | Method returns | Length of result |
|---|---|---|---|
| `map` | New value for that element | New array | Same as input |
| `filter` | Truthy/falsy (keep or drop) | New array | Same or fewer |
| `reduce` | New accumulator value | Final accumulator | One value |
| `forEach` | Ignored | `undefined` | — |

### Visual data flow

```mermaid
flowchart LR
    subgraph Input["Input: [1, 2, 3, 4]"]
        I1((1))
        I2((2))
        I3((3))
        I4((4))
    end

    subgraph Map["map(n => n * 10)"]
        M1((10))
        M2((20))
        M3((30))
        M4((40))
    end

    subgraph Filter["filter(n => n > 15)"]
        F2((20))
        F3((30))
        F4((40))
    end

    R(["reduce((sum, n) => sum + n, 0)<br/>= 90"])

    I1 --> M1
    I2 --> M2
    I3 --> M3
    I4 --> M4
    M2 --> F2
    M3 --> F3
    M4 --> F4
    F2 --> R
    F3 --> R
    F4 --> R

    classDef input fill:#e5e7eb,stroke:#374151,color:#000
    classDef map fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef filter fill:#bbf7d0,stroke:#15803d,color:#000
    classDef reduce fill:#fde68a,stroke:#b45309,color:#000
    class I1,I2,I3,I4 input
    class M1,M2,M3,M4 map
    class F2,F3,F4 filter
    class R reduce
```

**Reading the diagram:** `map` (blue) transforms every element one-to-one. `filter` (green) drops `10` because it fails the condition. `reduce` (yellow) folds the remaining values into a single result, `20 + 30 + 40 = 90`.

### How `reduce` works step by step

```javascript
[20, 30, 40].reduce((sum, n) => sum + n, 0);
```

| Step | Accumulator (`sum`) | Current (`n`) | Returned |
|---|---|---|---|
| 1 | `0` (initial value) | `20` | `20` |
| 2 | `20` | `30` | `50` |
| 3 | `50` | `40` | `90` |

Final result: `90`.

### Why the initial value matters

Without an initial value, `reduce` uses the **first element** as the accumulator and starts from the second. On an **empty array without an initial value**, it throws `TypeError: Reduce of empty array with no initial value`.

## 4. Code Examples

### Example 1: Each method on its own

```javascript
const prices = [100, 250, 40, 75];

const withTax = prices.map((price) => price * 1.1);
const expensive = prices.filter((price) => price > 70);
const total = prices.reduce((sum, price) => sum + price, 0);

console.log(withTax.map((p) => p.toFixed(2))); // ['110.00', '275.00', '44.00', '82.50']
console.log(expensive);                         // [100, 250, 75]
console.log(total);                             // 465
console.log(prices);                            // [100, 250, 40, 75] (unchanged)
```

**Explanation:** each method returns a new value and leaves `prices` unchanged. We format with `toFixed(2)` for display because `price * 1.1` can produce floating-point noise.

### Example 2: Chaining for a real task

```javascript
const orders = [
  { id: 1, status: "paid", amount: 120 },
  { id: 2, status: "refunded", amount: 80 },
  { id: 3, status: "paid", amount: 45 },
];

const paidRevenue = orders
  .filter((order) => order.status === "paid")
  .map((order) => order.amount)
  .reduce((sum, amount) => sum + amount, 0);

console.log(paidRevenue); // 165
```

**Explanation:** filter → map → reduce reads like a sentence: "take paid orders, get their amounts, add them up". For very large arrays, each step creates an intermediate array; a single `reduce` or `for...of` loop can be faster, but readability is usually more important until profiling shows a problem.

### Example 3: `reduce` to build objects

```javascript
const users = [
  { name: "Ada", team: "core" },
  { name: "Bob", team: "web" },
  { name: "Cy", team: "core" },
];

const byTeam = users.reduce((groups, user) => {
  const team = groups[user.team] ?? [];
  return { ...groups, [user.team]: [...team, user.name] };
}, {});

console.log(byTeam); // { core: ['Ada', 'Cy'], web: ['Bob'] }

// ES2024 built-in alternative:
const grouped = Object.groupBy(users, (user) => user.team);
console.log(Object.keys(grouped)); // ['core', 'web']
```

**Explanation:** the accumulator starts as `{}`. For each user, we create a new object with that team's list extended. `[user.team]` is a computed property name. `Object.groupBy` (ES2024; Node.js 21+, modern browsers) does this directly.

**Performance note:** spreading the accumulator in every step copies it each time (O(n²) for large inputs). Mutating a local accumulator that you created inside `reduce` is acceptable because no one else can see it:

```javascript
const byTeamFast = users.reduce((groups, user) => {
  (groups[user.team] ??= []).push(user.name);
  return groups;
}, {});
```

### Example 4: Common mistakes

```javascript
const numbers = [1, 2, 3];

// 1. Forgetting to return in a block body
const doubledWrong = numbers.map((n) => { n * 2; });
console.log(doubledWrong); // [undefined, undefined, undefined]

// 2. Using map for side effects
numbers.map((n) => console.log(n)); // works, but creates a useless array: use forEach

// 3. reduce on an empty array without an initial value
try {
  [].reduce((a, b) => a + b);
} catch (error) {
  console.log(error.message); // "Reduce of empty array with no initial value"
}

// 4. map with parseInt
console.log(["1", "2", "3"].map(parseInt)); // [1, NaN, NaN]
console.log(["1", "2", "3"].map(Number));   // [1, 2, 3]
```

**Explanation:** (1) block bodies need `return`; (2) `map` is for producing a new array; (3) always pass an initial value; (4) `map` passes the index as the second argument, which `parseInt` treats as the radix.

### Example 5: Implementing `map` yourself

```javascript
function myMap(array, callback) {
  const result = [];
  for (let index = 0; index < array.length; index++) {
    result.push(callback(array[index], index, array));
  }
  return result;
}

console.log(myMap([1, 2, 3], (n, i) => n * i)); // [0, 2, 6]
```

**Explanation:** the callback receives `(element, index, array)`, just like the built-in method. This is a frequently asked exercise to confirm you understand higher-order functions. (The real `map` also skips holes in sparse arrays and supports a `thisArg` parameter.)

## 5. Real-World Use Cases

- **Rendering lists in React:** `items.map((item) => <Item key={item.id} {...item} />)`.
- **Search and filtering UIs:** `products.filter((p) => p.name.toLowerCase().includes(query))`.
- **Analytics:** totals, averages, and grouping with `reduce`.
- **API response shaping:** mapping database rows to DTOs (data transfer objects) in Node.js.
- **Building lookup tables:** `reduce` into `{ [id]: item }` for fast access by ID.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between `map` and `forEach`?**
A: `map` returns a new array of callback results; `forEach` returns `undefined` and is for side effects.

**Q: Can `reduce` replace `map` and `filter`?**
A: Yes, `reduce` is the most general, but `map` and `filter` communicate intent more clearly.

**Q: Do these methods mutate the array?**
A: No, but the callback can still mutate the objects inside the array. Avoid that.

**Q: What happens if you call `reduce` on an empty array with an initial value?**
A: It returns the initial value without calling the callback.

## 7. Common Mistakes and Best Practices

- **Mistake:** missing `return` in block-bodied callbacks.
- **Mistake:** omitting `reduce`'s initial value.
- **Mistake:** mutating objects inside `map` callbacks (`map((u) => { u.active = true; return u; })`). Return new objects instead: `map((u) => ({ ...u, active: true }))`.
- **Best practice:** use the most specific method; prefer readable chains; optimize only when profiling shows it matters.

## 8. Key Takeaways

- `map` transforms (same length), `filter` selects (same or fewer), `reduce` combines (one value).
- None of them mutate the original array.
- Always give `reduce` an initial value.
- `forEach` is for side effects and returns `undefined`.
- Chain them for readable data pipelines.

## References

- [MDN: Array.prototype.map()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map)
- [MDN: Array.prototype.filter()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/filter)
- [MDN: Array.prototype.reduce()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce)
- [MDN: Object.groupBy()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy)
- [JavaScript.info: Array methods](https://javascript.info/array-methods)
