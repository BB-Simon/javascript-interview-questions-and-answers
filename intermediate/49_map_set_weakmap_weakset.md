# Question 49: `Map`, `Set`, `WeakMap`, and `WeakSet`

## 1. Interview Question

What are `Map`, `Set`, `WeakMap`, and `WeakSet`? How do they differ from plain objects and arrays, and when should you use the weak versions?

## 2. Short Interview Answer

**`Map`** is a key/value collection where **keys can be any value** (objects, functions, `NaN`), insertion order is preserved, `size` is built in, and it is directly iterable. It is better than a plain object for dynamic keys and frequent additions/removals, and it avoids prototype key collisions (`"__proto__"`, `"constructor"`). **`Set`** stores **unique values** (compared with SameValueZero, so `NaN` equals `NaN`, but two different objects are distinct), with fast `has` checks; it is ideal for deduplication and membership tests. **`WeakMap`** and **`WeakSet`** only accept **objects (or non-registered symbols) as keys/values** and hold them **weakly**: if nothing else references a key object, it can be **garbage collected**, and its entry disappears. Because entries can vanish at any time, weak collections are **not iterable** and have no `size`. Use `WeakMap` to attach private data or caches to objects you don't own (DOM nodes, request objects) **without causing memory leaks**, and `WeakSet` to mark objects (for example, "already processed").

## 3. Detailed Explanation

### Comparison

| | Object | `Map` | `Set` | `WeakMap` | `WeakSet` |
|---|---|---|---|---|---|
| Keys/values | String/symbol keys | Any key | Any value | Object keys only | Objects only |
| Order | Mostly insertion (integer keys first) | Insertion | Insertion | — | — |
| Size | `Object.keys(o).length` | `.size` | `.size` | ❌ | ❌ |
| Iterable | No (use `Object.entries`) | ✅ | ✅ | ❌ | ❌ |
| Holds keys strongly | Yes | Yes | Yes | **No** | **No** |
| JSON support | ✅ | ❌ (convert) | ❌ (convert) | ❌ | ❌ |
| Prototype keys risk | Yes | No | — | No | — |

### Strong vs weak references

```mermaid
flowchart LR
    subgraph Strong["Map (strong)"]
        R1["variable: element = null"] -.->|"removed"| O1["DOM element object"]
        M["Map entry"] -->|"strong ref keeps it alive"| O1
    end

    subgraph Weak["WeakMap (weak)"]
        R2["variable: element = null"] -.->|"removed"| O2["DOM element object"]
        WM["WeakMap entry"] -.->|"weak ref"| O2
        GC["Garbage collector"] -->|"collects O2 and its entry"| O2
    end

    classDef strong fill:#fecaca,stroke:#b91c1c,color:#000
    classDef weak fill:#bbf7d0,stroke:#15803d,color:#000
    classDef obj fill:#fde68a,stroke:#b45309,color:#000
    classDef gc fill:#e9d5ff,stroke:#7e22ce,color:#000
    class M strong
    class WM weak
    class O1,O2 obj
    class GC gc
    class R1,R2 obj
```

**Reading the diagram:** a `Map` entry keeps its key object alive even after every other reference is gone (a potential leak). A `WeakMap` entry does not, so the garbage collector can reclaim both the key and its value.

### Key equality

`Map` and `Set` use **SameValueZero**: like `===`, except `NaN` equals `NaN` (and `+0` equals `-0`). Objects are compared by **reference**, so two identical-looking objects are different keys.

## 4. Code Examples

### Example 1: `Map` with object keys and iteration

```javascript
const ada = { id: 1, name: "Ada" };
const bob = { id: 2, name: "Bob" };

const visits = new Map();
visits.set(ada, 3).set(bob, 1);
visits.set(ada, visits.get(ada) + 1);

console.log(visits.get(ada));   // 4
console.log(visits.size);       // 2
console.log([...visits].map(([user, count]) => `${user.name}: ${count}`)); // ['Ada: 4', 'Bob: 1']

const plain = {};
plain[ada] = 4;
plain[bob] = 1;
console.log(Object.keys(plain)); // ['[object Object]'] (both keys collided!)
```

**Explanation:** objects convert keys to strings, so different objects collide. `Map` keeps real object keys.

### Example 2: `Set` for uniqueness and fast lookups

```javascript
const tags = ["js", "css", "js", "html", "css"];
const unique = [...new Set(tags)];
console.log(unique); // ['js', 'css', 'html']

const blocked = new Set(["spam@x.com", "bot@y.com"]);
console.log(blocked.has("spam@x.com")); // true (average O(1), vs O(n) for array.includes)

console.log(new Set([NaN, NaN]).size);           // 1
console.log(new Set([{ a: 1 }, { a: 1 }]).size); // 2 (different references)
```

