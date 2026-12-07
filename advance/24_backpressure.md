# Question 24: Backpressure

## 1. Interview Question

What is backpressure? How do Node.js streams and WHATWG streams implement it, what goes wrong when you ignore it, and how do you apply backpressure in your own producer/consumer code?

## 2. Short Interview Answer

**Backpressure** is the mechanism by which a **slow consumer signals a fast producer to slow down**, so data does not accumulate without bound in memory. Without it, a producer that reads a file at 500 MB/s and a consumer that uploads at 10 MB/s would buffer gigabytes in RAM and eventually crash. In **Node.js streams**, every stream has an internal buffer limited by **`highWaterMark`**; `writable.write(chunk)` returns **`false`** when the buffer is full, and the producer must **pause until the `'drain'` event**. **`pipe()`** and especially **`stream.pipeline()`** (or `stream/promises` `pipeline`) handle this automatically, plus error propagation and cleanup. **WHATWG Streams** (`ReadableStream`, `WritableStream`, `TransformStream`) use a **pull-based** model: the underlying source's `pull()` is called only when the internal queue has room (`desiredSize > 0`), and `writer.ready` resolves when the writer can accept more. Async iterators (`for await...of`) provide backpressure naturally because they request the next item only after processing the previous one. Common mistakes: ignoring `write()`'s return value, buffering entire files with `readFile` for large data, unbounded in-memory queues, and `Promise.all` over unbounded streams of work.

## 3. Detailed Explanation

### Backpressure in a pipeline

```mermaid
flowchart LR
    SRC["Readable<br/>(file: fast)"] -->|"chunks"| TR["Transform<br/>(gzip)"]
    TR -->|"chunks"| DST["Writable<br/>(network upload: slow)"]
    DST -.->|"buffer ≥ highWaterMark:<br/>write() returns false"| TR
    TR -.->|"stops reading,<br/>its buffer fills"| SRC
    SRC -.->|"pauses reading from disk"| DISK[("Disk")]
    DST -.->|"'drain' → resume"| TR

    classDef fast fill:#bbf7d0,stroke:#15803d,color:#000
    classDef mid fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef slow fill:#fecaca,stroke:#b91c1c,color:#000
    classDef disk fill:#e5e7eb,stroke:#374151,color:#000
    class SRC fast
    class TR mid
    class DST slow
    class DISK disk
```

**Reading the diagram:** data flows left to right; pressure signals flow right to left (dashed). When the slowest stage fills its buffer, each upstream stage stops in turn, so the whole pipeline runs at the speed of the slowest stage with bounded memory.

### Node.js stream signals

| Side | Signal | Meaning |
|---|---|---|
| Writable | `write()` returns `false` | Buffer is at or above `highWaterMark`; stop writing |
| Writable | `'drain'` event | Buffer emptied; resume writing |
| Readable | `push()` returns `false` | Stop producing until `_read()` is called again |
| Readable | `pause()` / `resume()` | Manual flow control in flowing mode |

Defaults: `highWaterMark` is 64 KiB for byte streams in recent Node.js versions (16 KiB in older ones) and 16 objects in object mode.

### WHATWG streams signals

| Concept | Meaning |
|---|---|
| `pull(controller)` | Called when the stream wants more data |
| `controller.desiredSize` | Space left in the queue (≤ 0 means "stop") |
| `writer.ready` | Promise that resolves when the writer can accept more |
| `highWaterMark` + `size()` in the queuing strategy | Defines how full is "full" |

## 4. Code Examples

### Example 1: Ignoring backpressure

```javascript
import { Writable } from "node:stream";

// A slow consumer: processes one chunk every 5ms
const slowSink = new Writable({
  highWaterMark: 1024,
  write(chunk, encoding, callback) {
    setTimeout(callback, 5);
  },
});

let refused = 0;
for (let i = 0; i < 1000; i++) {
  const ok = slowSink.write(Buffer.alloc(512)); // ❌ ignoring the return value
  if (!ok) refused++;
}
console.log(`write() asked us to stop ${refused} times; buffered: ${slowSink.writableLength} bytes`);
// write() asked us to stop 999 times; buffered: 512000 bytes (values vary slightly)
slowSink.destroy();
```

**Explanation:** the stream still accepts the data, but it buffers it in memory. With real data sizes (gigabytes), this leads to out-of-memory crashes.

### Example 2: Respecting `write()` and `'drain'`

```javascript
import { Writable } from "node:stream";
import { once } from "node:events";

const sink = new Writable({
  highWaterMark: 1024,
  write(chunk, encoding, callback) {
    setTimeout(callback, 1);
  },
});

let maxBuffered = 0;
for (let i = 0; i < 200; i++) {
  if (!sink.write(Buffer.alloc(512))) {
    await once(sink, "drain"); // ✅ wait until the consumer catches up
  }
  maxBuffered = Math.max(maxBuffered, sink.writableLength);
}
sink.end();
await once(sink, "finish");
console.log(`max buffered: ${maxBuffered} bytes`); // ≤ 1024 (bounded)
```

**Explanation:** memory stays bounded by `highWaterMark` because the producer waits for `'drain'`. This is the manual version of what `pipeline` does internally.

### Example 3: `pipeline` handles backpressure, errors, and cleanup

```javascript
import { pipeline } from "node:stream/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { writeFile, stat, rm } from "node:fs/promises";
import { createGzip } from "node:zlib";

await writeFile("./big.txt", "log line\n".repeat(100_000));

await pipeline(
  createReadStream("./big.txt"),
  createGzip(),
  createWriteStream("./big.txt.gz")
);

const { size } = await stat("./big.txt.gz");
console.log("compressed bytes:", size < 900_000); // true
await rm("./big.txt");
await rm("./big.txt.gz");
```

