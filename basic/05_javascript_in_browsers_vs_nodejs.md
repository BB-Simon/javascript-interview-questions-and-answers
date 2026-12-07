# Question 05: JavaScript in Browsers vs Node.js

## 1. Interview Question

What are the main differences between running JavaScript in a browser and running it in Node.js?

## 2. Short Interview Answer

Both use the same core language (ECMAScript), and Chrome and Node.js even share the same V8 engine. The differences come from the **environment**. Browsers provide the DOM, `window`, user events, `fetch`, and `localStorage`, and they run code in a security **sandbox** that cannot freely access the user's files. Node.js has no DOM. Instead it provides server-side APIs for the file system, networking, processes, and environment variables. Node.js supports both CommonJS (`require`) and ES modules, while browsers use ES modules (`<script type="module">`). The global object is `window` in browsers and `global` in Node.js, and `globalThis` works in both.

## 3. Detailed Explanation

### Comparison table

| Topic | Browser | Node.js |
|---|---|---|
| Main purpose | User interfaces, interactivity | Servers, CLIs, tooling, scripts |
| Engine | V8, SpiderMonkey, or JavaScriptCore | V8 |
| Global object | `window` (`globalThis`) | `global` (`globalThis`) |
| DOM (`document`) | Yes | No |
| File system access | No (only via user-selected files and special APIs) | Yes (`node:fs`) |
| Network | `fetch`, `WebSocket` (limited by CORS) | `fetch`, `node:http`, `node:net` (no CORS restrictions) |
| Modules | ES modules | CommonJS and ES modules |
| Security model | Sandboxed; same-origin policy | Full access to the machine the process runs on |
| Environment variables | No | `process.env` |
| Who controls the version | The user's browser | You (the developer or operator) |

### Who controls the runtime version

This is an important practical difference:

- In the **browser**, your code runs on whatever browser the user has. You must care about compatibility, transpilation, and polyfills.
- In **Node.js**, you choose and install the version on your server, so you know exactly which features are available.

### Security model

- The browser runs untrusted code from any website, so it isolates pages from each other and from the operating system. A web page cannot read `C:\Users` or `/etc/passwd`.
- Node.js runs code you chose to run, with the same permissions as the user who started the process. It can read and delete files, open network ports, and start other programs. This is why installing untrusted npm packages is a security risk.

### Event loop differences (simple view)

Both have an event loop, but:

- The browser event loop also coordinates **rendering** (painting the screen) and user input.
- Node.js's event loop is implemented by a C library called **libuv** and has distinct phases (timers, I/O callbacks, `setImmediate`, and so on). Node also offers `process.nextTick` and `setImmediate`, which browsers do not have.

You will learn these details in the advanced section.

## 4. Code Examples

### Example 1: Writing code that works in both environments

```javascript
function getEnvironmentName() {
  if (typeof window !== "undefined" && typeof window.document !== "undefined") {
    return "browser";
  }
  if (typeof process !== "undefined" && process.versions?.node) {
    return "node";
  }
  return "unknown";
}

console.log(getEnvironmentName());
```

**Explanation**

- `typeof window !== "undefined"` safely checks whether `window` exists. Using `typeof` avoids a `ReferenceError` in environments where `window` is not declared.
- `process.versions?.node` exists in Node.js and contains the Node version string. Optional chaining (`?.`) prevents an error if `versions` is missing.

**Expected output:** `"node"` when run with Node.js, `"browser"` in a browser console.

### Example 2: The same task in each environment (saving data)

```javascript
// Browser: store data in localStorage (strings only)
const settings = { theme: "dark", fontSize: 14 };
localStorage.setItem("settings", JSON.stringify(settings));

const saved = JSON.parse(localStorage.getItem("settings"));
console.log(saved.theme); // "dark"
```

```javascript
// Node.js (ES module): store data in a file
import { writeFile, readFile } from "node:fs/promises";

const settings = { theme: "dark", fontSize: 14 };
await writeFile("settings.json", JSON.stringify(settings, null, 2), "utf8");

const saved = JSON.parse(await readFile("settings.json", "utf8"));
console.log(saved.theme); // "dark"
```

**Explanation**

- The browser cannot write arbitrary files, so it uses `localStorage`, a small key-value store limited to strings (which is why we use `JSON.stringify` and `JSON.parse`).
- Node.js can write real files with `fs/promises`. `JSON.stringify(settings, null, 2)` formats the JSON with 2-space indentation.
- Both print `"dark"`.

### Example 3: Module systems

```javascript
// CommonJS (Node.js, traditional): math.cjs
function add(a, b) {
  return a + b;
}
module.exports = { add };

// usage in another CommonJS file:
// const { add } = require("./math.cjs");
```

```javascript
// ES modules (browsers and modern Node.js): math.mjs
export function add(a, b) {
  return a + b;
}

// usage:
// import { add } from "./math.mjs";
```

**Explanation:** CommonJS uses `require` and `module.exports` and loads modules synchronously. ES modules use `import`/`export`, which is the standard for both browsers and modern Node.js. In Node.js, a file is treated as an ES module if it ends in `.mjs` or if the nearest `package.json` has `"type": "module"`.

**Common mistake:** using `require` in a browser script. Browsers do not provide `require` unless a bundler converts it.

## 5. Real-World Use Cases

- **Full-stack SaaS applications:** share validation logic (for example, a function that validates email format) between the React frontend and the Node.js API.
- **Server-side rendering (SSR):** frameworks like Next.js run the same components in Node.js to produce HTML, then in the browser to make it interactive. Code that touches `window` must only run on the client.
- **CLI tools:** tools like ESLint and Prettier are Node.js programs because they need file system access.
- **Testing:** Jest and Vitest can simulate a browser in Node.js with `jsdom`, which is why tests sometimes behave differently from real browsers.

## 6. Common Interview Follow-Up Questions

**Q: Why do I get "window is not defined" in a Next.js app?**
A: The code ran on the server (Node.js) during server-side rendering, where `window` does not exist. Access browser-only APIs inside client-only code paths, such as effects that run after the component mounts.

**Q: Does CORS apply to Node.js?**
A: No. CORS is a browser security mechanism. A Node.js server can request any URL, though the remote server may still require authentication.

**Q: What is `process.nextTick`?**
A: A Node.js-only function that schedules a callback to run right after the current operation, before promise callbacks and before the event loop continues.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming code that works in Node.js works in the browser (or vice versa).
- **Mistake:** storing secrets (API keys) in frontend code. Anything sent to the browser can be read by users.
- **Best practice:** keep shared code free of environment-specific APIs, and isolate those APIs in separate modules.
- **Best practice:** prefer ES modules for new code in both environments.

## 8. Key Takeaways

- Same language, different environments and APIs.
- Browsers: DOM, user events, sandboxed security, version controlled by the user.
- Node.js: file system, network servers, process access, version controlled by you.
- `globalThis` works everywhere; `window` and `global` are environment-specific.
- Never put secrets in browser code.

## References

- [Node.js: Differences between Node.js and the Browser](https://nodejs.org/en/learn/getting-started/differences-between-nodejs-and-the-browser)
- [Node.js: ECMAScript modules](https://nodejs.org/api/esm.html)
- [MDN: Window](https://developer.mozilla.org/en-US/docs/Web/API/Window)
- [MDN: globalThis](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/globalThis)
