# Question 30: Immutable and Persistent Data Structures

## 1. Interview Question

What are persistent data structures, and how do they differ from simply freezing objects or copying them? Explain structural sharing, how libraries like Immer and Immutable.js work, the performance trade-offs, and when immutable data is worth the cost.

## 2. Short Interview Answer

An **immutable** value cannot change after creation. A **persistent data structure** is an immutable structure where "updates" return a **new version** while **old versions remain valid**, implemented efficiently through **structural sharing**: the new version reuses all unchanged parts of the old one and copies only the **path** to the change. **`Object.freeze`** only prevents mutation (shallowly) and does nothing for update efficiency; **naive copying** (`structuredClone` or deep spreads) is O(n) per update. Persistent structures make updates **O(log n)** (for example, Immutable.js uses **hash array mapped tries (HAMT)** with a branching factor of 32, so lookups and updates touch about log₃₂(n) nodes, practically a handful). **Immer** takes a different approach: you write "mutating" code on a **Proxy draft**, and Immer records changes and produces a new plain-object tree with structural sharing (copy-on-write), optionally freezing the result. Benefits: **cheap change detection** by reference (`prev !== next`), **undo/redo and time travel** for free, safe sharing across async code, and no defensive copying. Costs: allocation overhead, slower individual operations than in-place mutation, conversion costs between plain JS and library types (Immutable.js), and learning curve. Native support is arriving slowly: **change-array-by-copy** methods (`toSorted`, `toSpliced`, `with`) are standard; the Records & Tuples proposal was withdrawn.

## 3. Detailed Explanation

### Structural sharing in a tree

```mermaid
flowchart TB
    subgraph V1["Version 1"]
        R1["root"] --> A1["users"]
        R1 --> B1["settings"]
        A1 --> U1["user 1"]
        A1 --> U2["user 2"]
        B1 --> T1["theme"]
    end
    subgraph V2["Version 2 (user 2 renamed)"]
        R2["root'"] --> A2["users'"]
        R2 --> B1
        A2 --> U1
        A2 --> U2b["user 2'"]
    end

    classDef old fill:#e5e7eb,stroke:#374151,color:#000
    classDef shared fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef fresh fill:#bbf7d0,stroke:#15803d,color:#000
    class R1,A1,U2 old
    class B1,U1,T1 shared
    class R2,A2,U2b fresh
```

**Reading the diagram:** updating user 2 creates new nodes only along the path root → users → user 2 (green). Everything else (blue) is shared between versions, so the update costs O(depth), not O(size), and version 1 remains intact.

### Approaches compared

| Approach | Update cost | Old version preserved | Change detection | Notes |
|---|---|---|---|---|
| In-place mutation | O(1) | ❌ | Requires deep compare/observers | Fastest, unsafe to share |
| `Object.freeze` | — | — | — | Prevents mutation only, shallow |
| Deep clone per update | O(n) | ✅ | Reference compare | Simple, slow for big data |
| Manual spread (path copy) | O(depth × width) | ✅ | Reference compare | Verbose for deep data |
| Immer (copy-on-write proxies) | ≈ O(changed path) | ✅ | Reference compare | Plain JS objects, ergonomic |
| Immutable.js (HAMT/tries) | O(log₃₂ n) | ✅ | Reference + value equality | Custom types, conversion cost |

### How a HAMT-style vector works (intuition)

A persistent vector stores elements in a tree with 32-way branching. Updating index *i* copies the leaf containing *i* and its ancestors (about log₃₂ n nodes: 4 levels for a million elements), sharing all other subtrees.

## 4. Code Examples

### Example 1: Freezing is not persistence

```javascript
"use strict";
const frozen = Object.freeze({ tags: ["a"], count: 1 });

try {
  frozen.count = 2;
} catch (error) {
  console.log(error.name); // "TypeError"
}

frozen.tags.push("b");     // shallow: nested array is still mutable
console.log(frozen.tags);  // ['a', 'b']

const next = { ...frozen, count: 2 }; // creating a new version is still manual
console.log(next.tags === frozen.tags); // true (shared, and mutable!)
```

**Explanation:** freezing prevents some accidental mutations but provides neither deep immutability nor efficient updates. Shared mutable children remain a hazard.

### Example 2: A tiny persistent list (structural sharing)

```javascript
// Immutable singly linked list: prepending shares the entire old list
const EMPTY = null;
const cons = (head, tail) => Object.freeze({ head, tail });

const toArray = (list) => {
  const out = [];
  for (let node = list; node; node = node.tail) out.push(node.head);
  return out;
};

const base = cons(2, cons(3, EMPTY));    // [2, 3]
const withOne = cons(1, base);           // [1, 2, 3], O(1), shares `base`
const withZero = cons(0, base);          // [0, 2, 3], also shares `base`

console.log(toArray(withOne), toArray(withZero), toArray(base)); // [1, 2, 3] [0, 2, 3] [2, 3]
console.log(withOne.tail === withZero.tail); // true (same shared structure)
```

**Explanation:** three versions coexist with only three extra nodes in total. This is the simplest persistent data structure; functional languages use it extensively.

### Example 3: A persistent path-copying update helper

