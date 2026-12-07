# Question 01: What Is JavaScript?

## 1. Interview Question

What is JavaScript, what kind of language is it, and where is it used today?

## 2. Short Interview Answer

JavaScript is a high-level, dynamically typed, interpreted (just-in-time compiled) programming language. It was created to make web pages interactive, and today it runs in every web browser, on servers through Node.js, Deno, and Bun, in mobile and desktop apps, and in many other environments. It is multi-paradigm: you can write procedural, object-oriented (prototype-based), and functional code. JavaScript is single-threaded and uses an event loop to handle asynchronous work, such as network requests and timers, without blocking.

## 3. Detailed Explanation

### A short history

- **1995**: Brendan Eich created JavaScript at Netscape in about ten days. The goal was a simple scripting language for the browser.
- **1997**: The language was standardized as **ECMAScript** by Ecma International, so that different browsers could implement the same language.
- **2009**: Node.js brought JavaScript to the server.
- **2015**: ECMAScript 2015 (often called **ES6**) added `let`, `const`, arrow functions, classes, modules, promises, and much more. Since then a new version is released every year (ES2016, ES2017, ...).

### Key characteristics, explained simply

| Characteristic | What it means |
|---|---|
| **High-level** | You do not manage memory or CPU registers directly. The engine does that for you. |
| **Dynamically typed** | Variables do not have fixed types. A variable can hold a number now and a string later. Types are checked while the program runs, not before. |
| **Interpreted / JIT-compiled** | You do not compile JavaScript yourself. The engine (for example, V8 in Chrome and Node.js) reads your code, turns it into bytecode, and compiles the frequently used parts into fast machine code while the program runs. |
| **Multi-paradigm** | Supports procedural code, object-oriented code (using prototypes and classes), and functional code (functions are values). |
| **First-class functions** | Functions can be stored in variables, passed as arguments, and returned from other functions. |
| **Single-threaded with an event loop** | Your JavaScript code runs on one main thread, one statement at a time. Slow operations (network, timers, file reading) are handed to the environment, and their results come back later through callbacks or promises. |
| **Garbage collected** | Memory that is no longer reachable is freed automatically. |

### Language vs. environment

An important beginner concept: **JavaScript the language** is separate from **the environment it runs in**.

- The language gives you variables, functions, objects, arrays, promises, and so on.
- The **environment** (browser or Node.js) gives you extra tools called APIs. Browsers provide `document`, `window`, and `fetch`. Node.js provides `fs` (file system), `http`, and `process`.

So `document.querySelector()` is not part of JavaScript itself. It is a browser API that JavaScript can call.

### Why it matters

JavaScript is the only programming language that runs natively in all web browsers. That makes it essential for frontend development. Because Node.js lets the same language run on the server, a team can use one language across the entire stack (frontend, backend, tooling, and tests).

## 4. Code Examples

### Example 1: Dynamic typing and first-class functions

```javascript
let value = 42;          // value holds a number
console.log(typeof value); // "number"

value = "forty-two";     // now value holds a string
console.log(typeof value); // "string"

// Functions are values: they can be stored in variables
const greet = (name) => `Hello, ${name}!`;

// ...and passed to other functions
const names = ["Ada", "Linus"];
const greetings = names.map(greet);

console.log(greetings); // ["Hello, Ada!", "Hello, Linus!"]
```

**What the code does**

1. `let value = 42;` creates a variable holding a number.
2. `typeof value` returns the type of the value currently stored, `"number"`.
3. Reassigning `value` to a string is allowed because JavaScript is dynamically typed. The variable has no fixed type; only the value has a type.
4. `greet` is an arrow function stored in a constant.
5. `names.map(greet)` passes the function itself (not its result) to `map`, which calls it once for each item.

**Expected output**

```text
number
string
[ 'Hello, Ada!', 'Hello, Linus!' ]
```

**Why JavaScript behaves this way:** types belong to values, not to variables, and functions are ordinary values.

**Common mistake:** writing `names.map(greet())`. That calls `greet` immediately with no argument and passes its result (a string) to `map`, which then throws a `TypeError` because a string is not a function.

### Example 2: Asynchronous, non-blocking behavior

```javascript
console.log("1. Start");

setTimeout(() => {
  console.log("3. Timer finished");
}, 0);

console.log("2. End");
```

**What the code does**

1. Logs `"1. Start"`.
2. `setTimeout` asks the environment to run the callback after at least 0 milliseconds. JavaScript does **not** wait. It continues immediately.
3. Logs `"2. End"`.
4. Only after the current code has finished does the event loop run the timer callback.

**Expected output**

```text
1. Start
2. End
3. Timer finished
```

**Why:** even a 0 ms timer callback is placed in a queue. The queue is only processed once the currently running code finishes. This is how JavaScript stays responsive while being single-threaded.

## 5. Real-World Use Cases

- **Frontend applications:** interactive UIs with frameworks like React, Vue, Angular, and Svelte, or with plain DOM APIs.
- **Backend applications:** REST and GraphQL APIs with Node.js (Express, Fastify, NestJS).
- **SaaS products:** the same language and shared validation code on both client and server.
- **Tooling:** bundlers (webpack, Vite), linters (ESLint), test runners (Jest, Vitest).
- **Mobile and desktop:** React Native for mobile apps, Electron for desktop apps such as VS Code.
- **Serverless:** functions running on AWS Lambda, Cloudflare Workers, or Vercel.

## 6. Common Interview Follow-Up Questions

**Q: Is JavaScript the same as Java?**
A: No. They are unrelated languages with different type systems, runtimes, and design goals. The name was a marketing decision in 1995.

**Q: Is JavaScript interpreted or compiled?**
A: Both, in a sense. Modern engines parse the code, run it in an interpreter (as bytecode), and compile frequently used ("hot") functions to optimized machine code using just-in-time (JIT) compilation.

**Q: If JavaScript is single-threaded, how can it handle many network requests at once?**
A: The environment (browser or Node.js) does the waiting in the background. JavaScript only runs the callback when the result is ready, using the event loop.

**Q: What is TypeScript's relationship to JavaScript?**
A: TypeScript is a superset of JavaScript that adds static types. It compiles down to plain JavaScript before running.

## 7. Common Mistakes and Best Practices

- **Mistake:** thinking browser APIs like `document` or `alert` are part of the JavaScript language. They are provided by the environment.
- **Mistake:** believing "single-threaded" means "slow" or "cannot do concurrent work". JavaScript handles I/O concurrency very well through the event loop.
- **Mistake:** confusing JavaScript with Java.
- **Best practice:** learn the language fundamentals (types, functions, objects, scope) before frameworks. Frameworks change; the language fundamentals stay the same.
- **Best practice:** write modern JavaScript (ES2015+). Use `const` and `let`, arrow functions, modules, and `async`/`await`.

## 8. Key Takeaways

- JavaScript is a high-level, dynamically typed, multi-paradigm language with first-class functions.
- The language is standardized as ECMAScript. Browsers and Node.js are environments that add their own APIs.
- Engines like V8 use JIT compilation to run JavaScript quickly.
- JavaScript runs your code on a single thread and uses an event loop for non-blocking asynchronous work.
- It is used across the whole stack: frontend, backend, tooling, mobile, and desktop.

## References

- [MDN: What is JavaScript?](https://developer.mozilla.org/en-US/docs/Learn/JavaScript/First_steps/What_is_JavaScript)
- [MDN: JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
- [JavaScript.info: An Introduction to JavaScript](https://javascript.info/intro)
