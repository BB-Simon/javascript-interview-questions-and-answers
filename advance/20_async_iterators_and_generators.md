# Question 20: Async Iterators and Async Generators

## 1. Interview Question

What are async iterators and async generators? How does `for await...of` work, how do you use them for paginated APIs and streams, and how do they handle backpressure, cancellation, and cleanup?

## 2. Short Interview Answer

An **async iterator** is an object whose `next()` returns a **promise** of `{ value, done }`; an **async iterable** has a **`[Symbol.asyncIterator]()`** method returning one. **`for await...of`** consumes them, awaiting each `next()` before running the loop body, so items are processed **one at a time, in order**. **Async generators** (`async function*`) are the easiest way to create them: they can both `await` (to fetch data) and `yield` (to produce values). They are **pull-based**: the producer does no work until the consumer asks for the next value, which provides **natural backpressure**. Typical uses are **paginated APIs** (fetch the next page only when needed), **streaming** (Node.js readable streams and WHATWG `ReadableStream` are async iterable), reading files line by line, and **event streams**. When a consumer exits early (`break`, `return`, or an exception), the loop calls the iterator's **`return()`**, which runs the generator's `finally` blocks, allowing cleanup such as closing connections or aborting requests. Cancellation is usually combined with **`AbortSignal`**.

## 3. Detailed Explanation

### Pull-based flow

```mermaid
sequenceDiagram
    autonumber
    participant C as for await...of (consumer)
    participant G as async function* pages()
    participant API as HTTP API

    C->>G: next()
    G->>API: fetch page 1
    API-->>G: items 1–100
    G-->>C: { value: page1, done: false }
    C->>C: process page 1 (slow)
    Note over G: generator is paused: no extra fetching
    C->>G: next()
    G->>API: fetch page 2
    API-->>G: items 101–150, no next cursor
    G-->>C: { value: page2, done: false }
    C->>G: next()
    G-->>C: { value: undefined, done: true }
```

**Reading the diagram:** the generator fetches the next page only when the consumer asks for it. A slow consumer automatically slows the producer: that is backpressure without extra code.

### Sync vs async iteration

| | Iterator | Async iterator |
|---|---|---|
| Protocol method | `[Symbol.iterator]` | `[Symbol.asyncIterator]` |
| `next()` returns | `{ value, done }` | `Promise<{ value, done }>` |
| Loop | `for...of` | `for await...of` |
| Generator | `function*` | `async function*` |
| Early exit hook | `return()` | `return()` (returns a promise) |

`for await...of` also accepts **sync iterables of promises** (it awaits each value), but that is different from true async iteration: all promises already exist and run concurrently.

### Built-in async iterables

- Node.js `Readable` streams, `readline.Interface`, `fs.promises.opendir`, `events.on(emitter, name)`, `setInterval` from `timers/promises`.
- WHATWG `ReadableStream` (Node 18+, Chrome 124+, Firefox), e.g. `response.body`.
- `Array.fromAsync(asyncIterable)` (ES2024) collects into an array.

## 4. Code Examples

### Example 1: Paginated API with an async generator

```javascript
// Simulated paginated API
const allItems = Array.from({ length: 7 }, (_, i) => ({ id: i + 1 }));
async function fetchPage(cursor = 0, pageSize = 3) {
  await new Promise((r) => setTimeout(r, 5));
  const items = allItems.slice(cursor, cursor + pageSize);
  const next = cursor + pageSize < allItems.length ? cursor + pageSize : null;
  return { items, next };
}

async function* paginate() {
  let cursor = 0;
  do {
    const { items, next } = await fetchPage(cursor);
    yield* items;          // yield each item individually
    cursor = next;
  } while (cursor !== null);
}

const ids = [];
for await (const item of paginate()) {
  ids.push(item.id);
  if (ids.length === 5) break; // stops early: page 3 is never requested
}
console.log(ids); // [1, 2, 3, 4, 5]
```

**Explanation:** callers iterate items without knowing about pages. Because the generator is lazy, breaking after five items means only two pages are fetched.

### Example 2: Cleanup with `finally` and early exit

```javascript
async function* readRecords(log) {
  log.push("open connection");
  try {
    for (let i = 1; i <= 100; i++) {
      await null;
      yield i;
    }
  } finally {
    log.push("close connection"); // runs on completion, break, or error
  }
}

const log = [];
for await (const record of readRecords(log)) {
  if (record === 3) break;
}
console.log(log); // ['open connection', 'close connection']

try {
  for await (const record of readRecords(log)) {
    if (record === 2) throw new Error("bad record");
  }
} catch (error) {
  console.log(error.message, log.at(-1)); // "bad record" "close connection"
}
```

**Explanation:** `break` and thrown errors call the iterator's `return()`, which resumes the generator in "return mode", executing `finally`. This guarantees resources are released.

### Example 3: Processing a stream line by line (Node.js)

