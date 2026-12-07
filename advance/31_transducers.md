# Question 31: Transducers

## 1. Interview Question

What are transducers? Explain how they compose transformations independently of the data source, how they avoid intermediate collections, how early termination works, and when they are worth using compared with chained array methods or lazy iterators.

## 2. Short Interview Answer

A **reducer** has the shape `(accumulator, input) => accumulator`. A **transducer** is a function that **takes a reducer and returns a new reducer** (`reducer => reducer`), adding a transformation step such as mapping or filtering. Because transducers transform **reducers** rather than collections, they are **independent of the data source and the output**: the same transducer can process arrays, iterators, streams, or observables, and build arrays, sums, `Map`s, or strings. Composing transducers with ordinary function composition creates a **single-pass pipeline** with **no intermediate arrays**: `items.filter(f).map(g).slice(0, 10)` creates two intermediate arrays and processes every element, whereas the equivalent transducer pipeline processes each element through all steps at once and can **stop early** (via a "reduced" sentinel) for operations like `take`. A surprising detail: `compose(map(f), filter(p))` applies `map` **first** even though composition is right-to-left, because each transducer wraps the next reducer. Transducers are worth it for **large data, streaming sources, reusable transformation logic across different sources**, or performance-critical pipelines; for small arrays, chained array methods are clearer. Lazy iterator helpers (ES2025 `Iterator.prototype.map/filter/take`) provide many of the same benefits for iterables.

## 3. Detailed Explanation

### From array chains to a single pass

```mermaid
flowchart LR
    subgraph Chained["Chained array methods"]
        S1["source (1M items)"] --> F1["filter → new array"]
        F1 --> M1["map → new array"]
        M1 --> T1["slice(0, 10)"]
    end
    subgraph Transduced["Transducer pipeline"]
        S2["source"] --> X["for each item:<br/>filter → map → take → step(acc)"]
        X --> OUT["result (stops after 10)"]
    end

    classDef slow fill:#fecaca,stroke:#b91c1c,color:#000
    classDef fast fill:#bbf7d0,stroke:#15803d,color:#000
    class S1,F1,M1,T1 slow
    class S2,X,OUT fast
```

**Reading the diagram:** chained methods run each step over the whole collection, allocating intermediate arrays. A transducer pipeline pushes each item through all steps before moving on, allocating nothing in between and stopping as soon as enough results are produced.

### Anatomy

```javascript
// reducer:     (acc, x) => acc
// transducer:  (reducer) => (acc, x) => acc
const map = (fn) => (next) => (acc, x) => next(acc, fn(x));
const filter = (pred) => (next) => (acc, x) => (pred(x) ? next(acc, x) : acc);
```

### Order of application

`compose(map(f), filter(p))(reducer)` = `map(f)(filter(p)(reducer))`. The outer reducer is from `map`, so each input is mapped first, then passed to the filter's reducer. So transducers **read left to right** in `compose`, the opposite of normal function composition.

### Comparison

| Approach | Intermediate collections | Early termination | Source-agnostic | Readability |
|---|---|---|---|---|
| Array method chain | Yes | No (except `find`, `some`) | Arrays only | Best |
| Generators / iterator helpers | No | Yes | Iterables | Good |
| Transducers | No | Yes (reduced sentinel) | Any reducible source | Requires familiarity |

## 4. Code Examples

### Example 1: Building transducers from scratch

```javascript
const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);

const map = (fn) => (next) => (acc, x) => next(acc, fn(x));
const filter = (predicate) => (next) => (acc, x) => (predicate(x) ? next(acc, x) : acc);

const transduce = (xform, reducer, initial, source) => {
  const step = xform(reducer);
  let acc = initial;
  for (const item of source) acc = step(acc, item);
  return acc;
};

const pushReducer = (acc, x) => {
  acc.push(x);
  return acc;
};
const sumReducer = (acc, x) => acc + x;

const evensSquared = compose(
  filter((n) => n % 2 === 0),
  map((n) => n * n)
);

const numbers = [1, 2, 3, 4, 5, 6];
console.log(transduce(evensSquared, pushReducer, [], numbers)); // [4, 16, 36]
console.log(transduce(evensSquared, sumReducer, 0, numbers));   // 56
```

**Explanation:** the same `evensSquared` transformation produces an array or a sum, depending only on the reducer. No intermediate arrays are created.

### Example 2: Early termination with `take`

```javascript
const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);
const map = (fn) => (next) => (acc, x) => next(acc, fn(x));
const filter = (p) => (next) => (acc, x) => (p(x) ? next(acc, x) : acc);

const REDUCED = Symbol("reduced");
const reduced = (value) => ({ [REDUCED]: true, value });
const isReduced = (x) => x !== null && typeof x === "object" && x[REDUCED] === true;

const take = (n) => (next) => {
  let taken = 0; // stateful transducer: create a fresh pipeline per use
  return (acc, x) => {
    taken++;
    const result = taken <= n ? next(acc, x) : acc;
    return taken >= n ? reduced(result) : result;
  };
};

function transduce(xform, reducer, initial, source) {
  const step = xform(reducer);
  let acc = initial;
  for (const item of source) {
    acc = step(acc, item);
    if (isReduced(acc)) return acc.value; // stop pulling from the source
  }
  return acc;
}

function* naturals() {
  let n = 1;
  while (true) yield n++; // infinite source
}

let inspected = 0;
const xform = compose(
  map((n) => { inspected++; return n; }),
  filter((n) => n % 7 === 0),
  take(3)
);

console.log(transduce(xform, (acc, x) => [...acc, x], [], naturals())); // [7, 14, 21]
console.log(inspected); // 21 (stopped right after the third match)
```

