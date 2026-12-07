# Question 48: Introduction to Promises

## 1. Interview Question

What is a Promise in JavaScript? What are its states, and how do you use `then`, `catch`, and `finally`? How does `async`/`await` relate to promises?

## 2. Short Interview Answer

A Promise is an object that represents the **eventual result of an asynchronous operation**: a value that is not available yet but will be later (or an error if the operation fails). A promise is in one of three states: **pending** (still working), **fulfilled** (succeeded with a value), or **rejected** (failed with a reason, usually an `Error`). Once fulfilled or rejected, it is **settled** and never changes again. You react to the result with `.then(onFulfilled)`, handle errors with `.catch(onRejected)`, and run cleanup with `.finally()`. Each of these returns a new promise, so they can be chained. `async`/`await` is syntax built on promises that lets you write asynchronous code that reads like synchronous code, with errors handled by `try...catch`.

## 3. Detailed Explanation

### Why promises exist

Before promises, asynchronous code used callbacks, which led to deep nesting and scattered error handling. Promises provide:

- A **standard object** representing a future value.
- **Chaining** to run steps in sequence without nesting.
- **Centralized error handling** with one `.catch` at the end of a chain.

### Promise states

```mermaid
stateDiagram-v2
    [*] --> Pending: new Promise(...) / async operation starts
    Pending --> Fulfilled: resolve(value)
    Pending --> Rejected: reject(error) or a thrown error
    Fulfilled --> [*]: .then handlers receive value
    Rejected --> [*]: .catch handlers receive error
    note right of Pending
        "Settled" = fulfilled or rejected.
        A settled promise never changes state.
    end note
```

### Creating a promise

Most of the time you **consume** promises returned by APIs like `fetch`. You create one yourself with the `Promise` constructor when wrapping callback-based code:

```javascript
const promise = new Promise((resolve, reject) => {
  // do async work, then call resolve(value) or reject(error)
});
```

The function passed to `new Promise` (the **executor**) runs **immediately and synchronously**. Only the `.then`/`.catch` callbacks run later.

### Consuming a promise

| Method | Runs when | Receives |
|---|---|---|
| `.then(onFulfilled)` | Fulfilled | The value |
| `.catch(onRejected)` | Rejected (anywhere earlier in the chain) | The error |
| `.finally(onFinally)` | Either | Nothing (used for cleanup) |

Promise callbacks always run **asynchronously**, after the current code finishes, even if the promise is already settled. (The exact scheduling, using the "microtask queue", is covered at the intermediate and advanced levels.)

### `async`/`await` (preview)

- An `async` function always returns a promise.
- `await promise` pauses the async function until the promise settles, then gives you the value (or throws the error).

## 4. Code Examples

### Example 1: Creating and consuming a promise

```javascript
function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(`Waited ${ms} ms`), ms);
  });
}

console.log("Start");

wait(500)
  .then((message) => {
    console.log(message);
  })
  .finally(() => {
    console.log("Done waiting");
  });

console.log("End");
```

**Expected output**

```text
Start
End
Waited 500 ms
Done waiting
```

**Explanation:** `wait` returns a pending promise immediately. `"End"` prints before the timer fires. After 500 ms, `resolve` fulfills the promise, the `.then` callback runs, and then `.finally` runs.

### Example 2: Handling rejection

```javascript
function getUser(id) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (id <= 0) {
        reject(new Error(`Invalid user id: ${id}`));
      } else {
        resolve({ id, name: "Ada" });
      }
    }, 100);
  });
}

getUser(-1)
  .then((user) => console.log("User:", user.name))
  .catch((error) => console.log("Error:", error.message))
  .finally(() => console.log("Request finished"));
```

**Expected output**

```text
Error: Invalid user id: -1
Request finished
```

**Explanation:** the promise is rejected, so the `.then` callback is skipped and `.catch` handles the error. Always reject with `Error` objects so you get stack traces.

