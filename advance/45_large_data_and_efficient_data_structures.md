# Question 45: Handling Large Data, Efficient Data Structures, and Memoization Trade-offs

## 1. Interview Question

How do you process large datasets efficiently in JavaScript? Discuss choosing data structures by access pattern (`Map`/`Set` vs arrays/objects, typed arrays, heaps, indexes), algorithmic complexity pitfalls in common array code, streaming instead of loading everything into memory, and the trade-offs of memoization and caching (memory growth, invalidation, key computation).

## 2. Short Interview Answer

Most performance problems with large data come from **algorithmic complexity**, not micro-optimizations: an innocent `array.find` or `includes` inside a loop makes code **O(n²)**, and replacing it with a **`Map` or `Set` index** makes it **O(n)**. Choose data structures by **access pattern**: `Map`/`Set` for keyed lookups and membership (O(1) average), arrays for ordered iteration, **typed arrays** (`Float64Array`, `Int32Array`) for large numeric data (compact, contiguous memory, no boxing, transferable to workers), and specialized structures like a **binary heap** for top-K or priority queues (O(n log k) instead of sorting everything). For data that doesn't fit comfortably in memory, **stream** it (Node streams, async iterators, `fetch` response bodies) and process records incrementally, and **paginate** or aggregate on the server rather than shipping everything to the client. **Memoization** trades **memory for CPU**: it helps when a pure function is called repeatedly with the **same inputs** and is expensive; it hurts when inputs rarely repeat, when the cache grows unbounded (memory leak), when computing the cache key is as costly as the work, or when cached results become **stale**. Use **bounded caches** (LRU), **`WeakMap`** keyed by objects, TTLs, and explicit invalidation, and measure hit rates.

## 3. Detailed Explanation

### Data structure selection

| Need | Structure | Complexity |
|---|---|---|
| Lookup by key | `Map` (or object for static string keys) | O(1) average |
| Membership / dedupe | `Set` | O(1) average |
| Ordered list, iterate | Array | O(n) iterate; O(1) index |
| Large numeric arrays | Typed arrays | O(1) access, ~8 bytes per float64 |
| Top-K / priority | Binary heap | O(log n) push/pop |
| Range queries / sorted access | Sorted array + binary search (or B-tree) | O(log n) search |
| Group by key | `Map<key, array>` (`Map.groupBy` in ES2024) | O(n) build |
| Recently used with eviction | `Map` (insertion order) as LRU | O(1) get/set |

### Complexity traps

```mermaid
flowchart LR
    subgraph Quadratic["O(n × m) hidden in loops"]
        A["orders.map(o =><br/>users.find(u => u.id === o.userId))"]
        B["items.filter(x =><br/>!removed.includes(x))"]
        C["arr.reduce((acc, x) =><br/>[...acc, x], [])"]
    end
    subgraph Linear["O(n + m) with an index"]
        A2["const byId = new Map(users.map(u => [u.id, u]))<br/>orders.map(o => byId.get(o.userId))"]
        B2["const removedSet = new Set(removed)<br/>items.filter(x => !removedSet.has(x))"]
        C2["acc.push(x); return acc"]
    end
    A --> A2
    B --> B2
    C --> C2

    classDef bad fill:#fecaca,stroke:#b91c1c,color:#000
    classDef good fill:#bbf7d0,stroke:#15803d,color:#000
    class A,B,C bad
    class A2,B2,C2 good
```

**Reading the diagram:** each red pattern performs a linear scan or copy for every element. Building an index or mutating a local accumulator turns them into linear algorithms; with 100,000 items, that is the difference between seconds and milliseconds.

### Memoization trade-offs

| Helps when | Hurts when |
|---|---|
| Pure, expensive function | Function is cheap (cache overhead dominates) |
| Same inputs repeat often (high hit rate) | Inputs are mostly unique (cache only grows) |
| Keys are cheap to compute | Keys require serializing large objects |
| Results are small | Results are large (memory pressure, GC) |
| Data rarely changes | Data changes often (stale results, invalidation bugs) |

## 4. Code Examples

### Example 1: Replacing O(n²) lookups with indexes

