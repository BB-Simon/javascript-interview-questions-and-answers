# Question 19: `async`/`await` Internals

## 1. Interview Question

How are `async` functions implemented under the hood? Explain their relationship to generators and promises, what happens to the stack and local state at `await`, how many microtask ticks `await` costs, and how async stack traces work.

## 2. Short Interview Answer

An `async` function is essentially a **generator driven by promises**. Calling it creates a **promise** (the return value) and starts executing the body synchronously. At each `await x`, the engine (1) converts `x` to a promise (`PromiseResolve`: native promises are used as-is, other values and thenables are wrapped), (2) **suspends** the function: its local variables, registers, and resume position are saved in a heap-allocated **generator object**, and the frame is popped from the call stack, (3) attaches internal reactions to the promise. When the promise settles, a **microtask** resumes the function where it left off, either with the fulfilled value or by **throwing** the rejection reason at the `await` site. A `return v` resolves the async function's promise with `v`; an uncaught throw rejects it. Since V8 7.2 (an ES2019 spec change), `await` on a **native promise** takes **one microtask tick** instead of three, because it no longer wraps the promise in an extra promise. Transpilers (Babel, TypeScript targeting ES2016 and earlier) implement async functions with generators plus a driver function (`asyncToGenerator`), or with state machines (regenerator). V8 provides **zero-cost async stack traces** by walking the chain of suspended async functions through their promise reactions when an error is created.

## 3. Detailed Explanation

### Execution model

```mermaid
sequenceDiagram
    autonumber
    participant C as Caller
    participant AF as async fn (frame)
    participant G as Saved state (heap)
    participant P as Awaited promise
    participant MQ as Microtask queue

    C->>AF: call loadUser()
    AF->>AF: run synchronously until await
    AF->>P: PromiseResolve(x), attach resume reactions
    AF->>G: save locals + resume point
    AF-->>C: return outer promise (pending)
    Note over C: caller continues, stack unwinds
    P-->>MQ: settles → queue resume job
    MQ->>AF: new frame restored from G
    AF->>AF: continue after await (value or throw)
    AF-->>C: outer promise resolves on return
```

**Reading the diagram:** suspension saves the function's state on the heap and removes its frame; resumption is a microtask that restores it. This is why `await` never blocks the thread.

### Desugaring to generators

```javascript
// async function f() { const a = await g(); return a + 1; }
// ≈
function f() {
  return run(function* () {
    const a = yield g();
    return a + 1;
  });
}

function run(generatorFunction) {
  return new Promise((resolve, reject) => {
    const generator = generatorFunction();
    const step = (method, input) => {
      let result;
      try {
        result = generator[method](input);
      } catch (error) {
        return reject(error);
      }
      if (result.done) return resolve(result.value);
      Promise.resolve(result.value).then(
        (value) => step("next", value),
        (error) => step("throw", error)
      );
    };
    step("next");
  });
}
```

### `await` costs (V8)

| Awaited value | Ticks before resuming |
|---|---|
| Native promise (already fulfilled) | 1 |
| Non-promise value | 1 (wrapped in a resolved promise) |
| Non-native thenable | 2 (one job to call its `then`, one to resume) |

Before the 2019 optimization, awaiting a native promise cost 3 ticks; some old blog posts still describe that behavior.

## 4. Code Examples

### Example 1: A working `async` driver built on generators

```javascript
function asyncFromGenerator(generatorFunction) {
  return (...args) =>
    new Promise((resolve, reject) => {
      const generator = generatorFunction(...args);
      const step = (method, input) => {
        let result;
        try {
          result = generator[method](input);
        } catch (error) {
          return reject(error);
        }
        if (result.done) return resolve(result.value);
        Promise.resolve(result.value).then(
          (value) => step("next", value),
          (error) => step("throw", error)
        );
      };
      step("next");
    });
}

const delay = (ms, value) => new Promise((r) => setTimeout(() => r(value), ms));

const loadProfile = asyncFromGenerator(function* (id) {
  const user = yield delay(10, { id, name: "Ada" });
  try {
    yield Promise.reject(new Error("avatar service down"));
  } catch (error) {
    user.avatar = null; // errors are thrown back into the generator at the yield
  }
  return user;
});

loadProfile(1).then(console.log); // { id: 1, name: 'Ada', avatar: null }
```

**Explanation:** `yield` plays the role of `await`; the driver resumes the generator with `next(value)` on fulfillment and `throw(error)` on rejection, which is exactly how `try...catch` around `await` works. Libraries like `co` used this pattern before native `async` functions.

### Example 2: Code before the first `await` is synchronous

```javascript
const order = [];

async function work() {
  order.push("A: sync part");
  await undefined;
  order.push("C: resumed");
}

const promise = work();
order.push("B: caller continues");
await promise;
console.log(order); // ['A: sync part', 'B: caller continues', 'C: resumed']
```

