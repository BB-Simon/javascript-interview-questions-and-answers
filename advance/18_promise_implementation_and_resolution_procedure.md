# Question 18: Implementing a Promise and the Resolution Procedure

## 1. Interview Question

Implement a simplified Promise from scratch, including `then` chaining, asynchronous handler execution, error propagation, and the promise resolution procedure (adopting thenables). Then implement `Promise.all`. What are the subtle rules of the Promises/A+ specification?

## 2. Short Interview Answer

A promise is a **state machine** (`pending` → `fulfilled` or `rejected`, settled at most once) with a **list of reactions**. `then(onFulfilled, onRejected)` returns a **new promise** and registers a reaction; when the original settles, the reaction runs **asynchronously** (as a microtask) and resolves the new promise with the handler's return value, or rejects it if the handler throws. Missing handlers **pass the value or reason through**. The subtle part is the **resolution procedure** (`[[Resolve]](promise, x)`): if `x` is the promise itself, reject with a `TypeError` (cycle); if `x` is an **object or function with a callable `then`**, it is a **thenable**: call `x.then(resolvePromise, rejectPromise)` and **adopt** its state, ensuring the callbacks are only honored **once** and that exceptions thrown by `then` (or while reading it) reject the promise unless already resolved; otherwise, fulfill with `x`. The executor runs **synchronously**, and exceptions in it reject the promise. `Promise.all` creates a new promise, tracks a counter and results array by index, resolves when all fulfill, and rejects on the first rejection. Understanding these rules explains why returning a promise from `then` "flattens" it and why promise libraries interoperate.

## 3. Detailed Explanation

### State machine

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Fulfilled: resolve(value) where value is not a thenable
    Pending --> Pending: resolve(thenable) → locked in, follows thenable
    Pending --> Rejected: reject(reason) / executor throws
    Fulfilled --> [*]
    Rejected --> [*]
    note right of Pending
        Reactions are stored until settlement.
        After settlement, each reaction is
        queued as a microtask.
    end note
```

**Reading the diagram:** a promise resolved with a thenable stays **pending** but is "locked in": its fate now depends on the thenable. Once fulfilled or rejected, it never changes again.

### Resolution procedure (Promises/A+ 2.3)

| Step | `x` is... | Action |
|---|---|---|
| 1 | The same promise | Reject with `TypeError` |
| 2 | Object/function | Read `x.then` (if reading throws → reject) |
| 3 | `then` is a function | Call it with `x` as `this`, passing once-only `resolve`/`reject`; if it throws before either is called → reject |
| 4 | `then` is not a function | Fulfill with `x` |
| 5 | Primitive | Fulfill with `x` |

### Why handlers must be asynchronous

If handlers could run synchronously when the promise is already settled, the order of execution would depend on timing (the "Zalgo" problem). Always deferring them to a microtask makes behavior predictable: code after `.then(...)` always runs before the handler.

## 4. Code Examples

### Example 1: A minimal, spec-inspired implementation

```javascript
class MyPromise {
  #state = "pending";
  #value = undefined;
  #reactions = [];

  constructor(executor) {
    const { resolve, reject } = this.#createResolvingFunctions();
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  #createResolvingFunctions() {
    let alreadyResolved = false;
    const resolve = (value) => {
      if (alreadyResolved) return;
      alreadyResolved = true;
      this.#resolveWith(value);
    };
    const reject = (reason) => {
      if (alreadyResolved) return;
      alreadyResolved = true;
      this.#settle("rejected", reason);
    };
    return { resolve, reject };
  }

  #resolveWith(x) {
    if (x === this) return this.#settle("rejected", new TypeError("Chaining cycle detected"));
    if (x !== null && (typeof x === "object" || typeof x === "function")) {
      let then;
      try {
        then = x.then;
      } catch (error) {
        return this.#settle("rejected", error);
      }
      if (typeof then === "function") {
        // Adopt the thenable's state, asynchronously (like NewPromiseResolveThenableJob)
        const { resolve, reject } = this.#createResolvingFunctions();
        queueMicrotask(() => {
          try {
            then.call(x, resolve, reject);
          } catch (error) {
            reject(error);
          }
        });
        return;
      }
    }
    this.#settle("fulfilled", x);
  }

  #settle(state, value) {
    if (this.#state !== "pending") return;
    this.#state = state;
    this.#value = value;
    this.#reactions.forEach((reaction) => queueMicrotask(reaction));
    this.#reactions = [];
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const reaction = () => {
        const handler = this.#state === "fulfilled" ? onFulfilled : onRejected;
        if (typeof handler !== "function") {
          // pass-through
          return this.#state === "fulfilled" ? resolve(this.#value) : reject(this.#value);
        }
        try {
          resolve(handler(this.#value));
        } catch (error) {
          reject(error);
        }
      };
      if (this.#state === "pending") this.#reactions.push(reaction);
      else queueMicrotask(reaction);
    });
  }

  catch(onRejected) {
    return this.then(undefined, onRejected);
  }

  finally(onFinally) {
    return this.then(
      (value) => MyPromise.resolve(onFinally()).then(() => value),
      (reason) => MyPromise.resolve(onFinally()).then(() => { throw reason; })
    );
  }

  static resolve(value) {
    return value instanceof MyPromise ? value : new MyPromise((resolve) => resolve(value));
  }

  static reject(reason) {
    return new MyPromise((_, reject) => reject(reason));
  }
}

