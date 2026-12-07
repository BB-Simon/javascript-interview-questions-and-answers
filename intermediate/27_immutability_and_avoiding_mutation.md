# Question 27: Immutability and Avoiding Mutation

## 1. Interview Question

What is immutability, and why does it matter in JavaScript applications? How do `Object.freeze`, `Object.seal`, and `const` differ, and how do you update nested data immutably?

## 2. Short Interview Answer

Immutability means **data is never changed after it is created**; to "change" something, you create a **new** value with the update applied. In JavaScript, primitives are already immutable, but objects and arrays are mutable by default. Immutability matters because shared mutable data causes hard-to-trace bugs (one part of the code changes data another part depends on), and because frameworks like React and Redux detect changes by **comparing references**: mutating an object in place keeps the same reference, so changes can be missed. `const` only prevents **reassigning the variable**; it does not make the object immutable. `Object.freeze` makes an object's own properties read-only and prevents adding or removing properties, but only **shallowly**. `Object.seal` prevents adding/removing properties but still allows changing existing values. For nested updates, copy each level along the changed path with spread or non-mutating array methods, use `structuredClone` for full copies, or a library such as Immer.

## 3. Detailed Explanation

### Mutable vs immutable operations

| Mutating (avoid on shared data) | Non-mutating alternative |
|---|---|
| `arr.push(x)` | `[...arr, x]` |
| `arr.pop()` | `arr.slice(0, -1)` |
| `arr.splice(i, 1)` | `arr.toSpliced(i, 1)` or `arr.filter((_, j) => j !== i)` |
| `arr.sort()` | `arr.toSorted()` or `[...arr].sort()` |
| `arr.reverse()` | `arr.toReversed()` |
| `arr[i] = x` | `arr.with(i, x)` or `arr.map(...)` |
| `obj.key = value` | `{ ...obj, key: value }` |
| `delete obj.key` | `const { key, ...rest } = obj` |

### `const` vs `Object.seal` vs `Object.freeze`

| | Reassign variable | Add property | Delete property | Change property value |
|---|---|---|---|---|
| `const obj = {}` | ❌ | ✅ | ✅ | ✅ |
| `Object.preventExtensions(obj)` | — | ❌ | ✅ | ✅ |
| `Object.seal(obj)` | — | ❌ | ❌ | ✅ |
| `Object.freeze(obj)` | — | ❌ | ❌ | ❌ |

All of these are **shallow**: nested objects remain mutable unless frozen separately. Violations fail silently in sloppy mode and throw `TypeError` in strict mode.

### Structural sharing

When updating immutably, you copy only the objects **on the path to the change**. Everything else is reused by reference:

```mermaid
flowchart TB
    subgraph Before["state (before)"]
        S1["state"] --> U1["user"]
        S1 --> T1["todos"]
        T1 --> A1["todo 1"]
        T1 --> B1["todo 2"]
    end

    subgraph After["nextState (todo 2 toggled)"]
        S2["nextState (new)"] --> U1
        S2 --> T2["todos (new)"]
        T2 --> A1
        T2 --> B2["todo 2 (new)"]
    end

    classDef shared fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef fresh fill:#bbf7d0,stroke:#15803d,color:#000
    classDef old fill:#e5e7eb,stroke:#374151,color:#000
    class U1,A1 shared
    class S2,T2,B2 fresh
    class S1,T1,B1 old
```

**Reading the diagram:** green nodes are new copies along the changed path; blue nodes (`user`, `todo 1`) are shared between old and new state. Comparing references instantly shows what changed: `nextState.user === state.user` (unchanged), `nextState.todos !== state.todos` (changed).

## 4. Code Examples

### Example 1: The shared-mutation bug

```javascript
const defaultFilters = { status: "all", tags: [] };

function createSearch(overrides) {
  const filters = defaultFilters; // NOT a copy
  Object.assign(filters, overrides);
  return filters;
}

const searchA = createSearch({ status: "open" });
const searchB = createSearch({});

console.log(searchB.status);        // "open" ← leaked from searchA!
console.log(defaultFilters.status); // "open" ← defaults corrupted
```

**Explanation:** `filters` references the same object as `defaultFilters`, so the "defaults" are mutated for every future caller. The fix is to create new objects: `const filters = { ...defaultFilters, ...overrides };` (and copy `tags` too if it will be modified).

### Example 2: `const` and `Object.freeze` are not the same

```javascript
"use strict";

const config = { api: { url: "https://api.example.com" }, retries: 3 };
config.retries = 5;           // allowed: const does not freeze contents
console.log(config.retries);  // 5

const frozen = Object.freeze({ api: { url: "https://api.example.com" }, retries: 3 });

try {
  frozen.retries = 5;
} catch (error) {
  console.log(error.name);    // "TypeError" (strict mode)
}

frozen.api.url = "https://evil.example.com"; // nested object is NOT frozen
console.log(frozen.api.url);  // "https://evil.example.com"
```

