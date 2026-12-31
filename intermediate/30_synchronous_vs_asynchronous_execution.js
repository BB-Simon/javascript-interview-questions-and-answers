// 4. When should you use each approach?
// As a full-stack developer, I'd remember these practical distinctions:
// Situation	Recommended approach
// Browser UI freezes during large loops	Chunking / yielding
// Node.js CPU-heavy calculations	Worker Threads
// Browser CPU-heavy calculations	Web Workers
// Waiting for database queries	Async I/O
// Multiple independent API requests	Promise.all()
// Large background jobs	Queue + workers (e.g. BullMQ)
// One particularly important Node.js distinction:

// If you're processing 5 million records with genuinely CPU-intensive calculations, yielding helps responsiveness, but it doesn't make the computation faster. Worker Threads are usually a better solution when you need actual CPU parallelism.

// Remember this mental model:
// - Yielding: Let someone else use the thread temporarily.
// - Worker Threads: Let someone else use another thread.
// - Async I/O: Let the operating system handle waiting while JavaScript does other work.
// These three concepts are fundamental to understanding JavaScript concurrency.

async function processInChunks(items, processItem, chunkSize = 1000) {
  for (let i = 0; i < items.length; i += chunkSize) {
    items.slice(i, i + chunkSize).forEach(processItem);
    // Yield to the event loop so rendering and input can happen
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
const results = [];
processInChunks(
  Array.from({ length: 5000 }, (_, i) => i),
  (n) => results.push(n * 2),
).then(() => console.log("processed", results.length)); // "processed 5000"
