# Question 03: JavaScript Engines and Runtime Environments

## 1. Interview Question

What is a JavaScript engine, and what is a JavaScript runtime environment? How are they different?

## 2. Short Interview Answer

A **JavaScript engine** is the program that reads and executes JavaScript code. Examples are V8 (Chrome, Edge, Node.js, Deno), SpiderMonkey (Firefox), and JavaScriptCore (Safari, Bun). The engine handles the language itself: parsing, executing, the call stack, and memory (heap and garbage collection). A **runtime environment** wraps the engine and adds everything else a program needs: APIs such as the DOM, `fetch`, and timers in browsers, or the file system and networking in Node.js, plus the **event loop** and queues that schedule asynchronous callbacks.

## 3. Detailed Explanation

### The engine: running the language

At a basic level, an engine does three things:

1. **Parses** your source code (reads the text and checks that it is valid JavaScript).
2. **Executes** it. Modern engines first produce **bytecode** (a compact set of instructions) and run it in an interpreter. Code that runs often is compiled into fast machine code. This is called **just-in-time (JIT) compilation**.
3. **Manages memory.** It keeps a **call stack** (which functions are currently running) and a **heap** (where objects live), and it uses a **garbage collector** to free objects that are no longer used.

| Engine | Used in |
|---|---|
| V8 | Chrome, Edge, Node.js, Deno |
| SpiderMonkey | Firefox |
| JavaScriptCore (JSC) | Safari, Bun |

### The runtime: everything around the engine

The engine alone cannot read a file, make a network request, or set a timer. Those abilities come from the **runtime environment**:

| Part | Browser runtime | Node.js runtime |
|---|---|---|
| Engine | V8 / SpiderMonkey / JSC | V8 |
| I/O APIs | `fetch`, `XMLHttpRequest`, `WebSocket` | `fs`, `http`, `net` |
| UI APIs | DOM, CSS, `window`, events | none |
| Timers | `setTimeout`, `setInterval` | `setTimeout`, `setInterval`, `setImmediate` |
| Scheduling | Browser event loop | Event loop provided by libuv |
| Global object | `window` (also `globalThis`) | `global` (also `globalThis`) |

### Simple picture

```mermaid
flowchart LR
    subgraph Runtime["Runtime Environment (Browser or Node.js)"]
        direction LR
        subgraph Engine["JavaScript Engine (e.g. V8)"]
            Stack["Call Stack"]
            Heap["Memory Heap"]
        end
        APIs["Runtime APIs<br/>DOM, fetch, timers, fs"]
        Queues["Callback Queues"]
        Loop(("Event Loop"))
    end

    Code["Your JavaScript code"] --> Engine
    Stack -- "calls an async API" --> APIs
    APIs -- "result ready: callback queued" --> Queues
    Loop -- "stack empty? move next callback" --> Stack
    Queues --> Loop

    classDef engine fill:#fde68a,stroke:#b45309,color:#000
    classDef api fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef queue fill:#ddd6fe,stroke:#6d28d9,color:#000
    class Stack,Heap engine
    class APIs api
    class Queues,Loop queue
```

**How to read this diagram**

- **Yellow** boxes belong to the engine (stack and heap).
- **Blue** is the set of APIs the runtime provides.
- **Purple** shows the queues and the event loop that decide when callbacks run.
- Your code runs on the call stack. When it calls something like `setTimeout` or `fetch`, the runtime handles the waiting. When the result is ready, a callback is queued, and the event loop moves it to the call stack once the stack is empty.

You will study the event loop in depth later (intermediate and advanced levels). At the basic level, just remember: **the engine runs code; the runtime provides APIs and schedules callbacks**.

## 4. Code Examples

### Example 1: Same language, different runtime APIs

```javascript
// Works in every runtime: part of the language (ECMAScript)
const prices = [19.99, 5.01, 75];
const total = prices.reduce((sum, price) => sum + price, 0);
console.log(total.toFixed(2)); // "100.00"

// globalThis is the standard way to access the global object everywhere
console.log(typeof globalThis); // "object"
```

**Explanation**

- `reduce` and `toFixed` are part of ECMAScript, so the engine provides them in every runtime.
- `globalThis` (ES2020) refers to the global object in any environment: `window` in browsers, `global` in Node.js, `self` in Web Workers.

**Expected output**

```text
100.00
object
```

### Example 2: Runtime-specific APIs

```javascript
// Node.js only: reading a file with the fs module
import { readFile } from "node:fs/promises";

const content = await readFile("./package.json", "utf8");
console.log(JSON.parse(content).name);
```

```javascript
// Browser only: changing the page
const heading = document.querySelector("h1");
heading.textContent = "Updated by JavaScript";
```

**Explanation**

- The first snippet is an ES module running in Node.js. `node:fs/promises` is a Node API. It does not exist in browsers. Top-level `await` works because the file is an ES module.
- The second snippet uses the DOM, which exists only in browsers.
- The engine (V8) is the same in Chrome and Node.js. Only the surrounding APIs differ.

**Common mistake:** trying to use `document` in Node.js or `fs` in the browser. Each throws an error because that runtime does not provide the API.

### Example 3: The engine runs code; the runtime waits

```javascript
console.log("A");

setTimeout(() => console.log("C (from the runtime's timer)"), 100);

console.log("B");
```

**Expected output**

```text
A
B
C (from the runtime's timer)
```

**Why:** the engine runs `console.log("A")`, hands the timer to the runtime, and continues to `console.log("B")` without waiting. After about 100 ms, the runtime queues the callback, and the event loop gives it to the engine to run.

## 5. Real-World Use Cases

- **Choosing a runtime for a backend:** Node.js (most mature ecosystem), Deno (secure by default, built-in TypeScript), or Bun (fast startup, uses JSC).
- **Edge computing:** Cloudflare Workers run V8 *isolates* with a limited Web-like API set, so Node-specific modules may not work there.
- **Cross-platform libraries:** library authors avoid environment-specific APIs or detect them at runtime so the same package works in browsers and in Node.js.
- **Debugging performance:** knowing that V8 compiles hot code helps explain why the first run of a function can be slower than later runs.

## 6. Common Interview Follow-Up Questions

**Q: Is the event loop part of the JavaScript engine?**
A: No. The event loop is provided by the runtime (the browser, or Node.js through libuv). The engine executes code and manages the stack and heap.

**Q: Which engine does Node.js use?**
A: V8, the same engine as Chrome.

**Q: What is `globalThis`?**
A: A standard name (ES2020) for the global object in every environment, replacing environment-specific names like `window`, `global`, and `self`.

## 7. Common Mistakes and Best Practices

- **Mistake:** saying "V8 provides `setTimeout`". Timers are provided by the runtime.
- **Mistake:** assuming all Node.js modules work in every server runtime (for example, edge runtimes).
- **Best practice:** write the core logic of libraries with standard ECMAScript and isolate environment-specific code.
- **Best practice:** use `globalThis` instead of `window` or `global` in code meant to run everywhere.

## 8. Key Takeaways

- The engine (V8, SpiderMonkey, JSC) parses, executes, and manages memory for JavaScript.
- The runtime (browser, Node.js, Deno, Bun) adds APIs, the event loop, and callback queues.
- The same engine can power different runtimes with different APIs.
- `document` exists only in browsers; `fs` only in server runtimes; `globalThis` exists everywhere.

## References

- [V8 JavaScript engine documentation](https://v8.dev/docs)
- [MDN: JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [MDN: globalThis](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/globalThis)
- [Node.js: Introduction to Node.js](https://nodejs.org/en/learn/getting-started/introduction-to-nodejs)