// Usage
const log = [];
new MyPromise((resolve) => setTimeout(() => resolve(2), 10))
  .then((n) => n * 10)
  .then((n) => MyPromise.resolve(n + 1))           // thenable adoption (flattening)
  .then((n) => { log.push(n); throw new Error("boom"); })
  .then(() => log.push("skipped"))
  .catch((e) => log.push(e.message))
  .finally(() => console.log(log));                // [21, 'boom']

console.log("sync code runs first"); // printed before the log array
```

**Explanation:** the key parts are once-only resolving functions, the thenable adoption step, pass-through for missing handlers, and running reactions in microtasks. A full implementation would pass the official Promises/A+ test suite (`promises-aplus-tests`).

### Example 2: Interoperating with foreign thenables

```javascript
const thenable = {
  then(onFulfilled, onRejected) {
    onFulfilled("from thenable");
    onFulfilled("ignored second call");   // ignored by the once-only guard
    onRejected(new Error("also ignored"));
  },
};

Promise.resolve(thenable).then(console.log); // "from thenable"

// await also adopts thenables
const value = await { then: (resolve) => setTimeout(() => resolve(42), 5) };
console.log(value); // 42
```

**Explanation:** any object with a `then` method is treated as a promise-like value. The resolution procedure guards against misbehaving thenables calling back multiple times. This is also why accidentally adding a `then` method to a regular object (or module namespace) can cause surprising behavior with `await`.

### Example 3: Implementing `Promise.all`

```javascript
function promiseAll(iterable) {
  return new Promise((resolve, reject) => {
    const results = [];
    let pending = 0;
    let index = 0;

    for (const item of iterable) {
      const currentIndex = index++;
      pending++;
      Promise.resolve(item).then((value) => {
        results[currentIndex] = value;       // keep input order
        if (--pending === 0) resolve(results);
      }, reject);                            // first rejection wins (later calls ignored)
    }

    if (index === 0) resolve(results);       // empty iterable → []
  });
}

const delay = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
console.log(await promiseAll([delay(20, "a"), 1, delay(5, "c")])); // ['a', 1, 'c']
console.log(await promiseAll([]));                                  // []
await promiseAll([delay(10, "x"), Promise.reject(new Error("fail"))])
  .catch((e) => console.log(e.message));                            // "fail"
```

**Explanation:** `Promise.resolve(item)` handles non-promise values and thenables. Storing by index preserves order regardless of completion order. Because a promise can only settle once, calling `reject` multiple times is harmless.

### Example 4: Implementing `Promise.allSettled` and `Promise.any`

```javascript
const allSettled = (items) =>
  Promise.all(
    [...items].map((item) =>
      Promise.resolve(item).then(
        (value) => ({ status: "fulfilled", value }),
        (reason) => ({ status: "rejected", reason })
      )
    )
  );

const any = (items) =>
  new Promise((resolve, reject) => {
    const list = [...items];
    const errors = new Array(list.length);
    let remaining = list.length;
    if (remaining === 0) return reject(new AggregateError([], "All promises were rejected"));
    list.forEach((item, i) =>
      Promise.resolve(item).then(resolve, (error) => {
        errors[i] = error;
        if (--remaining === 0) reject(new AggregateError(errors, "All promises were rejected"));
      })
    );
  });

console.log((await allSettled([1, Promise.reject("no")])).map((r) => r.status)); // ['fulfilled', 'rejected']
console.log(await any([Promise.reject(1), Promise.resolve(2)]));                // 2
```

**Explanation:** `allSettled` maps each outcome to a fulfilled descriptor and reuses `all`. `any` is the mirror image of `all`: it resolves on the first fulfillment and rejects only when all reject.

## 5. Real-World Use Cases

- **Interview coding rounds:** implementing `Promise.all`, `race`, retry, or a simple promise.
- **Library interoperability:** understanding thenables (jQuery Deferred, Bluebird, older libraries).
- **Debugging:** knowing why returning a promise in `then` flattens it and costs extra ticks.
- **Custom async primitives:** deferreds, cancellable promises, async queues.

## 6. Common Interview Follow-Up Questions

**Q: Why must `then` callbacks run asynchronously?**
A: For consistent ordering; synchronous execution for already-settled promises would make behavior depend on timing.

**Q: What happens if you resolve a promise with itself?**
A: It rejects with a `TypeError` (a chaining cycle).

**Q: What is a thenable, and why does the spec support it?**
A: Any object with a `then` method; supporting it allows different promise implementations to interoperate.

**Q: What does `Promise.withResolvers()` do?**
A: (ES2024) Returns `{ promise, resolve, reject }`, replacing the manual "deferred" pattern.

## 7. Common Mistakes and Best Practices

- **Mistake:** running handlers synchronously in custom implementations.
- **Mistake:** not guarding against multiple resolve/reject calls.
- **Mistake:** forgetting pass-through for missing handlers.
- **Mistake:** `Promise.all` implementations that push results in completion order.
- **Best practice:** test implementations against the Promises/A+ suite.
- **Best practice:** in production, use native promises; implement only to learn or for interviews.

## 8. Key Takeaways

- A promise is a once-settled state machine with queued reactions.
- `then` returns a new promise resolved by the handler's outcome.
- The resolution procedure adopts thenables and rejects self-resolution.
- Handlers always run asynchronously as microtasks.
- `Promise.all` = counter + index-ordered results + first rejection wins.

## References

- [Promises/A+ specification](https://promisesaplus.com/)
- [ECMAScript spec: Promise Objects](https://tc39.es/ecma262/#sec-promise-objects)
- [MDN: Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)
- [MDN: Promise.withResolvers()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/withResolvers)
- [promises-aplus-tests (GitHub)](https://github.com/promises-aplus/promises-tests)