**Explanation:** `take` wraps its result in a "reduced" marker, and `transduce` stops iterating. This makes transducers work with infinite sources. Note that `take` holds state, so each `transduce` call should build a fresh transducer chain (production libraries handle this).

### Example 3: Same transformation, different sources and sinks

```javascript
const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);
const map = (fn) => (next) => (acc, x) => next(acc, fn(x));
const filter = (p) => (next) => (acc, x) => (p(x) ? next(acc, x) : acc);

const activeUserEntries = compose(
  filter((user) => user.active),
  map((user) => [user.id, user.name])
);

const users = [
  { id: 1, name: "Ada", active: true },
  { id: 2, name: "Bob", active: false },
  { id: 3, name: "Cy", active: true },
];

// Sink 1: a Map
const toMap = activeUserEntries((map, [key, value]) => map.set(key, value));
console.log(users.reduce(toMap, new Map())); // Map(2) { 1 => 'Ada', 3 => 'Cy' }

// Sink 2: a string
const toCsv = activeUserEntries((csv, [id, name]) => `${csv}${id},${name}\n`);
console.log(users.reduce(toCsv, "id,name\n")); // "id,name\n1,Ada\n3,Cy\n"

// Source: a Set via its iterator, using the same transducer
const fromSet = [...new Set(users)].reduce(toMap, new Map());
console.log(fromSet.size); // 2
```

**Explanation:** because a transducer only produces a reducer, it plugs into any `reduce`-like loop: `Array.prototype.reduce`, custom stream consumers, or RxJS `scan`. The transformation logic is written once.

### Example 4: Performance comparison

```javascript
const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);
const map = (fn) => (next) => (acc, x) => next(acc, fn(x));
const filter = (p) => (next) => (acc, x) => (p(x) ? next(acc, x) : acc);

const data = Array.from({ length: 1_000_000 }, (_, i) => i);

let start = performance.now();
const chained = data.filter((n) => n % 3 === 0).map((n) => n * 2).filter((n) => n % 4 === 0);
const chainedMs = performance.now() - start;

start = performance.now();
const xform = compose(filter((n) => n % 3 === 0), map((n) => n * 2), filter((n) => n % 4 === 0));
const step = xform((acc, x) => { acc.push(x); return acc; });
const transduced = data.reduce(step, []);
const transducedMs = performance.now() - start;

console.log(chained.length === transduced.length); // true
console.log({ chainedMs: Math.round(chainedMs), transducedMs: Math.round(transducedMs) });
// Typical: transducers allocate less; actual speedup depends on the engine and data size
```

**Explanation:** chained methods allocate two intermediate arrays of hundreds of thousands of elements. Transducers avoid that, but the function-call overhead per element can offset gains for small inputs. Measure in your environment; a plain `for` loop is often fastest of all.

### Example 5: The modern alternative: iterator helpers

```javascript
// ES2025 Iterator helpers (Node.js 22+, modern browsers)
function* naturals() {
  let n = 1;
  while (true) yield n++;
}

if (typeof Iterator !== "undefined" && "take" in Iterator.prototype) {
  const result = naturals()
    .filter((n) => n % 7 === 0)
    .map((n) => n * 2)
    .take(3)
    .toArray();
  console.log(result); // [14, 28, 42]
} else {
  console.log("Iterator helpers not available in this runtime");
}
```

**Explanation:** iterator helpers are lazy and single-pass like transducers, with familiar method-chain syntax. They are tied to iterables (pull-based), while transducers can also be applied to push-based sources like event streams.

## 5. Real-World Use Cases

- **Large data processing** in Node.js without intermediate arrays.
- **Streams/observables:** reusing the same transformations for arrays and event streams.
- **Clojure/ClojureScript ecosystem**, where transducers originated; JavaScript libraries `transducers-js` and Ramda's `R.transduce`.
- **Analytics pipelines** that output to different sinks (counts, maps, CSV).

## 6. Common Interview Follow-Up Questions

**Q: What is the type of a transducer?**
A: `(reducer) => reducer`, where a reducer is `(acc, input) => acc`.

**Q: Why does `compose(map, filter)` apply `map` first?**
A: Composition builds the reducer chain from right to left, so the outermost wrapper (`map`) processes input first.

**Q: How do transducers stop early?**
A: A step returns a "reduced" wrapper; the driving loop checks it and stops iterating.

**Q: When are chained array methods better?**
A: For small to medium arrays, where clarity matters more than allocation.

## 7. Common Mistakes and Best Practices

- **Mistake:** reusing stateful transducers (`take`) across multiple runs.
- **Mistake:** introducing transducers for tiny arrays (complexity without benefit).
- **Mistake:** forgetting that `compose` order reads left to right for transducers.
- **Best practice:** measure before optimizing; consider iterator helpers or plain loops.
- **Best practice:** use well-tested libraries for production transducers.

## 8. Key Takeaways

- Transducers transform reducers, not collections.
- They compose into single-pass pipelines without intermediate arrays.
- They are independent of input source and output type.
- Early termination uses a "reduced" sentinel.
- Use them for large or streaming data; prefer simpler tools otherwise.

## References

- [Clojure: Transducers](https://clojure.org/reference/transducers)
- [transducers-js (Cognitect, GitHub)](https://github.com/cognitect-labs/transducers-js)
- [Ramda: transduce](https://ramdajs.com/docs/#transduce)
- [MDN: Iterator.prototype.take()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator/take)
- [TC39: Iterator Helpers proposal](https://github.com/tc39/proposal-iterator-helpers)