**Explanation:** `Set` removes duplicates of primitives, but objects are unique by reference. Use `Set.has` instead of `array.includes` inside loops over large data. Modern engines (Node.js 22+) also have set operations such as `union`, `intersection`, and `difference`.

### Example 3: `WeakMap` for private data and metadata

```javascript
const privateData = new WeakMap();

class BankAccount {
  constructor(owner, balance) {
    privateData.set(this, { balance });
    this.owner = owner;
  }

  deposit(amount) {
    privateData.get(this).balance += amount;
    return this;
  }

  get balance() {
    return privateData.get(this).balance;
  }
}

const account = new BankAccount("Ada", 100).deposit(50);
console.log(account.balance);          // 150
console.log(Object.keys(account));     // ['owner']
```

**Explanation:** before `#private` fields existed, this was the standard way to keep private state. When an account object is no longer referenced, its private data is collected too.

### Example 4: Caching per object without leaks

```javascript
const layoutCache = new WeakMap();

function measure(element) {
  if (layoutCache.has(element)) return layoutCache.get(element);
  const size = { width: element.width, height: element.height }; // pretend this is expensive
  layoutCache.set(element, size);
  return size;
}

let element = { width: 300, height: 200 };
console.log(measure(element)); // computes
console.log(measure(element)); // cached
element = null; // the element and its cache entry can now be garbage collected
```

**Explanation:** with a `Map`, the cache would keep every element alive forever (a classic memory leak in SPAs that cache data per DOM node). With a `WeakMap`, cache entries live exactly as long as their keys.

### Example 5: `WeakSet` to mark objects

```javascript
const processed = new WeakSet();

function processOnce(request) {
  if (processed.has(request)) return "skipped";
  processed.add(request);
  return "processed";
}

const request = { url: "/api" };
console.log(processOnce(request)); // "processed"
console.log(processOnce(request)); // "skipped"

try {
  processed.add("string");
} catch (error) {
  console.log(error.name); // "TypeError" (primitives are not allowed)
}
```

**Explanation:** `WeakSet` records membership without preventing garbage collection. It is also used to detect circular references during deep traversal.

### Example 6: Converting `Map` to and from JSON

```javascript
const settings = new Map([["theme", "dark"], ["fontSize", 16]]);

const json = JSON.stringify(Object.fromEntries(settings));
console.log(json);                     // '{"theme":"dark","fontSize":16}'
console.log(JSON.stringify(settings)); // '{}' ← common mistake

const restored = new Map(Object.entries(JSON.parse(json)));
console.log(restored.get("fontSize")); // 16
```

**Explanation:** `JSON.stringify` does not know how to serialize `Map` and `Set`. Convert them to objects or arrays first (`Object.fromEntries`, `[...set]`). This works only when keys are strings.

## 5. Real-World Use Cases

- **`Map`:** caches keyed by IDs or objects, counting/grouping, LRU caches (insertion order helps), registries.
- **`Set`:** deduplication, selected item IDs, visited nodes in graph traversal, permission sets.
- **`WeakMap`:** per-DOM-node metadata, memoization keyed by objects, private data, framework internals (Vue 3 reactivity uses a `WeakMap` of target objects to dependencies).
- **`WeakSet`:** marking processed objects, cycle detection.

## 6. Common Interview Follow-Up Questions

**Q: When should you use `Map` instead of an object?**
A: For non-string keys, frequent additions/removals, a need for size and iteration order, or untrusted keys (avoiding prototype issues).

**Q: Why can't you iterate a `WeakMap`?**
A: Its entries can disappear at any time during garbage collection, so the contents are nondeterministic.

**Q: Can `WeakMap` keys be strings?**
A: No. Keys must be objects (or non-registered symbols in modern engines).

**Q: How does `Set` compare objects?**
A: By reference, using SameValueZero.

## 7. Common Mistakes and Best Practices

- **Mistake:** using objects as dictionaries with object keys (collisions).
- **Mistake:** expecting `Set` to dedupe objects by content.
- **Mistake:** `JSON.stringify(map)` giving `{}`.
- **Mistake:** caching per-object data in a `Map` and leaking memory.
- **Best practice:** use `Map`/`Set` for dynamic collections; `WeakMap`/`WeakSet` for object-associated metadata.

## 8. Key Takeaways

- `Map`: any key type, ordered, iterable, has `size`.
- `Set`: unique values, fast membership checks.
- `WeakMap`/`WeakSet`: object keys, weakly held, not iterable.
- Weak collections prevent memory leaks for per-object data.
- Convert `Map`/`Set` explicitly for JSON.

## References

- [MDN: Map](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map)
- [MDN: Set](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set)
- [MDN: WeakMap](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap)
- [MDN: WeakSet](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakSet)
- [JavaScript.info: Map and Set](https://javascript.info/map-set)
- [JavaScript.info: WeakMap and WeakSet](https://javascript.info/weakmap-weakset)