```javascript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { writeFile } from "node:fs/promises";

await writeFile("./sample.log", "INFO start\nERROR disk full\nINFO done\nERROR timeout\n");

async function countErrors(path) {
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  let errors = 0;
  for await (const line of lines) {
    if (line.startsWith("ERROR")) errors++;
  }
  return errors;
}

console.log(await countErrors("./sample.log")); // 2
```

**Explanation:** the file is read in chunks and split into lines lazily, so memory stays constant even for multi-gigabyte logs. Streams pause reading while the loop body is busy.

### Example 4: Composing async iterables

```javascript
async function* map(source, fn) {
  for await (const item of source) yield await fn(item);
}

async function* filter(source, predicate) {
  for await (const item of source) if (await predicate(item)) yield item;
}

async function* take(source, count) {
  if (count <= 0) return;
  for await (const item of source) {
    yield item;
    if (--count === 0) return;
  }
}

async function* numbers() {
  for (let i = 1; ; i++) {
    await new Promise((r) => setTimeout(r, 1));
    yield i;
  }
}

const pipeline = take(map(filter(numbers(), (n) => n % 3 === 0), async (n) => n * 10), 4);
console.log(await Array.fromAsync(pipeline)); // [30, 60, 90, 120]
```

**Explanation:** each stage pulls from the previous one on demand, forming a lazy, backpressured pipeline over an infinite source. When `take` finishes, `return()` propagates upstream and stops the source. (`Array.fromAsync` requires Node.js 22+; in older versions collect with a `for await` loop.)

### Example 5: Cancellation with `AbortSignal`

```javascript
async function* poll(fetchStatus, { interval = 10, signal } = {}) {
  while (!signal?.aborted) {
    yield await fetchStatus();
    await new Promise((resolve) => {
      const id = setTimeout(resolve, interval);
      signal?.addEventListener("abort", () => { clearTimeout(id); resolve(); }, { once: true });
    });
  }
}

const controller = new AbortController();
let calls = 0;
const statuses = [];
setTimeout(() => controller.abort(), 35);

for await (const status of poll(async () => `status #${++calls}`, { signal: controller.signal })) {
  statuses.push(status);
}
console.log(statuses.length > 0, statuses[0]); // true "status #1" (a few polls before the abort)
```

**Explanation:** the signal stops the loop between iterations and also interrupts the waiting delay. For in-flight requests, pass the same signal to `fetch`.

### Example 6: Common mistake: `for await` over an array of promises

```javascript
const delay = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));

const promises = [delay(30, "slow"), delay(10, "fast")]; // both already running
for await (const value of promises) {
  console.log(value); // "slow", then "fast" (input order, but both ran concurrently)
}
// If "slow" rejects while "fast" is pending, fine; but if "fast" rejects first,
// its rejection may be reported as unhandled before the loop reaches it.
```

**Explanation:** this is not lazy: all promises were created up front. It is equivalent to awaiting each in turn. Prefer `Promise.all`/`allSettled` for arrays of promises; use async generators when you want lazy, on-demand work.

## 5. Real-World Use Cases

- **APIs:** iterating GitHub, Stripe, or AWS SDK paginated results (many SDKs expose async iterators).
- **Streams:** reading files, HTTP response bodies (`for await (const chunk of response.body)`), database cursors.
- **Events:** `for await (const [event] of on(emitter, "message"))` in Node.js.
- **ETL pipelines:** lazily transforming large datasets with constant memory.
- **LLM/streaming APIs:** consuming server-sent token streams.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between an async iterator and an array of promises?**
A: An async iterator produces values lazily on demand; an array of promises means all work has already started.

**Q: How does `for await...of` provide backpressure?**
A: It requests the next value only after the loop body finishes, so producers that generate on demand are naturally throttled.

**Q: What happens when you `break` out of `for await...of`?**
A: The iterator's `return()` is called, running `finally` blocks in async generators.

**Q: Can async generators run iterations in parallel?**
A: Not by themselves; they are sequential. Add a concurrency-limited stage if parallel processing is needed.

## 7. Common Mistakes and Best Practices

- **Mistake:** using `for await` over arrays of eagerly created promises and expecting laziness.
- **Mistake:** forgetting `try...finally` cleanup in generators holding resources.
- **Mistake:** collecting entire streams into arrays, losing constant-memory benefits.
- **Best practice:** expose paginated and streaming data as async iterables.
- **Best practice:** support `AbortSignal` for cancellation.

## 8. Key Takeaways

- Async iterators return promises of `{ value, done }`; consume them with `for await...of`.
- Async generators combine `await` and `yield` for lazy async sequences.
- Pull-based consumption provides natural backpressure.
- Early exit calls `return()`, running `finally` cleanup.
- Ideal for pagination, streams, and event sequences.

## References

- [MDN: for await...of](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for-await...of)
- [MDN: async function*](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function*)
- [JavaScript.info: Async iteration and generators](https://javascript.info/async-iterators-generators)
- [Node.js: Readable streams as async iterators](https://nodejs.org/api/stream.html#readablesymbolasynciterator)
- [MDN: Array.fromAsync()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/fromAsync)
