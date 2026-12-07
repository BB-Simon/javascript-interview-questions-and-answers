# Question 04: Hidden Classes and Inline Caching

## 1. Interview Question

What are hidden classes (also called shapes or maps) and inline caches? How do they make property access fast in a dynamic language, and which coding patterns help or hurt them?

## 2. Short Interview Answer

In a dynamic language, objects can gain or lose properties at any time, so a naive engine would look up properties in a dictionary on every access. Engines avoid this with **hidden classes** (V8 calls them **maps**; SpiderMonkey uses **shapes**): an internal descriptor shared by all objects with the **same properties added in the same order**, recording **where each property is stored** (its offset). Adding a property creates a **transition** to a new hidden class, forming a **transition tree**. **Inline caches (ICs)** sit at each property access site in the code and remember "for objects with hidden class X, property `name` is at offset 2". The next access only checks the hidden class and loads directly from the offset, which is nearly as fast as a C struct field access. A site that sees one hidden class is **monomorphic** (fastest), a few is **polymorphic**, and many is **megamorphic** (slow, generic lookup). Patterns that help: initialize all properties in the **constructor**, in the **same order**, and avoid adding properties later. Patterns that hurt: `delete` on hot objects (often switches them to slow **dictionary mode**), conditionally added properties, different property orders, and storing different value types in the same field.

## 3. Detailed Explanation

### Hidden class transitions

```mermaid
flowchart LR
    M0["Map M0<br/>{ } (empty)"] -->|"add x"| M1["Map M1<br/>x @ offset 0"]
    M1 -->|"add y"| M2["Map M2<br/>x @ 0, y @ 1"]
    M0 -->|"add y first"| M3["Map M3<br/>y @ 0"]
    M3 -->|"add x"| M4["Map M4<br/>y @ 0, x @ 1"]

    P1(["p1 = {x:1, y:2}"]) -.-> M2
    P2(["p2 = {x:5, y:6}"]) -.-> M2
    P3(["p3 = {y:2, x:1}"]) -.-> M4

    classDef map fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef shared fill:#bbf7d0,stroke:#15803d,color:#000
    classDef diff fill:#fecaca,stroke:#b91c1c,color:#000
    class M0,M1,M3 map
    class M2,P1,P2 shared
    class M4,P3 diff
```

**Reading the diagram:** `p1` and `p2` were built the same way and share map `M2` (green). `p3` has the same properties in a different order, so it ends up with a different map `M4` (red). A function receiving `p1`, `p2`, and `p3` sees two maps and becomes polymorphic.

### How an inline cache works

```text
function getX(point) { return point.x; }   // one IC at "point.x"

1st call with map M2: slow lookup → IC records { M2 → offset 0 }   (monomorphic)
later calls with M2:   check map === M2 → load offset 0            (fast path)
call with map M4:      miss → IC records { M2 → 0, M4 → 1 }        (polymorphic)
many maps (>4 in V8):  IC gives up → generic lookup                (megamorphic)
```

### Things that change or break hidden classes

| Pattern | Effect |
|---|---|
| Adding properties after construction | New transitions; objects diverge into different maps |
| Different property order | Different maps |
| `delete obj.prop` | Often switches the object to dictionary (hash table) mode |
| Many dynamic keys (object used as a dictionary) | Dictionary mode (fine for dictionaries; use `Map`) |
| Changing a field's value representation (Smi → double → object) | Map deprecation/field generalization |
| Modifying prototypes at runtime | Invalidates assumptions for prototype-chain lookups |

### Integers, doubles, and field representations

V8 tracks the **representation** of each field (small integer "Smi", double, heap object). Storing `1` and later `1.5` or `"1"` in the same field generalizes the representation and can deprecate maps. Keep each field's type consistent.

## 4. Code Examples

### Example 1: Consistent construction

```javascript
// ✅ All properties initialized in the constructor, same order, consistent types
class User {
  constructor(id, name, email = null) {
    this.id = id;
    this.name = name;
    this.email = email;        // always present, null when unknown
    this.lastLogin = 0;        // number from the start
  }
}

const users = [new User(1, "Ada", "ada@x.com"), new User(2, "Bob")];
console.log(users.every((u) => "email" in u)); // true: same shape for all
```

**Explanation:** every `User` follows the same transitions and shares one hidden class. Optional fields are initialized to `null` instead of being added conditionally later.

### Example 2: Conditional properties create multiple shapes

```javascript
// ❌ Shape depends on the input
function createProductBad(data) {
  const product = { id: data.id };
  if (data.discount) product.discount = data.discount; // sometimes added
  product.name = data.name;                              // order differs too
  return product;
}

// ✅ One shape regardless of input
function createProduct(data) {
  return {
    id: data.id,
    name: data.name,
    discount: data.discount ?? 0,
  };
}

const bad = [createProductBad({ id: 1, name: "A" }), createProductBad({ id: 2, name: "B", discount: 5 })];
console.log(Object.keys(bad[0]), Object.keys(bad[1]));
// ['id', 'name'] ['id', 'discount', 'name'] → two different hidden classes

const good = [createProduct({ id: 1, name: "A" }), createProduct({ id: 2, name: "B", discount: 5 })];
console.log(Object.keys(good[0]).join() === Object.keys(good[1]).join()); // true
```