**Explanation:** `pipeline` connects streams with backpressure and, unlike `.pipe()`, destroys all streams and rejects if any stage fails (preventing leaked file descriptors and half-written files).

### Example 4: Async generators in a pipeline

```javascript
import { pipeline } from "node:stream/promises";
import { Readable, Writable } from "node:stream";

async function* produceRecords() {
  for (let i = 1; i <= 5; i++) yield { id: i };
}

async function* enrich(source) {
  for await (const record of source) {
    await new Promise((r) => setTimeout(r, 2)); // simulated lookup
    yield { ...record, enriched: true };
  }
}

const received = [];
await pipeline(
  Readable.from(produceRecords()),
  enrich,
  new Writable({
    objectMode: true,
    write(record, _encoding, callback) {
      received.push(record.id);
      callback();
    },
  })
);
console.log(received); // [1, 2, 3, 4, 5]
```

**Explanation:** `pipeline` accepts async generator functions as transform stages. Each stage pulls the next item only when ready, so backpressure flows through the generator chain automatically.

### Example 5: A pull-based WHATWG `ReadableStream`

```javascript
let pulls = 0;

const numbers = new ReadableStream(
  {
    pull(controller) {
      pulls++;
      controller.enqueue(pulls);              // produce only when asked
      if (pulls === 10) controller.close();
    },
  },
  new CountQueuingStrategy({ highWaterMark: 2 })
);

const reader = numbers.getReader();
const first = await reader.read();
console.log(first.value, pulls <= 3); // 1 true (only a few values are produced ahead of demand)
reader.releaseLock();

let total = 0;
for await (const n of numbers) total += n;      // ReadableStream is async iterable
console.log(total, pulls);                       // 54 10
```

**Explanation:** the source produces only enough to keep the queue at its high-water mark. The browser's `fetch` response body and Node.js's web streams use the same model; `TransformStream` and `pipeTo`/`pipeThrough` propagate backpressure across stages.

### Example 6: Bounded in-memory queue for producers and consumers

```javascript
class BoundedQueue {
  #items = [];
  #capacity;
  #waitingProducers = [];
  #waitingConsumers = [];

  constructor(capacity) {
    this.#capacity = capacity;
  }

  async put(item) {
    while (this.#items.length >= this.#capacity) {
      await new Promise((resolve) => this.#waitingProducers.push(resolve)); // backpressure
    }
    this.#items.push(item);
    this.#waitingConsumers.shift()?.();
  }

  async take() {
    while (this.#items.length === 0) {
      await new Promise((resolve) => this.#waitingConsumers.push(resolve));
    }
    const item = this.#items.shift();
    this.#waitingProducers.shift()?.();
    return item;
  }

  get size() {
    return this.#items.length;
  }
}

const queue = new BoundedQueue(3);
let maxSize = 0;
const producer = (async () => {
  for (let i = 0; i < 20; i++) {
    await queue.put(i);
    maxSize = Math.max(maxSize, queue.size);
  }
})();
const consumer = (async () => {
  let sum = 0;
  for (let i = 0; i < 20; i++) {
    sum += await queue.take();
    await new Promise((r) => setTimeout(r, 1)); // slow consumer
  }
  return sum;
})();

const [, sum] = await Promise.all([producer, consumer]);
console.log(sum, maxSize); // 190 3
```

**Explanation:** the producer awaits when the queue is full, so the queue never grows beyond its capacity. Job queues (BullMQ, SQS consumers) apply the same idea with prefetch limits.

## 5. Real-World Use Cases

- **File processing:** compressing, encrypting, or uploading large files with constant memory.
- **HTTP proxies:** streaming upstream responses to slow clients.
- **ETL and log shipping:** reading from databases/queues and writing to slower sinks.
- **Browsers:** streaming downloads and uploads, processing `fetch` bodies incrementally.
- **Message queues:** consumer prefetch limits to avoid overwhelming workers.

## 6. Common Interview Follow-Up Questions

**Q: What does `write()` returning `false` mean?**
A: The internal buffer has reached `highWaterMark`; stop writing until `'drain'`.

**Q: Why prefer `pipeline` over `pipe`?**
A: `pipeline` propagates errors and destroys all streams on failure; `pipe` does not, which can leak resources.

**Q: How do async iterators provide backpressure?**
A: The consumer requests the next item only when ready; lazy producers do nothing until asked.

**Q: Is buffering ever acceptable?**
A: Small, bounded buffers smooth out bursts; unbounded buffers are the problem.

## 7. Common Mistakes and Best Practices

- **Mistake:** ignoring `write()`'s return value.
- **Mistake:** `readFile`/`response.text()` for very large payloads.
- **Mistake:** unbounded arrays as queues between fast producers and slow consumers.
- **Best practice:** use `stream/promises` `pipeline` and async generators.
- **Best practice:** tune `highWaterMark` for the workload and keep queues bounded.

## 8. Key Takeaways

- Backpressure lets slow consumers slow down fast producers.
- Node.js: `write()` → `false`, wait for `'drain'`; `pipeline` automates it.
- WHATWG streams are pull-based with `desiredSize` and `writer.ready`.
- Async iterators give natural backpressure.
- Ignoring backpressure causes unbounded memory growth and crashes.

## References

- [Node.js: Backpressuring in Streams](https://nodejs.org/en/learn/modules/backpressuring-in-streams)
- [Node.js: stream.pipeline()](https://nodejs.org/api/stream.html#streampipelinesource-transforms-destination-options)
- [MDN: Streams API concepts (backpressure)](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Concepts)
- [WHATWG Streams Standard](https://streams.spec.whatwg.org/)
- [web.dev: Streams—The definitive guide](https://web.dev/articles/streams)
