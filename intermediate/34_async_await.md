# Question 34: `async` / `await`

## 1. Interview Question

How do `async` functions and the `await` keyword work? What does an `async` function return, what happens at an `await`, and what are the common pitfalls?

## 2. Short Interview Answer

An **`async` function always returns a promise**: a returned value becomes the fulfillment value, and a thrown error becomes the rejection reason. Inside it, **`await expression`** pauses **only that function** until the awaited promise settles, then resumes with the fulfilled value or **throws** the rejection reason (so `try...catch` works). While the function is paused, the call stack is free and other code keeps running; the rest of the function resumes later as a **microtask**. `async`/`await` is syntax over promises, so it mixes freely with `.then` and `Promise.all`. Common pitfalls: running independent operations **sequentially** by awaiting them one after another (use `Promise.all`), using `await` inside `forEach` (which does not wait), forgetting `await` (getting a promise instead of a value, and losing error handling), and assuming `await` blocks the whole program.

## 3. Detailed Explanation

### Rules

| Rule | Detail |
|---|---|
| Return value | Always a promise (`async () => 1` returns `Promise<1>`) |
| `throw` inside | Rejects the returned promise |
| `await` operand | Any value; non-promises are wrapped with `Promise.resolve` |
| `await` on rejection | Throws the reason at that line |
| Where `await` is allowed | Inside `async` functions, and at the top level of ES modules |
| Code before the first `await` | Runs synchronously when the function is called |

### What happens at `await`

```mermaid
sequenceDiagram
    autonumber
    participant Caller
    participant Fn as async loadUser()
    participant API as fetch (runtime)
    participant MQ as Microtask queue

    Caller->>Fn: loadUser()
    Fn->>Fn: runs synchronously until first await
    Fn->>API: await fetch(url)
    Fn-->>Caller: returns pending promise immediately
    Caller->>Caller: continues other work
    API-->>MQ: response ready → resume loadUser as microtask
    MQ->>Fn: resume after await with the response
    Fn->>Fn: return user
    Fn-->>Caller: returned promise fulfills with user
```

**Reading the diagram:** the function runs until the first `await`, then gives control back to its caller with a pending promise. When the awaited promise settles, the rest of the function is scheduled as a microtask and continues where it left off.

### Equivalence with promises

```javascript
async function getName(id) {
  const user = await fetchUser(id);
  return user.name;
}
// behaves like:
function getNameWithThen(id) {
  return fetchUser(id).then((user) => user.name);
}
```

## 4. Code Examples

### Example 1: Return values and thrown errors

```javascript
async function getNumber() {
  return 42;
}

async function fail() {
  throw new Error("nope");
}

console.log(getNumber() instanceof Promise); // true
getNumber().then((n) => console.log(n));      // 42
fail().catch((e) => console.log(e.message));  // "nope"
```

**Explanation:** the returned value is wrapped in a promise; the thrown error becomes a rejection. Callers must use `await` or `.then` to get the value.

### Example 2: Execution order around `await`

```javascript
async function task() {
  console.log("2: task starts (sync)");
  await null;
  console.log("4: after await (microtask)");
}

console.log("1: before call");
task();
console.log("3: after call");
```

**Expected output**

```text
1: before call
2: task starts (sync)
3: after call
4: after await (microtask)
```

**Explanation:** code before the first `await` runs synchronously. Even `await null` pauses the function; the rest runs after the current synchronous code finishes.

### Example 3: Sequential vs parallel awaits

```javascript
const delay = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function sequential() {
  const start = Date.now();
  const user = await delay(100, "user");
  const posts = await delay(100, "posts"); // waits for user first, unnecessarily
  return `${user}+${posts} in ~${Math.round((Date.now() - start) / 100) * 100}ms`;
}

async function parallel() {
  const start = Date.now();
  const [user, posts] = await Promise.all([delay(100, "user"), delay(100, "posts")]);
  return `${user}+${posts} in ~${Math.round((Date.now() - start) / 100) * 100}ms`;
}

console.log(await sequential()); // "user+posts in ~200ms"
console.log(await parallel());   // "user+posts in ~100ms"
```

**Explanation:** when operations do not depend on each other, start them together and await them with `Promise.all`. Only await sequentially when a step needs the previous result. (Top-level `await` requires an ES module.)