**Explanation:** `Object.keys` order mirrors insertion order, giving a visible hint that shapes differ.

### Example 3: `delete` vs setting to `undefined`

```javascript
const session = { id: "s1", user: "ada", token: "secret", expires: 123 };

// ❌ delete may switch this object to slow dictionary mode
// delete session.token;

// ✅ Keep the shape, clear the value
session.token = undefined;

// ✅ Or create a new object without the property (immutable style)
const { token, ...publicSession } = { id: "s2", user: "bob", token: "t", expires: 456 };
console.log(publicSession); // { id: 's2', user: 'bob', expires: 456 }
```

**Explanation:** `delete` is fine in non-hot code, but in performance-critical objects it can degrade property access for that object. Note that setting `undefined` keeps the key (`"token" in session` is still `true`), which matters for serialization and `in` checks.

### Example 4: Objects as dictionaries → use `Map`

```javascript
// ❌ Plain object with thousands of dynamic keys, added and removed frequently
const cacheObject = {};
for (let i = 0; i < 1000; i++) cacheObject[`key${i}`] = i;
for (let i = 0; i < 500; i++) delete cacheObject[`key${i}`];

// ✅ Map is designed for dynamic keys
const cacheMap = new Map();
for (let i = 0; i < 1000; i++) cacheMap.set(`key${i}`, i);
for (let i = 0; i < 500; i++) cacheMap.delete(`key${i}`);

console.log(Object.keys(cacheObject).length, cacheMap.size); // 500 500
```

**Explanation:** "record-like" objects (fixed fields) benefit from hidden classes. "Dictionary-like" collections with arbitrary keys belong in `Map`, which has predictable performance for insertions and deletions.

### Example 5: Inspecting maps with V8 natives (experiment only)

```javascript
// Run with: node --allow-natives-syntax shapes.js
const a = { x: 1, y: 2 };
const b = { x: 3, y: 4 };
const c = { y: 5, x: 6 };

console.log(%HaveSameMap(a, b)); // true
console.log(%HaveSameMap(a, c)); // false (different property order)

const d = { x: 1, y: 2 };
delete d.x;
console.log(%HasFastProperties(d)); // false (dictionary mode after delete)
```

**Explanation:** these intrinsics exist for engine debugging; they are not available without the flag and must never appear in real code. They are useful to confirm intuition about shapes.

## 5. Real-World Use Cases

- **Frameworks:** React fibers and virtual DOM nodes are created with all fields initialized to keep shapes stable.
- **Game engines and simulations:** entity objects with fixed fields; object pools.
- **Data parsing:** normalizing API payloads into consistent internal objects.
- **Performance reviews:** spotting `delete` and conditional fields in hot paths.

## 6. Common Interview Follow-Up Questions

**Q: Why do hidden classes matter in JavaScript but not in Java?**
A: Java classes have fixed fields known at compile time. JavaScript objects are dynamic, so engines infer "classes" at runtime to get similar performance.

**Q: What does monomorphic mean?**
A: A code location sees only one hidden class, so its inline cache needs a single check.

**Q: Does `class` syntax guarantee one hidden class?**
A: No. Shapes depend on how properties are added. Class fields and constructors make consistent initialization easy, but adding properties later still creates new shapes.

**Q: Is `delete` always bad?**
A: No. It is correct and fine outside hot paths. Avoid it on frequently accessed objects; use `Map` for dictionaries.

## 7. Common Mistakes and Best Practices

- **Mistake:** adding properties conditionally or in different orders.
- **Mistake:** using `delete` on hot objects.
- **Mistake:** mixing integers, doubles, strings, and objects in the same field.
- **Best practice:** initialize all fields in constructors or factory functions.
- **Best practice:** use `Map` for dynamic key collections; normalize external data.

## 8. Key Takeaways

- Hidden classes describe object layout and are shared by identically built objects.
- Inline caches cache "hidden class → offset" at each access site.
- Monomorphic sites are fastest; megamorphic sites fall back to slow lookups.
- Initialize properties consistently, avoid `delete` in hot paths, and keep field types stable.
- Use `Map` when objects act as dictionaries.

## References

- [V8 blog: Fast properties in V8](https://v8.dev/blog/fast-properties)
- [Mathias Bynens: JavaScript engine fundamentals: Shapes and Inline Caches](https://mathiasbynens.be/notes/shapes-ics)
- [V8 docs: Hidden classes](https://v8.dev/docs/hidden-classes)
- [V8 blog: Slack tracking in V8](https://v8.dev/blog/slack-tracking)