**Explanation:** an `async` function behaves like a normal function until its first `await`. This matters for validation: a synchronous `throw` before the first `await` still becomes a **rejection**, not a synchronous exception.

### Example 3: Tick counting with `await`

```javascript
const log = [];

async function awaitNative() {
  await Promise.resolve();
  log.push("await native promise");
}

async function awaitThenable() {
  await { then: (resolve) => resolve() };
  log.push("await thenable");
}

awaitThenable();
awaitNative();
Promise.resolve()
  .then(() => log.push("tick 1"))
  .then(() => log.push("tick 2"))
  .then(() => log.push("tick 3"));

setTimeout(() => console.log(log), 0);
// ['await native promise', 'tick 1', 'await thenable', 'tick 2', 'tick 3']
```

**Explanation:** the native-promise `await` resumes after one tick even though its function was called second. The thenable needs an extra job just to call its `then` method, so it resumes one tick later, even though its function was called first. Never write code that depends on this; it is useful only for understanding performance and puzzles.

### Example 4: Async stack traces

```javascript
async function fetchUserData() {
  await null;
  throw new Error("Network failure");
}

async function renderProfile() {
  await fetchUserData();
}

async function main() {
  await renderProfile();
}

main().catch((error) => {
  const frames = error.stack
    .split("\n")
    .filter((line) => line.includes("at "))
    .map((line) => line.trim().replace(/\s*\(.*\)$/, ""));
  console.log(frames.slice(0, 3));
  // ['at fetchUserData', 'at async renderProfile', 'at async main']
});
```

**Explanation:** although `fetchUserData` resumed from a microtask with an almost empty call stack, V8 reconstructs the logical chain using the awaiting functions' promises ("zero-cost async stack traces"). This works for `await` chains but not for promise chains built with `.then`, which is another reason to prefer `await`.

### Example 5: Sequential `await` in loops vs parallel creation

```javascript
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function sequential(items) {
  const start = Date.now();
  for (const item of items) await delay(20); // each suspension waits for the previous
  return Date.now() - start;
}

async function parallel(items) {
  const start = Date.now();
  await Promise.all(items.map(() => delay(20))); // all timers start before suspending
  return Date.now() - start;
}

console.log((await sequential([1, 2, 3, 4])) >= 75); // true (~80ms)
console.log((await parallel([1, 2, 3, 4])) < 60);    // true (~20ms)
```

**Explanation:** `await` suspends the whole function, so nothing after it starts until resumption. Creating all promises first, then awaiting them together, lets the waits overlap.

## 5. Real-World Use Cases

- **Debugging production errors:** reading async stack traces in logs and monitoring tools.
- **Performance:** understanding that `await` on non-promises still costs a microtask; avoiding unnecessary `await` in hot paths.
- **Transpiled code:** recognizing `_asyncToGenerator` and `regeneratorRuntime` in older bundles.
- **Custom schedulers:** generator-based coroutines (redux-saga, effect systems) use the same mechanics.

## 6. Common Interview Follow-Up Questions

**Q: Is `async`/`await` just syntax sugar over promises?**
A: Mostly: semantics are defined with promises and generator-like suspension, but engines implement them natively and optimize them (fewer ticks, async stack traces).

**Q: Where are local variables stored while an async function is suspended?**
A: In a heap-allocated generator/async function object.

**Q: Why did the 2019 change reduce `await` ticks?**
A: The spec changed `await` to use `PromiseResolve`, which reuses native promises instead of wrapping them in a new promise, removing two extra jobs.

**Q: Does a synchronous `throw` in an async function throw synchronously?**
A: No. It rejects the returned promise.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming `await` blocks the thread or yields to rendering.
- **Mistake:** relying on microtask tick ordering between independent async functions.
- **Mistake:** mixing `.then` chains and `await`, which loses async stack trace quality.
- **Best practice:** prefer `await` for readability and better stack traces.
- **Best practice:** start independent operations before awaiting them.

## 8. Key Takeaways

- Async functions = generator-style suspension + promise-based resumption.
- At `await`, state moves to the heap and the frame leaves the stack.
- Resumption is a microtask; rejections throw at the `await` site.
- `await` on native promises costs one tick since ES2019/V8 7.2.
- V8 reconstructs async stack traces across `await` chains.

## References

- [V8 blog: Faster async functions and promises](https://v8.dev/blog/fast-async)
- [ECMAScript spec: Await](https://tc39.es/ecma262/#await)
- [MDN: async function](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function)
- [V8 docs: Stack trace API (async stack traces)](https://v8.dev/docs/stack-trace-api)
- [JavaScript.info: Async/await](https://javascript.info/async-await)
