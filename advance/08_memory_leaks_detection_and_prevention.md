# Question 08: Memory Leaks: Detection and Prevention

## 1. Interview Question

What causes memory leaks in JavaScript applications despite garbage collection? How do you detect them in the browser and in Node.js, and how do you prevent them?

## 2. Short Interview Answer

A memory leak in JavaScript is memory that is **still reachable but no longer needed**, so the garbage collector **cannot** free it. Common causes: (1) **forgotten event listeners** and subscriptions that reference components or DOM nodes; (2) **timers and intervals** never cleared; (3) **unbounded caches** and global collections (`Map`s keyed by request or user that only grow); (4) **closures** capturing large objects longer than needed; (5) **detached DOM nodes** removed from the page but still referenced from JavaScript; (6) accidental **global variables**; (7) in Node.js, per-request data stored in module-level variables, growing arrays of promises, or listeners added on every request (triggering `MaxListenersExceededWarning`). Detection: watch memory grow over repeated identical actions, then use **heap snapshots** (DevTools Memory panel), comparing snapshots to find growing object types and reading the **retainer path** that keeps them alive; in Node.js, use `--inspect`, `--heapsnapshot-signal`, `v8.writeHeapSnapshot()`, or `--heapsnapshot-near-heap-limit`. Prevention: clean up in lifecycle hooks (use `AbortController` signals for listeners), bound caches (LRU, TTL), use **`WeakMap`/`WeakRef`** for object-associated data, and avoid storing request-scoped data globally.

## 3. Detailed Explanation

### Common leak patterns

| Source | Why it leaks | Fix |
|---|---|---|
| Event listeners | Target (e.g. `window`) references the handler; handler references component state | Remove on cleanup; `{ signal }`; `{ once: true }` |
| Timers | Active timers keep callbacks and their closures alive | `clearInterval`/`clearTimeout` on cleanup |
| Unbounded caches | Entries are never evicted | LRU/TTL limits; `WeakMap` keyed by objects |
| Detached DOM | JS reference to removed nodes keeps the whole subtree alive | Release references; use `WeakMap` for node metadata |
| Closures | Long-lived closure retains a large captured context | Capture only what is needed; null out large references |
| Globals | Accidental `window.x` / module-level arrays | Strict mode; scoped state |
| Observers/subscriptions | `ResizeObserver`, store subscriptions, WebSocket handlers | `disconnect()` / `unsubscribe()` |
| Node.js listeners per request | `emitter.on` on a long-lived emitter for each request | Use `once`, remove listeners, or per-request emitters |

### Retainer paths

```mermaid
flowchart LR
    W(["window (GC root)"]) --> L["resize listener<br/>(function)"]
    L --> CTX["closure context"]
    CTX --> C["ChartComponent instance<br/>(unmounted, should be gone)"]
    C --> D["detached &lt;canvas&gt; + DOM subtree"]
    C --> DATA["50 MB dataset"]

    classDef root fill:#e9d5ff,stroke:#7e22ce,color:#000
    classDef path fill:#fde68a,stroke:#b45309,color:#000
    classDef leak fill:#fecaca,stroke:#b91c1c,color:#000
    class W root
    class L,CTX path
    class C,D,DATA leak
```

**Reading the diagram:** a heap snapshot's "Retainers" view shows this chain. The unmounted component (red) cannot be freed because a listener still registered on `window` (a root) references it through its closure. Removing the listener breaks the chain and frees everything downstream.

### Detection workflow

1. **Reproduce:** perform the same action repeatedly (open/close a modal 20 times; send 10,000 requests).
2. **Observe:** memory should return to a baseline after GC. A **sawtooth that trends upward** indicates a leak.
3. **Snapshot:** take heap snapshot A, repeat the action, force GC, take snapshot B.
4. **Compare:** sort by "# Delta" or "Size Delta" to find growing constructors (`Detached HTMLDivElement`, `ChartComponent`, `(closure)`).
5. **Follow retainers:** find the path from a GC root and break it in code.
6. **Verify:** repeat the measurement after the fix.

## 4. Code Examples

### Example 1: Listener leak and the fix

```javascript
// ❌ Leaks: the listener (and `this`, and its data) live as long as window
class ChartWidgetLeaky {
  constructor(element, data) {
    this.element = element;
    this.data = data;                    // potentially large
    window.addEventListener("resize", () => this.render());
  }
  render() { /* draw using this.data */ }
  destroy() { this.element.remove(); }  // listener is never removed
}

// ✅ Cleans up everything with one AbortController
class ChartWidget {
  #controller = new AbortController();

  constructor(element, data) {
    this.element = element;
    this.data = data;
    const { signal } = this.#controller;
    window.addEventListener("resize", () => this.render(), { signal });
    this.observer = new ResizeObserver(() => this.render());
    this.observer.observe(element);
  }

  render() { /* draw using this.data */ }

  destroy() {
    this.#controller.abort();      // removes all listeners registered with the signal
    this.observer.disconnect();
    this.element.remove();
    this.data = null;              // optional: release large data early
  }
}
```

**Explanation:** the leaky version is retained by `window` through the arrow function. The fixed version removes every listener and observer in `destroy`. In React, the equivalent is returning a cleanup function from `useEffect`.

### Example 2: Unbounded cache vs bounded LRU cache

