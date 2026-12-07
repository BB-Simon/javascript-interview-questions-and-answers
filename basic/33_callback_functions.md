# Question 33: Callback Functions

## 1. Interview Question

What is a callback function? What is the difference between synchronous and asynchronous callbacks? Give examples of each.

## 2. Short Interview Answer

A callback is a function passed as an argument to another function, which then **calls it back** at the right time. This is possible because functions in JavaScript are values. **Synchronous callbacks** run immediately, before the outer function returns. Examples: `array.map(fn)`, `array.forEach(fn)`, `array.sort(compareFn)`. **Asynchronous callbacks** run later, after the current code finishes: `setTimeout(fn, 1000)`, `element.addEventListener("click", fn)`, and Node.js callbacks like `fs.readFile(path, fn)`. Callbacks let you customize behavior and react to events. Deeply nested async callbacks lead to "callback hell", which is why promises and `async`/`await` are preferred for sequences of asynchronous work.

## 3. Detailed Explanation

### Why callbacks work in JavaScript

Functions are **first-class values**: they can be stored in variables, passed as arguments, and returned. When you pass a function **without calling it** (no parentheses), you give the other function the ability to call it later.

```javascript
button.addEventListener("click", handleClick);   // ✅ pass the function
button.addEventListener("click", handleClick()); // ❌ calls it now, passes its return value
```

### Synchronous vs asynchronous callbacks

| | Synchronous | Asynchronous |
|---|---|---|
| When it runs | Immediately, during the outer function call | Later, after the current code completes |
| Examples | `map`, `filter`, `forEach`, `sort`, `find` | `setTimeout`, event listeners, Node.js I/O callbacks |
| Code after the call | Runs after all callbacks finish | Runs before the callback |

```mermaid
sequenceDiagram
    participant Main as Your code
    participant Arr as array.forEach
    participant Env as Runtime (timer)

    Main->>Arr: forEach(callback)
    Arr->>Main: callback(item 1)
    Arr->>Main: callback(item 2)
    Arr-->>Main: returns (all callbacks done)
    Main->>Env: setTimeout(callback, 100)
    Env-->>Main: returns immediately
    Note over Main: Your code continues running
    Env->>Main: ~100 ms later: callback()
```

### Error-first callbacks (Node.js convention)

Older Node.js APIs use a convention where the callback's **first argument is an error** (or `null` if there is none), and the result comes second:

```javascript
fs.readFile("config.json", "utf8", (error, data) => {
  if (error) {
    // handle error
    return;
  }
  // use data
});
```

Modern Node.js also offers promise-based versions (`fs/promises`).

## 4. Code Examples

### Example 1: Synchronous callback

```javascript
function processItems(items, transform) {
  const results = [];
  for (const item of items) {
    results.push(transform(item)); // calling the callback
  }
  return results;
}

const prices = [10, 20, 30];
const withTax = processItems(prices, (price) => price * 1.2);

console.log(withTax); // [12, 24, 36]
console.log("This runs after all callbacks finished");
```

**Explanation:** `processItems` does not know how to transform items; the caller decides by passing a callback. This is exactly how `Array.prototype.map` works. All callbacks run before `processItems` returns.

### Example 2: Asynchronous callback with `setTimeout`

```javascript
console.log("1. Order placed");

setTimeout(() => {
  console.log("3. Order confirmation email sent");
}, 1000);

console.log("2. Showing order summary");
```

**Expected output**

```text
1. Order placed
2. Showing order summary
3. Order confirmation email sent   (about 1 second later)
```

**Explanation:** `setTimeout` registers the callback with the runtime and returns immediately. Line 2 runs right away. The callback runs later, when the timer has expired and the call stack is empty.

### Example 3: Event listener callback

```javascript
// Assume: <button id="subscribe">Subscribe</button>
const button = document.querySelector("#subscribe");

function handleSubscribe(event) {
  event.currentTarget.textContent = "Subscribed ✓";
}

button.addEventListener("click", handleSubscribe);
```