```javascript
const users = Array.from({ length: 20_000 }, (_, i) => ({ id: `u${i}`, name: `User ${i}` }));
const orders = Array.from({ length: 20_000 }, (_, i) => ({ id: i, userId: `u${(i * 7) % 20_000}` }));

let start = performance.now();
const slow = orders.map((order) => ({ ...order, user: users.find((u) => u.id === order.userId) }));
const slowMs = performance.now() - start;

start = performance.now();
const usersById = new Map(users.map((user) => [user.id, user]));
const fast = orders.map((order) => ({ ...order, user: usersById.get(order.userId) }));
const fastMs = performance.now() - start;

console.log(slow[123].user.name === fast[123].user.name); // true
console.log(fastMs < slowMs);                             // true (typically 100x+ faster)
```

**Explanation:** `find` scans up to 20,000 users for each of 20,000 orders (up to 400 million comparisons). The `Map` is built once in O(n) and each lookup is O(1).

### Example 2: Top-K with a min-heap instead of sorting everything

```javascript
class MinHeap {
  #items = [];
  constructor(compare = (a, b) => a - b) {
    this.compare = compare;
  }
  get size() { return this.#items.length; }
  peek() { return this.#items[0]; }
  push(value) {
    const a = this.#items;
    a.push(value);
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(a[i], a[parent]) >= 0) break;
      [a[i], a[parent]] = [a[parent], a[i]];
      i = parent;
    }
  }
  pop() {
    const a = this.#items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let smallest = i;
        if (l < a.length && this.compare(a[l], a[smallest]) < 0) smallest = l;
        if (r < a.length && this.compare(a[r], a[smallest]) < 0) smallest = r;
        if (smallest === i) break;
        [a[i], a[smallest]] = [a[smallest], a[i]];
        i = smallest;
      }
    }
    return top;
  }
}

function topK(iterable, k, score) {
  const heap = new MinHeap((a, b) => score(a) - score(b));
  for (const item of iterable) {
    if (heap.size < k) heap.push(item);
    else if (score(item) > score(heap.peek())) {
      heap.pop();
      heap.push(item);
    }
  }
  const result = [];
  while (heap.size) result.push(heap.pop());
  return result.reverse();
}

function* scores(n) {
  for (let i = 0; i < n; i++) yield { id: i, score: (i * 2654435761) % 1_000_003 };
}

console.log(topK(scores(1_000_000), 3, (x) => x.score).map((x) => x.score)); // [1000002, 1000001, 1000000]
```

**Explanation:** the heap keeps only K items in memory and works on a stream (the generator never materializes a million objects). Complexity is O(n log k) instead of O(n log n) for a full sort, plus O(k) memory instead of O(n).

### Example 3: Typed arrays for numeric data

```javascript
const count = 1_000_000;

const objects = Array.from({ length: count }, (_, i) => ({ x: i * 0.5, y: i * 0.25 }));
const xs = new Float64Array(count);
const ys = new Float64Array(count);
for (let i = 0; i < count; i++) {
  xs[i] = i * 0.5;
  ys[i] = i * 0.25;
}

const sumObjects = objects.reduce((sum, p) => sum + p.x * p.y, 0);
let sumTyped = 0;
for (let i = 0; i < count; i++) sumTyped += xs[i] * ys[i];

console.log(sumObjects === sumTyped);                     // true
console.log(xs.byteLength + ys.byteLength);              // 16000000 (exactly 16 MB, contiguous)
// The object version uses several times more memory (object headers, hidden classes, pointers).
```

**Explanation:** a "structure of arrays" layout with typed arrays stores raw numbers contiguously, which is cache-friendly and compact. Typed array buffers can be **transferred** to workers without copying, and are the input format for WebGL/WebGPU and WebAssembly.

### Example 4: Streaming large files line by line

```javascript
import { createReadStream, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { tmpdir } from "node:os";
import { join } from "node:path";

const file = join(tmpdir(), "orders-demo.csv");
writeFileSync(file, "id,amount\n" + Array.from({ length: 50_000 }, (_, i) => `${i},${(i % 100) + 0.5}`).join("\n"));

async function summarize(path) {
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  let count = 0;
  let total = 0;
  let isHeader = true;
  for await (const line of lines) {
    if (isHeader) { isHeader = false; continue; }
    const [, amount] = line.split(",");
    count++;
    total += Number(amount);
  }
  return { count, total };
}

console.log(await summarize(file)); // { count: 50000, total: 2500000 }
```

**Explanation:** memory use stays roughly constant regardless of file size, because only a small buffer and the running totals are kept. The same approach works for multi-gigabyte logs that would crash with `readFileSync` + `split("\n")`.