### Example 4: `await` inside `forEach` does not wait

```javascript
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ids = [1, 2, 3];

async function broken() {
  const done = [];
  ids.forEach(async (id) => {
    await delay(10);
    done.push(id);
  });
  return done.length; // forEach ignores the returned promises
}

async function sequentialLoop() {
  const done = [];
  for (const id of ids) {
    await delay(10);
    done.push(id);
  }
  return done.length;
}

async function parallelMap() {
  const results = await Promise.all(ids.map(async (id) => {
    await delay(10);
    return id;
  }));
  return results.length;
}

console.log(await broken());         // 0
console.log(await sequentialLoop()); // 3
console.log(await parallelMap());    // 3
```

**Explanation:** `forEach` calls the async callback and discards its promise, so `broken` returns before any callback finishes. Use `for...of` for sequential processing or `Promise.all` with `map` for parallel processing.

### Example 5: Forgetting `await`

```javascript
async function getUser() {
  return { name: "Ada", isAdmin: false };
}

async function checkAccess() {
  const user = getUser(); // ❌ missing await: user is a Promise
  if (user.isAdmin) return "admin";
  return `user.isAdmin is ${user.isAdmin}`;
}

checkAccess().then(console.log); // "user.isAdmin is undefined"
```

**Explanation:** without `await`, `user` is a promise, and `user.isAdmin` is `undefined`. In a security check this can cause wrong decisions. TypeScript and the ESLint rules `require-await` / `@typescript-eslint/no-floating-promises` help catch this.

### Example 6: Error handling and cleanup

```javascript
async function withConnection(openConnection, work) {
  const connection = await openConnection();
  try {
    return await work(connection);
  } finally {
    await connection.close(); // always runs, success or failure
  }
}

const fakeOpen = async () => ({
  query: async (sql) => (sql.includes("DROP") ? Promise.reject(new Error("forbidden")) : [1, 2]),
  close: async () => console.log("connection closed"),
});

await withConnection(fakeOpen, (c) => c.query("SELECT 1")).then(console.log);
await withConnection(fakeOpen, (c) => c.query("DROP TABLE x")).catch((e) => console.log(e.message));
```

**Expected output**

```text
connection closed
[ 1, 2 ]
connection closed
forbidden
```

**Explanation:** `try...finally` with `await` guarantees cleanup. `return await` keeps the rejection inside the `try` block so `finally` runs after the work settles.

## 5. Real-World Use Cases

- **API calls:** `const res = await fetch(url); const data = await res.json();`.
- **Server handlers:** Express/Fastify/Next.js route handlers as `async` functions.
- **Scripts:** top-level `await` in ES module CLI scripts.
- **Database transactions:** `try`/`catch`/`finally` for commit, rollback, and release.

## 6. Common Interview Follow-Up Questions

**Q: Does `await` block the main thread?**
A: No. It pauses only the current async function; the event loop keeps running other code.

**Q: What does an `async` function return if it has no `return`?**
A: A promise fulfilled with `undefined`.

**Q: Can you use `await` outside an `async` function?**
A: Only at the top level of ES modules (top-level await).

**Q: How do you run awaits in parallel?**
A: Start the promises first, then `await Promise.all([...])` (or `allSettled` if partial failures are acceptable).

## 7. Common Mistakes and Best Practices

- **Mistake:** unnecessary sequential awaits for independent work.
- **Mistake:** `await` inside `forEach`.
- **Mistake:** forgetting `await` (floating promises).
- **Mistake:** wrapping huge blocks in a single `try` that hides which step failed.
- **Best practice:** use `Promise.all` for independent tasks; `for...of` when order matters.
- **Best practice:** use `try...finally` for cleanup and `return await` inside `try`.

## 8. Key Takeaways

- `async` functions always return promises.
- `await` pauses only the current function and resumes as a microtask.
- Rejections become thrown errors at `await`, so `try...catch` works.
- Avoid accidental sequential awaits and `await` in `forEach`.
- `async`/`await` is syntax over promises and works with all promise APIs.

## References

- [MDN: async function](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function)
- [MDN: await](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await)
- [JavaScript.info: Async/await](https://javascript.info/async-await)
- [v8.dev: Faster async functions and promises](https://v8.dev/blog/fast-async)
