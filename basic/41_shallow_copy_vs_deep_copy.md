# Question 41: Copying Objects and Arrays — Shallow Copy vs Deep Copy

## 1. Interview Question

How do you copy objects and arrays in JavaScript? What is the difference between a shallow copy and a deep copy, and which methods create each?

## 2. Short Interview Answer

Assigning an object to a new variable (`const b = a`) does **not** copy it; both variables point to the same object. A **shallow copy** creates a new top-level object or array, but nested objects are still **shared** by reference. Spread (`{ ...obj }`, `[...arr]`), `Object.assign({}, obj)`, `Array.from(arr)`, and `arr.slice()` all make shallow copies. A **deep copy** recursively copies every nested level, so the copy is fully independent. The modern way is `structuredClone(obj)`, available in browsers and Node.js 17+. `JSON.parse(JSON.stringify(obj))` also deep-copies simple data, but it loses `undefined`, functions, `Date` objects (they become strings), `Map`, `Set`, and `NaN`/`Infinity` (they become `null`), and it fails on circular references.

## 3. Detailed Explanation

### Three levels of "copying"

```mermaid
flowchart TB
    subgraph Assign["1. Assignment: const b = a"]
        A1["a"] --> O1[("{ name, address }")]
        B1["b"] --> O1
        O1 --> N1[("address { city }")]
    end

    subgraph Shallow["2. Shallow copy: const b = { ...a }"]
        A2["a"] --> O2[("{ name, address }")]
        B2["b"] --> O3[("{ name, address } (new)")]
        O2 --> N2[("address { city } (shared!)")]
        O3 --> N2
    end

    subgraph Deep["3. Deep copy: const b = structuredClone(a)"]
        A3["a"] --> O4[("{ name, address }")]
        O4 --> N4[("address { city }")]
        B3["b"] --> O5[("{ name, address } (new)")]
        O5 --> N5[("address { city } (new)")]
    end

    classDef shared fill:#fecaca,stroke:#b91c1c,color:#000
    classDef fresh fill:#bbf7d0,stroke:#15803d,color:#000
    class O1,N1,N2 shared
    class O3,O5,N5 fresh
```

**Reading the diagram:** red boxes are shared between `a` and `b`, so a change through one variable is visible through the other. Green boxes are new, independent copies. A shallow copy creates a new outer object but shares the nested `address`. A deep copy creates new objects at every level.

### Comparison of copying methods

| Method | Depth | Handles `Date`, `Map`, `Set` | Functions | Circular references |
|---|---|---|---|---|
| `{ ...obj }` / `[...arr]` | Shallow | References kept | Kept (shared) | Fine (shallow) |
| `Object.assign({}, obj)` | Shallow | References kept | Kept (shared) | Fine (shallow) |
| `arr.slice()`, `Array.from(arr)` | Shallow | References kept | Kept (shared) | Fine (shallow) |
| `JSON.parse(JSON.stringify(x))` | Deep | ❌ `Date` → string, `Map`/`Set` → `{}` | ❌ Removed | ❌ Throws |
| `structuredClone(x)` | Deep | ✅ | ❌ Throws `DataCloneError` | ✅ |

`structuredClone` uses the **structured clone algorithm** (the same one used for `postMessage` to workers). It does not copy functions, DOM nodes, or class prototypes (class instances become plain objects).

## 4. Code Examples

### Example 1: Assignment is not copying

```javascript
const original = { name: "Ada", skills: ["math"] };
const sameObject = original;

sameObject.name = "Grace";
console.log(original.name); // "Grace": both variables point to one object
```

**Explanation:** no new object was created. This is often the source of "my data changed unexpectedly" bugs.

### Example 2: Shallow copy and the shared nested problem

```javascript
const user = {
  name: "Ada",
  address: { city: "London" },
  tags: ["admin"],
};

const shallow = { ...user };

shallow.name = "Grace";            // top-level: independent
shallow.address.city = "Paris";    // nested: shared!
shallow.tags.push("editor");       // nested: shared!

console.log(user.name);          // "Ada"
console.log(user.address.city);  // "Paris"
console.log(user.tags);          // ['admin', 'editor']
```

**Explanation:** spread copies top-level property **values**. For `address` and `tags`, the values are references, so both objects share the same nested objects.

**Immutable-update fix (copy only what you change):**

