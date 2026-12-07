# Question 04: How Does JavaScript Execute Code?

## 1. Interview Question

At a high level, how does JavaScript execute a program? What does "single-threaded" mean, and what is the call stack?

## 2. Short Interview Answer

JavaScript code is first **parsed** (checked for syntax errors), and then it runs **top to bottom, one statement at a time**, on a single main thread. Before running, the engine sets up memory for declarations, which is why function declarations can be called before they appear in the code. While running, the engine uses a **call stack** to keep track of which function is currently executing: calling a function pushes it onto the stack, and returning pops it off. Because there is only one call stack, only one piece of JavaScript runs at a time. Slow tasks like timers and network requests are handed to the runtime, and their callbacks run later, when the call stack is empty.

## 3. Detailed Explanation

### Step 1: Parsing

Before running anything, the engine reads the whole script and checks the syntax. If there is a syntax error **anywhere** in the file, **nothing** in that file runs.

```javascript
console.log("Will this print?");
const x = ;   // SyntaxError
```

Nothing prints, because the script fails during parsing, before execution starts.

### Step 2: Preparing memory (creation)

Before executing statements, the engine scans the code for declarations and reserves memory for them:

- **Function declarations** are stored completely, so they can be called before the line where they are written.
- Variables declared with `var` are created and set to `undefined`.
- Variables declared with `let` and `const` are created but **not initialized**; accessing them before their declaration line throws a `ReferenceError`.

This behavior is called **hoisting**. You will study it in detail at the intermediate level.

### Step 3: Executing line by line

The engine then runs the statements in order. JavaScript is **synchronous by default**: each line finishes before the next one starts.

### The call stack

The call stack is a **Last-In, First-Out (LIFO)** structure, like a stack of plates:

- When a function is called, a **frame** (its local variables and where to return) is pushed onto the stack.
- When a function returns, its frame is popped off.
- The function on top of the stack is the one currently running.

```mermaid
sequenceDiagram
    participant S as Call Stack
    Note over S: (global code)
    S->>S: push main()
    S->>S: push calculateTotal()
    S->>S: push applyTax()
    Note over S: applyTax returns, pop
    Note over S: calculateTotal returns, pop
    Note over S: main returns, pop
```

### Single-threaded

There is only **one** call stack for your JavaScript code (per page or per Node.js process, ignoring workers). This means:

- Two functions never run at exactly the same time in the same thread.
- A long-running loop **blocks** everything else: in a browser, the page freezes; in Node.js, no other request is handled.

### Where asynchronous code fits

Functions like `setTimeout`, `fetch`, and `addEventListener` hand work to the runtime. The runtime calls your callback later, **only when the call stack is empty**, through the **event loop**. This is covered in depth later.

## 4. Code Examples

### Example 1: Watching the call stack

```javascript
function applyTax(amount) {
  return amount * 1.2;
}

function calculateTotal(price, quantity) {
  const subtotal = price * quantity;
  return applyTax(subtotal);
}

function main() {
  const total = calculateTotal(10, 3);
  console.log(`Total: ${total}`);
}

main();
```

**Step by step**

1. The engine parses the script. The three function declarations are stored in memory.
2. `main()` is called: the stack is `[main]`.
3. `main` calls `calculateTotal(10, 3)`: the stack is `[main, calculateTotal]`.
4. `calculateTotal` computes `subtotal = 30` and calls `applyTax(30)`: the stack is `[main, calculateTotal, applyTax]`.
5. `applyTax` returns `36` and is popped.
6. `calculateTotal` returns `36` and is popped.
7. `main` logs the result, returns, and is popped. The stack is empty.

**Expected output**

```text
Total: 36
```

### Example 2: Stack overflow

```javascript
function countDown(n) {
  return countDown(n - 1); // no stopping condition
}

try {
  countDown(5);
} catch (error) {
  console.log(error instanceof RangeError); // true
  console.log(error.message);               // "Maximum call stack size exceeded"
}
```

**Explanation:** each call adds a frame to the stack. Without a **base case** (a condition that stops the recursion), the stack grows until it reaches its size limit and the engine throws a `RangeError`. The exact message shown above is V8's; other engines use different wording.

**Better implementation**

```javascript
function countDown(n) {
  if (n < 0) return;   // base case
  console.log(n);
  countDown(n - 1);
}

countDown(3); // 3, 2, 1, 0
```

### Example 3: Blocking the single thread

```javascript
console.log("Start");

setTimeout(() => console.log("Timer callback"), 0);

const end = Date.now() + 2000;
while (Date.now() < end) {
  // busy-wait for 2 seconds: blocks the thread
}

console.log("End");
```

**Expected output**

```text
Start
End
Timer callback
```

**Why:** the timer is ready almost immediately, but its callback cannot run until the call stack is empty. The `while` loop keeps the thread busy for 2 seconds, so the callback has to wait. In a browser, the page would also be frozen during those 2 seconds (no clicks, no scrolling).

**Common mistake:** doing heavy calculations on the main thread. Split them into smaller pieces or move them to a Web Worker (browser) or worker thread (Node.js).

## 5. Real-World Use Cases

- **Reading stack traces:** error messages list the call stack at the moment of the error. Understanding the stack helps you find where a bug started.
- **Avoiding UI freezes:** knowing JavaScript is single-threaded explains why a heavy loop makes a page unresponsive.
- **Server performance:** in Node.js, a CPU-heavy request (for example, parsing a huge JSON file) blocks every other user's request.
- **Recursion limits:** deeply recursive algorithms (such as walking a very deep tree) may need an iterative version to avoid stack overflow.

## 6. Common Interview Follow-Up Questions

**Q: What happens if there is a syntax error on the last line of a script?**
A: The whole script fails to parse, so none of it runs.

**Q: What causes "Maximum call stack size exceeded"?**
A: Too many nested function calls, usually infinite or very deep recursion.

**Q: If JavaScript is single-threaded, why doesn't `setTimeout` block?**
A: The runtime does the waiting. JavaScript only runs the callback later, when the call stack is empty.

**Q: Can JavaScript use multiple threads?**
A: Your main code runs on one thread, but you can create Web Workers (browser) or worker threads (Node.js), each with its own separate call stack and event loop.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming `setTimeout(fn, 0)` runs `fn` immediately. It runs after the current code finishes.
- **Mistake:** writing recursion without a base case.
- **Mistake:** running long synchronous loops in the browser main thread or in a Node.js request handler.
- **Best practice:** keep functions small and avoid long blocking work on the main thread.
- **Best practice:** read stack traces from the top (where the error happened) down (who called it).

## 8. Key Takeaways

- JavaScript is parsed first; a syntax error stops the entire script.
- Declarations are prepared in memory before execution (hoisting).
- Code then runs top to bottom on one thread with one call stack.
- The call stack is LIFO: calling pushes a frame, returning pops it.
- Long synchronous work blocks everything; asynchronous callbacks run only when the stack is empty.

## References

- [MDN: Call stack (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Call_stack)
- [MDN: JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [JavaScript.info: Recursion and stack](https://javascript.info/recursion)