### Example 3: Chaining

```javascript
const getNumber = () => Promise.resolve(5);

getNumber()
  .then((n) => n * 2)          // returns 10 → next .then receives 10
  .then((n) => {
    if (n > 5) throw new Error("Too big");
    return n;
  })
  .then((n) => console.log("Never runs", n))
  .catch((error) => console.log("Caught:", error.message)); // "Caught: Too big"
```

**Explanation**

- Each `.then` returns a **new** promise that resolves with whatever the callback returns.
- Throwing inside a `.then` callback rejects the next promise in the chain, skipping later `.then` callbacks until a `.catch`.
- `Promise.resolve(5)` creates an already-fulfilled promise.

**Common mistake:** forgetting to `return` inside `.then`, so the next step receives `undefined`.

### Example 4: The same logic with `async`/`await`

```javascript
async function showUser(id) {
  try {
    const user = await getUser(id); // pauses here until settled
    console.log("User:", user.name);
  } catch (error) {
    console.log("Error:", error.message);
  } finally {
    console.log("Request finished");
  }
}

showUser(1);
// After ~100 ms:
// User: Ada
// Request finished
```

**Explanation:** `await` unwraps the fulfilled value; a rejection is thrown at the `await` line and caught by `catch`. This reads top to bottom like synchronous code. (`getUser` is the function from Example 2.)

### Example 5: Real API call with `fetch`

```javascript
async function loadTodo() {
  const response = await fetch("https://jsonplaceholder.typicode.com/todos/1");
  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`);
  }
  return response.json(); // also returns a promise
}

loadTodo()
  .then((todo) => console.log(todo.title))
  .catch((error) => console.error("Failed to load todo:", error.message));
```

**Explanation:** `fetch` returns a promise that resolves to a `Response` object. Importantly, `fetch` **does not reject on HTTP error statuses** like 404 or 500; it only rejects on network failures. That is why we check `response.ok` and throw manually.

## 5. Real-World Use Cases

- **HTTP requests:** `fetch`, Axios, and API client libraries return promises.
- **Database queries in Node.js:** Prisma, Mongoose, and `pg` all return promises.
- **File operations:** `fs/promises` in Node.js.
- **UI flows:** show a spinner, `await` data, render it, and hide the spinner in `finally`.
- **Timers as promises:** `await new Promise((r) => setTimeout(r, 1000))` for delays in scripts and retries.

## 6. Common Interview Follow-Up Questions

**Q: Can a promise change from fulfilled to rejected?**
A: No. Once settled, a promise's state and value are permanent.

**Q: Does the executor function run synchronously?**
A: Yes. The code inside `new Promise(...)` runs immediately; only the `.then`/`.catch` callbacks run asynchronously.

**Q: What happens if you do not handle a rejected promise?**
A: You get an "unhandled promise rejection" warning in browsers. In modern Node.js, an unhandled rejection crashes the process by default.

**Q: Does `fetch` reject on a 404 response?**
A: No. Check `response.ok` or `response.status` yourself.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting `return` in `.then` callbacks.
- **Mistake:** not handling rejections (no `.catch` and no `try...catch`).
- **Mistake:** nesting `.then` calls inside each other instead of chaining.
- **Mistake:** assuming `fetch` rejects on HTTP errors.
- **Best practice:** use `async`/`await` for readability, and always handle errors.
- **Best practice:** reject with `Error` objects.

## 8. Key Takeaways

- A promise represents a future value of an async operation.
- States: pending → fulfilled or rejected (settled, permanent).
- `.then`, `.catch`, and `.finally` return new promises, enabling chains.
- Promise callbacks always run asynchronously.
- `async`/`await` is syntax built on top of promises.

## References

- [MDN: Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)
- [MDN: Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises)
- [JavaScript.info: Promise](https://javascript.info/promise-basics)
- [MDN: Fetch API: Using Fetch](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