```javascript
function setIn(obj, [key, ...rest], value) {
  const current = obj?.[key];
  const updated = rest.length === 0 ? value : setIn(current ?? {}, rest, value);
  if (Object.is(current, updated)) return obj;          // no change → same reference
  return Array.isArray(obj)
    ? obj.with(key, updated)                              // ES2023 change-array-by-copy
    : { ...obj, [key]: updated };
}

const state = {
  users: [{ name: "Ada" }, { name: "Bob" }],
  settings: { theme: "dark" },
};

const renamed = setIn(state, ["users", 1, "name"], "Robert");
console.log(renamed.users[1].name, state.users[1].name);   // "Robert" "Bob"
console.log(renamed.settings === state.settings);           // true (shared)
console.log(renamed.users[0] === state.users[0]);           // true (shared)
console.log(setIn(state, ["settings", "theme"], "dark") === state); // true (no-op keeps identity)
```

**Explanation:** only the path is copied. Returning the same reference for no-op updates is important: it lets React and memoized selectors skip work.

### Example 4: Immer's copy-on-write drafts

```javascript
// npm install immer
import { produce } from "immer";

const baseState = {
  todos: [
    { id: 1, text: "Write", done: false },
    { id: 2, text: "Test", done: false },
  ],
  filter: "all",
};

const nextState = produce(baseState, (draft) => {
  const todo = draft.todos.find((t) => t.id === 2);
  todo.done = true;                 // looks like mutation, recorded on a Proxy draft
  draft.todos.push({ id: 3, text: "Ship", done: false });
});

console.log(baseState.todos.length, nextState.todos.length); // 2 3
console.log(nextState.todos[0] === baseState.todos[0]);      // true (untouched → shared)
console.log(nextState.todos[1] === baseState.todos[1]);      // false (changed → copied)
console.log(Object.isFrozen(nextState));                      // true (auto-freeze)
```

**Explanation:** Immer wraps the base state in Proxies; on the first write to an object, it creates a shallow copy (copy-on-write) and records the change. `produce` then builds the new tree, reusing every unmodified object. Redux Toolkit uses Immer in `createSlice` reducers.

### Example 5: Measuring the cost of naive deep copying

```javascript
const big = { items: Array.from({ length: 100_000 }, (_, i) => ({ id: i, value: i })) };

let start = performance.now();
const cloned = structuredClone(big);
cloned.items[5] = { ...cloned.items[5], value: -1 };
const cloneMs = performance.now() - start;

start = performance.now();
const shared = { ...big, items: big.items.with(5, { ...big.items[5], value: -1 }) };
const shareMs = performance.now() - start;

console.log(cloned.items[5].value, shared.items[5].value);   // -1 -1
console.log(shared.items[6] === big.items[6], cloneMs > shareMs); // true true
```

**Explanation:** deep cloning copies 100,000 objects to change one. The structurally shared version copies one array of references (still O(n) for the array itself) plus one object, and shares all items. For huge collections updated frequently, trie-based structures (Immutable.js) reduce even the array copy to O(log n).

## 5. Real-World Use Cases

- **State management:** Redux/Zustand/React state with immutable updates; Immer for ergonomics.
- **Undo/redo:** keeping previous versions cheaply (editors, design tools).
- **Collaborative apps and CRDTs:** versioned documents.
- **Caching and memoization:** reference equality as a cheap cache key.
- **Concurrency:** sharing data between async tasks without defensive copying.

## 6. Common Interview Follow-Up Questions

**Q: What is structural sharing?**
A: Reusing unchanged parts of a data structure between versions and copying only the changed path.

**Q: How does Immer work internally?**
A: It uses Proxies to track writes on a draft, applies copy-on-write, and produces a new tree that shares untouched nodes.

**Q: Why might Immutable.js be a poor fit today?**
A: Its custom collection types require conversion (`toJS`), don't work naturally with plain JS tooling, and add bundle size; Immer works with plain objects.

**Q: Is immutability always slower?**
A: Individual updates are slower than mutation, but whole-app performance often improves due to cheap change detection and fewer defensive copies.

## 7. Common Mistakes and Best Practices

- **Mistake:** deep cloning entire state on every update.
- **Mistake:** assuming `Object.freeze` gives deep immutability.
- **Mistake:** creating new references for no-op updates (breaks memoization).
- **Best practice:** use path copying/Immer for application state.
- **Best practice:** consider persistent collections for very large, frequently updated data.

## 8. Key Takeaways

- Persistent structures keep old versions valid via structural sharing.
- Freezing prevents mutation; it does not make updates efficient.
- Path copying updates cost proportional to depth, not size.
- Immer offers mutable-style syntax with immutable results; Immutable.js uses tries.
- Benefits: cheap change detection, undo, safe sharing; costs: allocation and tooling.

## References

- [Immer documentation](https://immerjs.github.io/immer/)
- [Immutable.js documentation](https://immutable-js.com/)
- [MDN: Array.prototype.with()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/with)
- [Redux: Immutable Update Patterns](https://redux.js.org/usage/structuring-reducers/immutable-update-patterns)
- [Wikipedia: Persistent data structure](https://en.wikipedia.org/wiki/Persistent_data_structure)