```javascript
// ❌ Grows forever on a long-running server
const responseCache = new Map();
function cacheResponseLeaky(url, body) {
  responseCache.set(url, body);
}

// ✅ Bounded LRU using Map's insertion order
class LruCache {
  #map = new Map();
  constructor(limit) {
    this.limit = limit;
  }
  get(key) {
    if (!this.#map.has(key)) return undefined;
    const value = this.#map.get(key);
    this.#map.delete(key);       // move to most-recent position
    this.#map.set(key, value);
    return value;
  }
  set(key, value) {
    this.#map.delete(key);
    this.#map.set(key, value);
    if (this.#map.size > this.limit) {
      this.#map.delete(this.#map.keys().next().value); // evict least recently used
    }
  }
  get size() {
    return this.#map.size;
  }
}

const cache = new LruCache(2);
cache.set("a", 1);
cache.set("b", 2);
cache.get("a");          // "a" becomes most recent
cache.set("c", 3);       // evicts "b"
console.log(cache.get("b"), cache.get("a"), cache.size); // undefined 1 2
```

**Explanation:** caches keyed by URLs, user IDs, or query strings must have a size limit and often a TTL. Libraries like `lru-cache` provide tested implementations.

### Example 3: Detached DOM nodes

```javascript
const removedRows = []; // ❌ module-level array keeping references

function removeRow(row) {
  row.remove();           // removed from the document...
  removedRows.push(row);  // ...but still reachable → "Detached HTMLTableRowElement"
}

// ✅ Keep metadata keyed by nodes in a WeakMap instead
const rowMetadata = new WeakMap();
function trackRow(row, meta) {
  rowMetadata.set(row, meta); // entry disappears when the row is collected
}
```

**Explanation:** a detached node retains its entire subtree and any data attached to it. Heap snapshots show them under "Detached" in the class filter.

### Example 4: Node.js per-request listener leak

```javascript
import { EventEmitter } from "node:events";

const configEvents = new EventEmitter(); // long-lived, module-level

// ❌ Adds a listener per request and never removes it
function handleRequestLeaky(req, res) {
  configEvents.on("change", () => res.write("config changed"));
}

// ✅ Remove the listener when the request ends
function handleRequest(req, res) {
  const onChange = () => res.write("config changed");
  configEvents.on("change", onChange);
  res.on("close", () => configEvents.off("change", onChange));
}

console.log(configEvents.getMaxListeners()); // 10: exceeding it prints a MaxListenersExceededWarning
```

**Explanation:** Node prints `MaxListenersExceededWarning: Possible EventEmitter memory leak detected` when more than 10 listeners are added for one event. Treat this warning as a bug report, not something to silence with `setMaxListeners(0)`.

### Example 5: Capturing heap snapshots in Node.js

```javascript
import { writeHeapSnapshot } from "node:v8";

// Take a snapshot on demand (e.g. from an admin-only endpoint or a signal handler)
process.on("SIGUSR2", () => {
  const file = writeHeapSnapshot(); // writes Heap-<date>-<pid>.heapsnapshot
  console.log(`Heap snapshot written to ${file}`);
});

// Other options:
//   node --inspect app.js                         → Chrome DevTools → Memory tab
//   node --heapsnapshot-near-heap-limit=2 app.js  → snapshot automatically before OOM
//   node --heapsnapshot-signal=SIGUSR2 app.js     → built-in signal handler
```

**Explanation:** open the `.heapsnapshot` file in Chrome DevTools (Memory → Load) and compare snapshots. Writing a snapshot pauses the process and needs memory roughly equal to the heap size, so be careful in production. (`SIGUSR2` is not available on Windows.)

## 5. Real-World Use Cases

- **SPAs:** leaks from route changes that leave listeners, intervals, and subscriptions behind; tabs that grow to gigabytes over a workday.
- **Node.js services:** gradual memory growth causing out-of-memory restarts in containers.
- **Dashboards:** polling intervals and WebSocket handlers not cleaned up.
- **Testing:** Jest's `--detectLeaks` and memory tests in CI for critical components.

## 6. Common Interview Follow-Up Questions

**Q: How can there be leaks if JavaScript has GC?**
A: GC frees only unreachable memory. Leaks are objects that are still reachable through forgotten references.

**Q: What is a detached DOM node?**
A: A node removed from the document but still referenced from JavaScript, keeping its whole subtree in memory.

**Q: How do you find what keeps an object alive?**
A: Inspect its retainers path in a heap snapshot.

**Q: How do `WeakMap` and `WeakRef` help?**
A: They hold objects without preventing collection, suitable for caches and metadata keyed by objects.

## 7. Common Mistakes and Best Practices

- **Mistake:** suppressing `MaxListenersExceededWarning` instead of fixing it.
- **Mistake:** caches without size limits on servers.
- **Mistake:** missing cleanup in component lifecycles.
- **Best practice:** pair every subscription with an unsubscription (use `AbortController`).
- **Best practice:** monitor memory in production and test repeated user flows for growth.

## 8. Key Takeaways

- Leaks are unwanted reachability; GC cannot free reachable objects.
- Common causes: listeners, timers, caches, detached DOM, closures, globals.
- Detect with repeated actions, heap snapshot comparison, and retainer paths.
- Prevent with cleanup, bounded caches, and weak references.
- Node.js listener warnings are early signs of leaks.

## References

- [Chrome DevTools: Fix memory problems](https://developer.chrome.com/docs/devtools/memory-problems)
- [Chrome DevTools: Record heap snapshots](https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots)
- [MDN: Memory management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management)
- [Node.js: Using heap snapshots](https://nodejs.org/en/learn/diagnostics/memory/using-heap-snapshot)
- [Node.js: events — MaxListenersExceededWarning](https://nodejs.org/api/events.html#eventsdefaultmaxlisteners)