```javascript
const updated = {
  ...user,
  address: { ...user.address, city: "Rome" },
  tags: [...user.tags, "viewer"],
};
```

This is the standard pattern in React and Redux: copy each level along the path you modify.

### Example 3: Deep copy with `structuredClone`

```javascript
const order = {
  id: 1,
  createdAt: new Date("2024-01-15"),
  items: [{ sku: "A1", qty: 2 }],
  meta: new Map([["source", "web"]]),
};

const copy = structuredClone(order);
copy.items[0].qty = 99;

console.log(order.items[0].qty);              // 2 (independent)
console.log(copy.createdAt instanceof Date);  // true
console.log(copy.meta.get("source"));         // "web"
```

**Explanation:** every nested level is copied. `Date` and `Map` objects are preserved as real `Date` and `Map` instances.

### Example 4: Why `JSON.parse(JSON.stringify())` is risky

```javascript
const data = {
  createdAt: new Date("2024-01-15T00:00:00.000Z"),
  note: undefined,
  score: NaN,
  greet() { return "hi"; },
  roles: new Set(["admin"]),
};

const jsonCopy = JSON.parse(JSON.stringify(data));

console.log(jsonCopy);
// { createdAt: '2024-01-15T00:00:00.000Z', score: null, roles: {} }
console.log(typeof jsonCopy.createdAt); // "string"
```

**Explanation:** `undefined` properties and functions are dropped, `NaN` becomes `null`, the `Date` becomes a string, and the `Set` becomes an empty object. Use this technique only for plain JSON-safe data (strings, numbers, booleans, `null`, plain objects, and arrays).

### Example 5: `structuredClone` limitations

```javascript
const withFunction = { name: "Ada", greet: () => "hi" };

try {
  structuredClone(withFunction);
} catch (error) {
  console.log(error.name); // "DataCloneError"
}

class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  toString() { return `(${this.x}, ${this.y})`; }
}

const cloned = structuredClone(new Point(1, 2));
console.log(cloned instanceof Point); // false (becomes a plain object)
console.log(cloned);                  // { x: 1, y: 2 }
```

**Explanation:** functions cannot be cloned, and class instances lose their prototype. For class instances, write a `clone()` method or use a constructor to create the copy.

## 5. Real-World Use Cases

- **React/Redux state updates:** shallow copy each level you change (`{ ...state, user: { ...state.user, name } }`).
- **Form "draft" editing:** `structuredClone` the original record so users can cancel changes.
- **Undo/redo history:** store deep copies of state snapshots (or use immutable updates so old snapshots are never mutated).
- **Test fixtures:** clone a base fixture before each test to avoid shared state between tests.
- **Worker communication:** `postMessage` uses the same structured clone algorithm.

## 6. Common Interview Follow-Up Questions

**Q: Is spread a deep copy?**
A: No. It only copies the top level.

**Q: What is the best way to deep copy in modern JavaScript?**
A: `structuredClone`, for data without functions or class behavior.

**Q: How would you implement a simple deep clone?**
A: Recursively copy arrays and plain objects, returning primitives as-is. A production-quality version must also handle dates, maps, sets, and circular references, which is why `structuredClone` is preferred.

**Q: Why do frameworks prefer immutable updates over deep copies?**
A: Copying only the changed path is cheaper, and unchanged nested objects keep their references, which lets frameworks skip re-rendering parts that did not change.

## 7. Common Mistakes and Best Practices

- **Mistake:** thinking `const copy = original` creates a copy.
- **Mistake:** using spread and then mutating nested objects.
- **Mistake:** using JSON cloning on data with dates, `undefined`, or maps.
- **Mistake:** deep cloning large objects on every render (slow).
- **Best practice:** use immutable updates for state; use `structuredClone` when you truly need an independent copy.

## 8. Key Takeaways

- Assignment copies references, not objects.
- Shallow copies (spread, `Object.assign`, `slice`) share nested objects.
- `structuredClone` deep-copies most data types, including `Date`, `Map`, `Set`, and circular references.
- JSON cloning loses many types and is only safe for plain JSON data.
- For state updates, copy only the path you change.

## References

- [MDN: structuredClone()](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone)
- [MDN: Shallow copy (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Shallow_copy)
- [MDN: Deep copy (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Deep_copy)
- [JavaScript.info: Object references and copying](https://javascript.info/object-copy)
