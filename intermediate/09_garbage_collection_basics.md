# Question 09: Garbage Collection Basics

## 1. Interview Question

How does JavaScript manage memory? What is garbage collection, what does "reachability" mean, and what are common ways developers accidentally keep objects in memory?

## 2. Short Interview Answer

JavaScript manages memory automatically. Memory is **allocated** when you create values (objects, arrays, strings, closures) and **released** by the **garbage collector (GC)** when values are no longer needed. Modern engines decide what is "no longer needed" using **reachability**: starting from **roots** (global variables, the current call stack, active closures, and engine-internal references), the GC follows references; anything that cannot be reached from a root is garbage and can be freed. This is the core idea of the **mark-and-sweep** algorithm, which also handles circular references correctly. Developers cannot trigger GC directly, but they can cause **memory leaks** by keeping unwanted references: forgotten timers and event listeners, growing caches or global arrays, detached DOM nodes still referenced from JavaScript, and closures capturing large data.

## 3. Detailed Explanation

### The memory lifecycle

1. **Allocate:** `const user = { name: "Ada" };` allocates an object in the heap.
2. **Use:** read and write it.
3. **Release:** when nothing references it anymore, the GC reclaims the memory automatically.

### Roots and reachability

**Roots** are values the engine always considers alive:

- Global variables and the global object.
- Local variables and parameters of functions currently on the call stack.
- Variables captured by closures that are themselves reachable.
- Internal references held by the runtime (registered event listeners, pending timers and promises, DOM tree references).

A value is **reachable** if there is a chain of references from any root to it.

```mermaid
flowchart LR
    subgraph Roots["Roots"]
        G["Global scope"]
        S["Call stack variables"]
        T["Active timers / listeners"]
    end

    G --> A["appState object"]
    A --> U["users array"]
    U --> U1["user Ada"]
    S --> R["request object"]
    T --> H["click handler closure"]
    H --> C["captured config"]

    X1["old report object"] --> X2["report rows"]
    X2 --> X1

    classDef root fill:#fde68a,stroke:#b45309,color:#000
    classDef live fill:#bbf7d0,stroke:#15803d,color:#000
    classDef garbage fill:#fecaca,stroke:#b91c1c,color:#000
    class G,S,T root
    class A,U,U1,R,H,C live
    class X1,X2 garbage
```

**Reading the diagram:** green objects are reachable from a root (yellow) and stay in memory. The red objects reference **each other** (a cycle) but are not reachable from any root, so mark-and-sweep collects them. Older reference-counting collectors could not free such cycles.

### Mark-and-sweep in brief

1. **Mark:** start at the roots and mark everything reachable.
2. **Sweep:** free everything that was not marked.

Modern engines such as V8 add many optimizations (generational collection, incremental and concurrent marking) to make this fast and avoid long pauses. These internals are covered at the advanced level.

### What you can and cannot control

- You **cannot** force garbage collection in normal JavaScript code.
- You **can** remove references (`cache.delete(key)`, `removeEventListener`, `clearInterval`, set a variable to `null` when a long-lived object should release something).
- You **can** use `WeakMap`/`WeakSet`, whose keys do not prevent garbage collection.

### Common sources of leaks

| Leak | Why the memory is retained |
|---|---|
| Forgotten `setInterval` | The runtime holds the callback, which holds its closure |
| Event listeners on long-lived objects (`window`, `document`) | The listener and everything it captures stay reachable |
| Unbounded caches / global arrays | They keep growing; nothing is ever removed |
| Detached DOM nodes | Removed from the page but still referenced by a JavaScript variable |
| Closures capturing large data | Captured variables live as long as the closure |
| Accidental globals (sloppy mode) | Global variables are roots |

## 4. Code Examples

### Example 1: Values becoming unreachable

```javascript
let user = { name: "Ada", profile: { bio: "Mathematician" } };
let alias = user;

user = null;  // the object is still reachable through `alias`
alias = null; // now nothing references it: it becomes garbage
```

**Explanation:** an object is collected only when **no** reachable references remain. Setting one variable to `null` is not enough if another reference exists. The exact moment of collection is decided by the engine.

### Example 2: Circular references are fine

```javascript
function createPair() {
  const parent = { name: "parent" };
  const child = { name: "child", parent };
  parent.child = child; // circular: parent ↔ child
  return "done";
}

createPair();
// After the function returns, parent and child reference each other,
// but nothing reachable references them, so both can be collected.
```

**Explanation:** mark-and-sweep starts from roots, so mutually referencing objects that are not reachable from a root are freed. This is a common interview check of whether you know modern GC is not purely reference counting.

### Example 3: A leaking interval and the fix

