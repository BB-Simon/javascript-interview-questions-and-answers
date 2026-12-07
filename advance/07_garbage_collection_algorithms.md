# Question 07: Garbage Collection Algorithms

## 1. Interview Question

How does garbage collection work in modern JavaScript engines? Explain reachability, mark-and-sweep, generational collection, the Scavenger and Mark-Compact in V8, and techniques like incremental, concurrent, and parallel collection.

## 2. Short Interview Answer

JavaScript engines free memory automatically using **reachability**: an object is kept alive if it can be reached from **roots** (the global object, the current call stack, active closures' contexts, handles held by the runtime); everything else is garbage. The foundational algorithm is **mark-and-sweep**: starting from the roots, **mark** every reachable object, then **sweep** (free) unmarked ones; **compaction** moves surviving objects together to reduce fragmentation. Reference counting alone is not used because it cannot free **cycles**. Modern engines are **generational**, based on the observation that **most objects die young**: V8 splits the heap into a small **young generation** collected frequently by the **Scavenger** (a copying collector that moves survivors between two semi-spaces, then promotes objects that survive twice to the old generation), and a large **old generation** collected less often by **Mark-Compact**. To avoid long **stop-the-world pauses**, V8's **Orinoco** project makes GC **parallel** (multiple helper threads during a pause), **incremental** (marking in small steps interleaved with JavaScript), and **concurrent** (marking and sweeping on background threads while JavaScript runs), using **write barriers** to track pointer changes made during marking. V8 also schedules GC work during **idle time**.

## 3. Detailed Explanation

### Reachability

```mermaid
flowchart LR
    R1(["Roots:<br/>global, stack,<br/>handles"]) --> A["app state"]
    A --> B["user"]
    B --> C["user.profile"]
    R1 --> D["active closure context"]
    D --> E["cached data"]
    X["detached object"] --> Y["its child"]
    Y --> X

    classDef root fill:#e9d5ff,stroke:#7e22ce,color:#000
    classDef live fill:#bbf7d0,stroke:#15803d,color:#000
    classDef dead fill:#fecaca,stroke:#b91c1c,color:#000
    class R1 root
    class A,B,C,D,E live
    class X,Y dead
```

**Reading the diagram:** green objects are reachable from the roots and survive. The red cycle (`X ↔ Y`) references itself but is unreachable from any root, so a tracing collector frees it. A reference-counting collector would leak it, because each object in the cycle still has a count of 1.

### Generational heap in V8

```mermaid
flowchart LR
    subgraph Young["Young generation (small, e.g. 1–16 MB semi-spaces)"]
        NEW["Nursery<br/>(new allocations,<br/>bump pointer)"]
        INT["Intermediate<br/>(survived 1 scavenge)"]
    end
    subgraph Old["Old generation (large)"]
        OS["Old space<br/>(long-lived objects)"]
        LO["Large object space"]
        CODE["Code space"]
    end

    NEW -->|"survives scavenge"| INT
    INT -->|"survives again: promote"| OS
    NEW -.->|"most objects die here (cheap)"| GONE(("freed"))

    classDef young fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef old fill:#fde68a,stroke:#b45309,color:#000
    classDef freed fill:#e5e7eb,stroke:#374151,color:#000
    class NEW,INT young
    class OS,LO,CODE old
    class GONE freed
```

**Reading the diagram:** objects are allocated in the nursery very cheaply. The Scavenger copies only live objects, so the cost is proportional to survivors, not garbage. Objects that survive two scavenges are promoted to the old generation, which is collected by Mark-Compact much less often.

### Algorithms compared

| Algorithm | How it works | Pros | Cons |
|---|---|---|---|
| Reference counting | Count references; free at zero | Immediate reclamation | Cannot collect cycles; overhead on every assignment |
| Mark-sweep | Mark reachable, free the rest | Handles cycles | Fragmentation; pause proportional to heap |
| Mark-compact | Mark, then move survivors together | No fragmentation | Moving objects is expensive |
| Copying (semi-space, Scavenger) | Copy live objects to the other half | Fast when most objects die; compacts automatically | Needs 2× space; costly if many survive |
| Generational | Separate young/old with different algorithms | Optimizes for "most objects die young" | Needs write barriers/remembered sets for old→young pointers |

### Reducing pauses (Orinoco)

| Technique | Meaning |
|---|---|
| Parallel | Main thread and helper threads do GC work together during a pause |
| Incremental | Marking split into small steps between JavaScript execution |
| Concurrent | Background threads mark/sweep while JavaScript runs |
| Idle-time GC | Work scheduled when the main thread is idle (e.g. between frames) |

**Tri-color marking** (white = unvisited, gray = discovered, black = fully scanned) plus **write barriers** ensure that when JavaScript writes a pointer during concurrent marking, the collector does not miss the newly referenced object.

## 4. Code Examples

### Example 1: Reachability in practice

```javascript
let user = { name: "Ada", profile: { theme: "dark" } };
const profileRef = user.profile; // second reference to the profile object

user = null; // the user object becomes unreachable → eligible for GC
console.log(profileRef.theme); // "dark": the profile is still reachable via profileRef
```

**Explanation:** GC frees objects, not variables. The profile survives because `profileRef` keeps it reachable; the outer user object can be collected.

### Example 2: Cycles are not a problem for tracing GC

```javascript
function createCycle() {
  const parent = { name: "parent" };
  const child = { name: "child", parent };
  parent.child = child; // parent ↔ child cycle
  return "created";
}

console.log(createCycle()); // "created"
// After the call, parent and child are unreachable from roots → both collected,
// despite referencing each other.
```

**Explanation:** mark-and-sweep starts from roots and never reaches the cycle. (Old Internet Explorer versions used reference counting for DOM/COM objects, which leaked such cycles between JavaScript and DOM nodes.)

### Example 3: Observing GC with `FinalizationRegistry` (non-deterministic)

```javascript
// Run with: node --expose-gc gc-demo.mjs
const registry = new FinalizationRegistry((label) => {
  console.log(`collected: ${label}`);
});

(function allocate() {
  const big = { data: new Array(1_000_000).fill(0) };
  registry.register(big, "big object");
})(); // `big` is unreachable after this IIFE

globalThis.gc?.();                          // force a full GC (only with --expose-gc)
setTimeout(() => console.log("done"), 100); // callbacks run asynchronously, if at all
```

**Possible output**

```text
done
collected: big object
```

**Explanation:** finalization callbacks are **not guaranteed** to run, or to run at any particular time; the order relative to `done` may vary. They are for cleanup of external resources in rare cases, never for program logic. `--expose-gc` is for experiments and tests only.

### Example 4: Measuring heap usage

```javascript
import { getHeapStatistics } from "node:v8";

const before = process.memoryUsage().heapUsed;
let retained = Array.from({ length: 200_000 }, (_, i) => ({ i }));
const after = process.memoryUsage().heapUsed;

console.log("grew by MB:", ((after - before) / 1024 / 1024).toFixed(1)); // e.g. "12.3"
console.log("heap limit MB:", Math.round(getHeapStatistics().heap_size_limit / 1024 / 1024));

retained = null; // allow collection
```

**Explanation:** `process.memoryUsage()` reports heap and RSS; `v8.getHeapStatistics()` exposes the heap limit (configurable with `--max-old-space-size`). Numbers vary by machine and version.

### Example 5: Allocation pressure in hot paths

```javascript
// ❌ Allocates a new object per iteration (young-generation churn)
function sumDistancesAllocating(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const delta = { x: points[i].x - points[i - 1].x, y: points[i].y - points[i - 1].y };
    total += Math.hypot(delta.x, delta.y);
  }
  return total;
}

// ✅ No temporary objects
function sumDistances(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

const pts = Array.from({ length: 1000 }, (_, i) => ({ x: i, y: 0 }));
console.log(sumDistancesAllocating(pts), sumDistances(pts)); // 999 999
```

**Explanation:** short-lived allocations are cheap thanks to the Scavenger, and the optimizer's escape analysis may remove them entirely. But in very hot code (games, real-time audio), reducing allocations reduces GC frequency and frame jank. Measure before optimizing.

## 5. Real-World Use Cases

- **Diagnosing jank:** long GC pauses show up in the DevTools Performance panel as "Major GC"/"Minor GC".
- **Node.js tuning:** setting `--max-old-space-size` for memory-heavy services; monitoring heap growth.
- **Game loops:** object pools and preallocated typed arrays to reduce GC pressure.
- **Memory leak investigations:** understanding that leaks are simply objects that remain reachable.

## 6. Common Interview Follow-Up Questions

**Q: Why is reference counting not used by JavaScript engines?**
A: It cannot collect cycles and adds overhead to every reference change.

**Q: What is the generational hypothesis?**
A: Most objects die young, so collecting the young generation frequently and cheaply is efficient.

**Q: What is a write barrier?**
A: Code executed on pointer writes that informs the GC about new references (old→young pointers, or changes during concurrent marking).

**Q: Can you force garbage collection in JavaScript?**
A: Not in standard JavaScript. Node.js and Chrome can expose `gc()` with flags for testing only.

## 7. Common Mistakes and Best Practices

- **Mistake:** setting variables to `null` everywhere "to help GC" (only needed for long-lived references).
- **Mistake:** relying on `FinalizationRegistry` or `WeakRef` timing for program logic.
- **Mistake:** creating huge numbers of temporary objects in per-frame code.
- **Best practice:** release long-lived references (caches, listeners, timers) when done.
- **Best practice:** profile GC with DevTools and `--trace-gc` before optimizing.

## 8. Key Takeaways

- Objects are collected when they become unreachable from roots.
- Tracing (mark-and-sweep/compact) handles cycles; reference counting does not.
- V8 is generational: Scavenger for young objects, Mark-Compact for old ones.
- Parallel, incremental, concurrent, and idle-time GC minimize pauses.
- Memory leaks are unintended reachability, not GC failures.

## References

- [V8 blog: Trash talk: the Orinoco garbage collector](https://v8.dev/blog/trash-talk)
- [V8 blog: Concurrent marking in V8](https://v8.dev/blog/concurrent-marking)
- [MDN: Memory management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management)
- [MDN: FinalizationRegistry](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/FinalizationRegistry)
- [Node.js: Understanding and tuning memory](https://nodejs.org/en/learn/diagnostics/memory/understanding-and-tuning-memory)