### Example 5: Memoization done carefully: bounded LRU and WeakMap caches

```javascript
function memoizeLRU(fn, { maxSize = 100, key = (...args) => args.join("|") } = {}) {
  const cache = new Map();
  let hits = 0;
  let misses = 0;
  function memoized(...args) {
    const k = key(...args);
    if (cache.has(k)) {
      hits++;
      const value = cache.get(k);
      cache.delete(k);       // refresh recency: Map preserves insertion order
      cache.set(k, value);
      return value;
    }
    misses++;
    const value = fn(...args);
    cache.set(k, value);
    if (cache.size > maxSize) cache.delete(cache.keys().next().value); // evict least recently used
    return value;
  }
  memoized.stats = () => ({ size: cache.size, hits, misses });
  return memoized;
}

const slowSquare = (n) => n * n;
const square = memoizeLRU(slowSquare, { maxSize: 2 });
[1, 2, 1, 3, 2].forEach((n) => square(n));
console.log(square.stats()); // { size: 2, hits: 1, misses: 4 } (2 was evicted before reuse)

// Object-keyed cache that does not prevent garbage collection
const derivedCache = new WeakMap();
function getStats(dataset) {
  if (!derivedCache.has(dataset)) {
    const values = dataset.values;
    derivedCache.set(dataset, { min: Math.min(...values), max: Math.max(...values) });
  }
  return derivedCache.get(dataset);
}
const dataset = { values: [4, 8, 15, 16, 23, 42] };
console.log(getStats(dataset), getStats(dataset) === getStats(dataset)); // { min: 4, max: 42 } true
```

**Explanation:** an unbounded cache is a memory leak with a nicer name. An LRU bounds memory, and hit/miss statistics show whether memoization is worth it (here the hit rate is only 20%). `WeakMap` caches derived data per object, letting entries disappear when the object does. Note that `Math.min(...values)` can overflow the stack for very large arrays; use a loop for millions of elements.

## 5. Real-World Use Cases

- **Data grids and dashboards:** indexes for joins, virtualization for display, workers for aggregation.
- **ETL and log processing in Node.js:** streaming parsers, constant-memory aggregation.
- **Search and ranking:** heaps for top-K results, `Set`-based deduplication.
- **Graphics, audio, ML:** typed arrays and `SharedArrayBuffer` with workers.
- **Selectors and rendering:** memoized selectors (Reselect), `useMemo` for expensive derived data.

## 6. Common Interview Follow-Up Questions

**Q: When is an object better than a `Map`?**
A: For fixed, known string keys (records/structs); `Map` is better for dynamic keys, non-string keys, frequent additions/removals, and size tracking.

**Q: Why can memoization cause memory leaks?**
A: Each unique input adds an entry; without eviction, the cache grows for the lifetime of the process.

**Q: What does `useMemo` actually save?**
A: Recomputation of a value between renders when dependencies are unchanged; it adds comparison overhead and memory, so use it for expensive work or referential stability.

**Q: How do you handle a 2 GB JSON file?**
A: Stream-parse it (e.g., JSON Lines or a streaming JSON parser) instead of `JSON.parse` on the whole text.

## 7. Common Mistakes and Best Practices

- **Mistake:** `find`/`includes`/`indexOf` inside loops over large arrays.
- **Mistake:** spreading accumulators in `reduce` (`[...acc, x]`) → O(n²).
- **Mistake:** unbounded memoization caches keyed by unique inputs.
- **Mistake:** loading entire datasets into memory when streaming would work.
- **Best practice:** measure; know the complexity of your hot paths.
- **Best practice:** move aggregation to the server/database when possible.

## 8. Key Takeaways

- Algorithmic complexity dominates performance on large data.
- Index with `Map`/`Set`; use heaps for top-K and typed arrays for numbers.
- Stream data to keep memory constant.
- Memoization trades memory for CPU: bound it, measure hit rates, and plan invalidation.
- `WeakMap` caches avoid keeping objects alive.

## References

- [MDN: Map](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map)
- [MDN: Typed arrays](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Typed_arrays)
- [Node.js: Readline (line-by-line reading)](https://nodejs.org/api/readline.html#example-read-file-stream-line-by-line)
- [React: useMemo](https://react.dev/reference/react/useMemo)
- [Big-O Cheat Sheet](https://www.bigocheatsheet.com/)