**Explanation:** the browser calls `handleSubscribe` each time the user clicks, passing an `event` object. The callback may run many times, or never.

### Example 4: Error-first callback (Node.js)

```javascript
import { readFile } from "node:fs";

readFile("./settings.json", "utf8", (error, contents) => {
  if (error) {
    console.error("Could not read settings:", error.message);
    return; // stop here: do not use contents
  }
  const settings = JSON.parse(contents);
  console.log("Loaded settings:", settings);
});

console.log("Reading file...");
```

**Explanation:** `"Reading file..."` is printed first because file reading is asynchronous. When the read finishes, Node calls the callback with either an error or the file contents. The early `return` prevents using `contents` when there is an error.

**Common mistake:** forgetting to `return` after handling the error, so the code continues and crashes on `JSON.parse(undefined)`. Note also that `JSON.parse` itself can throw for invalid JSON; a production version would wrap it in `try...catch`.

### Example 5: Preview of callback hell

```javascript
// Each step depends on the previous one: nesting grows quickly
getUser(userId, (userError, user) => {
  if (userError) return handleError(userError);
  getOrders(user.id, (ordersError, orders) => {
    if (ordersError) return handleError(ordersError);
    getInvoice(orders[0].id, (invoiceError, invoice) => {
      if (invoiceError) return handleError(invoiceError);
      console.log(invoice);
    });
  });
});

// The same flow with async/await (covered later)
async function showFirstInvoice(id) {
  try {
    const user = await getUserAsync(id);
    const orders = await getOrdersAsync(user.id);
    const invoice = await getInvoiceAsync(orders[0].id);
    console.log(invoice);
  } catch (error) {
    handleError(error);
  }
}
```

**Explanation:** in the callback version, each dependent step adds a level of nesting and repeated error handling. The `async`/`await` version reads top to bottom with a single `try...catch`. (These helper functions are placeholders to illustrate the shape of the code.)

## 5. Real-World Use Cases

- **UI events:** clicks, input changes, form submissions.
- **Array processing:** `map`, `filter`, `reduce`, `sort` with custom logic.
- **Timers:** delays, polling, animations (`requestAnimationFrame(callback)`).
- **Node.js:** stream events (`stream.on("data", cb)`), Express route handlers `(req, res) => {}`.
- **Library hooks:** `onSuccess`, `onError` options in data-fetching libraries.

## 6. Common Interview Follow-Up Questions

**Q: Are all callbacks asynchronous?**
A: No. Callbacks passed to array methods run synchronously.

**Q: What is callback hell, and how do you avoid it?**
A: Deeply nested callbacks for sequential async steps. Avoid it with named functions, promises, and `async`/`await`.

**Q: What is an error-first callback?**
A: A Node.js convention where the callback's first parameter is an error (or `null`) and the second is the result.

**Q: How do you convert a callback-based Node API to promises?**
A: Use `util.promisify(fn)`, or use the built-in promise versions such as `fs/promises`.

## 7. Common Mistakes and Best Practices

- **Mistake:** calling the function instead of passing it (`setTimeout(doWork(), 1000)`).
- **Mistake:** not handling errors in error-first callbacks.
- **Mistake:** assuming code after an async call waits for the callback.
- **Best practice:** use named functions for complex callbacks; they improve readability and stack traces.
- **Best practice:** prefer promises and `async`/`await` for sequences of async operations.

## 8. Key Takeaways

- A callback is a function passed to another function to be called later.
- Synchronous callbacks run immediately; asynchronous callbacks run after the current code.
- Pass the function reference, not the result of calling it.
- Node.js uses error-first callbacks.
- Nested async callbacks lead to callback hell; promises and `async`/`await` fix it.

## References

- [MDN: Callback function (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Callback_function)
- [Node.js: JavaScript Asynchronous Programming and Callbacks](https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks)
- [JavaScript.info: Introduction: callbacks](https://javascript.info/callbacks)