**Explanation:** `freeze` is shallow. To protect nested data, freeze recursively:

```javascript
function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Reflect.ownKeys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
}

const safeConfig = deepFreeze({ api: { url: "https://api.example.com" } });
console.log(Object.isFrozen(safeConfig.api)); // true
```

`Reflect.ownKeys` includes symbol and non-enumerable keys. Deep freezing is useful in development to catch accidental mutations; it has a cost, so it is often skipped in production hot paths.

### Example 3: Immutable nested updates

```javascript
const state = {
  user: { id: 1, profile: { name: "Ada", address: { city: "London" } } },
  settings: { theme: "light" },
};

const moved = {
  ...state,
  user: {
    ...state.user,
    profile: {
      ...state.user.profile,
      address: { ...state.user.profile.address, city: "Paris" },
    },
  },
};

console.log(state.user.profile.address.city); // "London"
console.log(moved.user.profile.address.city); // "Paris"
console.log(moved.settings === state.settings); // true (structural sharing)
```

**Explanation:** each level on the path is copied with spread. Deep nesting makes this verbose; flatten your state where possible, or use a helper library.

### Example 4: Immer-style updates (library pattern)

```javascript
// With the Immer library (npm install immer):
// import { produce } from "immer";
//
// const moved = produce(state, (draft) => {
//   draft.user.profile.address.city = "Paris"; // looks like mutation
// });
//
// Immer tracks changes on a proxy "draft" and produces a new immutable
// object with structural sharing. The original `state` is unchanged.
```

**Explanation:** Immer lets you write familiar mutating code on a draft and turns it into an immutable update. Redux Toolkit uses Immer internally in `createSlice` reducers.

### Example 5: Immutable array operations

```javascript
const todos = [
  { id: 1, title: "Write", done: false },
  { id: 2, title: "Test", done: false },
];

const added = [...todos, { id: 3, title: "Deploy", done: false }];
const removed = todos.filter((todo) => todo.id !== 1);
const toggled = todos.map((todo) => (todo.id === 2 ? { ...todo, done: true } : todo));
const sorted = todos.toSorted((a, b) => a.title.localeCompare(b.title));

console.log(todos.length, added.length, removed.length); // 2 3 1
console.log(toggled[1].done, todos[1].done);             // true false
console.log(sorted.map((t) => t.title));                 // ['Test', 'Write']
```

**Explanation:** every operation returns a new array; `todos` stays intact. Note that `toggled[0] === todos[0]` is `true`: unchanged items are shared.

## 5. Real-World Use Cases

- **React state:** `setItems((prev) => [...prev, newItem])`; mutating state directly can cause missed re-renders.
- **Redux:** reducers must return new state objects; DevTools time-travel depends on old states remaining intact.
- **Configuration:** freeze configuration objects at startup to prevent accidental runtime changes.
- **Concurrency:** immutable data can be safely shared between async tasks without race conditions on shared objects.
- **Undo/redo:** keep previous immutable states as history.

## 6. Common Interview Follow-Up Questions

**Q: Does `const` make an object immutable?**
A: No. It prevents reassignment of the variable only.

**Q: What is the difference between `Object.freeze` and `Object.seal`?**
A: Both prevent adding/removing properties; `freeze` also makes existing properties read-only.

**Q: Why does React need immutable updates?**
A: React compares old and new state with `Object.is`. Mutating in place keeps the same reference, so React may skip re-rendering.

**Q: Isn't copying data slow?**
A: Structural sharing copies only the changed path, which is usually cheap. For very large or frequently changing data, measure; specialized persistent data structures (advanced topic) can help.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming spread or `Object.freeze` is deep.
- **Mistake:** calling `sort`/`reverse`/`splice` on state arrays.
- **Mistake:** mutating function arguments.
- **Best practice:** use non-mutating methods (`map`, `filter`, `toSorted`, `with`) and spread.
- **Best practice:** keep state flat to simplify immutable updates; use Immer for complex nested updates.

## 8. Key Takeaways

- Immutability means creating new values instead of modifying existing ones.
- `const` ≠ immutable; `Object.freeze` is shallow; `Object.seal` still allows value changes.
- Immutable updates enable cheap change detection by reference.
- Copy only the changed path (structural sharing).
- Prefer non-mutating array methods and spread; consider Immer for deep updates.

## References

- [MDN: Object.freeze()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze)
- [MDN: Object.seal()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/seal)
- [React: Updating Objects in State](https://react.dev/learn/updating-objects-in-state)
- [Redux: Immutable Update Patterns](https://redux.js.org/usage/structuring-reducers/immutable-update-patterns)
- [Immer documentation](https://immerjs.github.io/immer/)