```javascript
function startPolling(url) {
  const results = []; // grows forever while the interval is active

  const intervalId = setInterval(async () => {
    const response = await fetch(url);
    results.push(await response.json());
  }, 5000);

  return function stopPolling() {
    clearInterval(intervalId); // releases the callback and its closure
  };
}

const stop = startPolling("https://api.example.com/status");
// ...later, when the component or page section is no longer needed:
stop();
```

**Explanation:** while the interval runs, the runtime references the callback, which references `results` and `url`. If you never call `clearInterval`, `results` grows forever. Returning a cleanup function is the standard pattern (React effects use exactly this shape).

### Example 4: Event listeners with `AbortController`

```javascript
function setupResizeHandler(chart) {
  const controller = new AbortController();

  window.addEventListener(
    "resize",
    () => chart.redraw(window.innerWidth),
    { signal: controller.signal }
  );

  return () => controller.abort(); // removes the listener
}

// const cleanup = setupResizeHandler(myChart);
// cleanup(); // when the chart is destroyed
```

**Explanation:** `window` lives as long as the page. A listener on it keeps `chart` alive even after the chart is removed from the screen. Aborting the controller removes the listener and allows `chart` to be collected.

### Example 5: `WeakMap` for metadata without leaks

```javascript
const clickCounts = new WeakMap();

function trackClick(element) {
  clickCounts.set(element, (clickCounts.get(element) ?? 0) + 1);
}

// const button = document.querySelector("#buy");
// trackClick(button);
// If the button is removed from the DOM and no other references exist,
// both the element and its WeakMap entry can be garbage collected.
```

**Explanation:** a regular `Map` would keep the element alive as a key forever. A `WeakMap` holds its keys **weakly**: the entry does not prevent garbage collection of the key object. WeakMaps are not iterable and have no `size`, precisely because entries can disappear at any time.

### Example 6: Bounded cache

```javascript
function createLruCache(maxEntries = 100) {
  const cache = new Map(); // Map preserves insertion order

  return {
    get(key) {
      if (!cache.has(key)) return undefined;
      const value = cache.get(key);
      cache.delete(key);
      cache.set(key, value); // move to the "most recently used" end
      return value;
    },
    set(key, value) {
      cache.delete(key);
      cache.set(key, value);
      if (cache.size > maxEntries) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey); // evict least recently used
      }
    },
    get size() {
      return cache.size;
    },
  };
}

const cache = createLruCache(2);
cache.set("a", 1);
cache.set("b", 2);
cache.get("a");     // "a" becomes most recent
cache.set("c", 3);  // evicts "b"
console.log(cache.get("b"), cache.size); // undefined 2
```

**Explanation:** an unbounded cache is a slow memory leak in long-running Node.js servers. An LRU (least recently used) limit ensures memory stays bounded.

## 5. Real-World Use Cases

- **Single-page applications:** cleaning up listeners, intervals, subscriptions, and observers when components unmount.
- **Node.js servers:** bounded caches, avoiding per-request data stored in module-level arrays, closing database connections.
- **Data-heavy dashboards:** releasing references to large datasets when switching views.
- **Debugging:** Chrome DevTools Memory panel (heap snapshots) to find detached DOM nodes and growing objects.

## 6. Common Interview Follow-Up Questions

**Q: Can you force garbage collection in JavaScript?**
A: Not in standard code. Node.js can expose `global.gc()` with the `--expose-gc` flag for testing only.

**Q: Does setting a variable to `null` free memory immediately?**
A: No. It removes one reference. The object is collected later, only if no other references remain.

**Q: Why are circular references not a problem?**
A: Mark-and-sweep frees anything unreachable from roots, regardless of references between the unreachable objects themselves.

**Q: What is the difference between `Map` and `WeakMap` for memory?**
A: A `Map` keeps keys alive; a `WeakMap` does not prevent its object keys from being collected.

## 7. Common Mistakes and Best Practices

- **Mistake:** never clearing intervals or removing listeners on long-lived targets.
- **Mistake:** unbounded caches and module-level arrays in servers.
- **Mistake:** keeping references to removed DOM nodes.
- **Best practice:** return cleanup functions; use `AbortController` for listeners and fetches.
- **Best practice:** use `WeakMap`/`WeakSet` for object-keyed metadata.
- **Best practice:** profile memory with heap snapshots when usage grows over time.

## 8. Key Takeaways

- Memory is allocated automatically and freed by the garbage collector.
- Reachability from roots determines what stays alive (mark-and-sweep).
- Circular references are collected when unreachable.
- Leaks come from unintended references: timers, listeners, caches, detached DOM, closures.
- Clean up resources and use weak collections where appropriate.

## References

- [MDN: Memory management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management)
- [JavaScript.info: Garbage collection](https://javascript.info/garbage-collection)
- [MDN: WeakMap](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap)
- [Chrome DevTools: Fix memory problems](https://developer.chrome.com/docs/devtools/memory-problems)
