# Question 46: CommonJS vs ES Modules

## 1. Interview Question

What are the differences between CommonJS (`require`/`module.exports`) and ES modules (`import`/`export`)? How does Node.js decide which system a file uses, and how do they interoperate?

## 2. Short Interview Answer

**CommonJS (CJS)** is Node.js's original module system: modules are loaded with **`require()`**, a regular function that loads **synchronously at runtime**, can be called anywhere (even conditionally), and returns **a copy of the value** of `module.exports` at that moment. **ES modules (ESM)** are the language standard: `import`/`export` are **static declarations** analyzed **before** the code runs, loading can be **asynchronous**, imports are **live bindings**, top-level `await` is allowed, and they work natively in browsers. Node.js decides per file: `.mjs` is ESM, `.cjs` is CJS, and `.js` follows the nearest `package.json` `"type"` field (`"module"` → ESM, otherwise CJS). ESM can `import` CJS modules (getting `module.exports` as the default export). CJS can load ESM with dynamic `import()`, and newer Node.js versions (22.12+/20.19+) also support `require()` of synchronous ESM. ESM lacks `__dirname`, `__filename`, and `require`; use `import.meta.dirname`/`import.meta.filename` (Node 20.11+) or `import.meta.url`. New projects should generally use ESM.

## 3. Detailed Explanation

### Comparison

| | CommonJS | ES Modules |
|---|---|---|
| Syntax | `require()`, `module.exports`, `exports.x` | `import`, `export` |
| Standard | Node.js convention | ECMAScript standard |
| Loading | Synchronous, at runtime | Static parse, then link, then evaluate (can be async) |
| Placement | Anywhere, conditional | Top level only (`import()` for dynamic) |
| Exported values | Copy of `module.exports` value at require time | Live bindings |
| Top-level `await` | ❌ | ✅ |
| `this` at top level | `module.exports` | `undefined` |
| Strict mode | Opt-in | Always |
| `__dirname` / `__filename` | ✅ | ❌ (`import.meta.dirname` / `import.meta.url`) |
| File extension in imports | Optional | Required for relative paths in Node.js |
| Browser support | ❌ (needs bundler) | ✅ native |
| Tree shaking | Hard | Easy |

### How Node.js chooses

```mermaid
flowchart TD
    F["File to load"] --> E{"Extension?"}
    E -->|".mjs"| ESM["ES module"]
    E -->|".cjs"| CJS["CommonJS"]
    E -->|".js"| P{"Nearest package.json<br/>has type: module?"}
    P -->|"yes"| ESM
    P -->|"no / missing"| CJS

    classDef q fill:#fde68a,stroke:#b45309,color:#000
    classDef esm fill:#bbf7d0,stroke:#15803d,color:#000
    classDef cjs fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class E,P q
    class ESM esm
    class CJS cjs
    class F q
```

**Reading the diagram:** the file extension wins first; for `.js`, the closest `package.json` decides. (Recent Node.js versions can also detect ESM syntax in ambiguous `.js` files, but being explicit is better.)

### Loading phases in ESM

1. **Construction:** find, fetch, and parse all modules in the graph (imports are known without running code).
2. **Instantiation (linking):** create bindings between exports and imports.
3. **Evaluation:** run module code, dependencies first.

CommonJS does all of this at once, module by module, as `require` calls execute.

## 4. Code Examples

### Example 1: The same module in both systems

```javascript
// math.cjs (CommonJS)
function add(a, b) {
  return a + b;
}
module.exports = { add, PI: 3.14159 };
```

```javascript
// app.cjs
const { add, PI } = require("./math.cjs");
console.log(add(2, 3), PI); // 5 3.14159
```

```javascript
// math.mjs (ES module)
export function add(a, b) {
  return a + b;
}
export const PI = 3.14159;
```

```javascript
// app.mjs
import { add, PI } from "./math.mjs";
console.log(add(2, 3), PI); // 5 3.14159
```

**Explanation:** the result is the same, but the ESM version can be statically analyzed (unused exports can be removed by bundlers) and runs in browsers.

### Example 2: Value copy vs live binding

```javascript
// counter.cjs
let count = 0;
module.exports = { count, increment: () => { count += 1; } };

// main.cjs
const counter = require("./counter.cjs");
counter.increment();
console.log(counter.count); // 0 (the exported object holds a copy of the number)
```

**Explanation:** `module.exports.count` was set to the value `0` when the module ran; later changes to the local `count` are invisible. With ESM (`export let count`), the importer would see `1`. In CJS, expose a getter (`get count() { return count; }`) to read the current value.

### Example 3: `__dirname` in ES modules

```javascript
// ESM (Node.js 20.11+)
import { join } from "node:path";

const configPath = join(import.meta.dirname, "config.json");
console.log(configPath.endsWith("config.json")); // true

// Older Node.js versions:
// import { fileURLToPath } from "node:url";
// const __dirname = dirname(fileURLToPath(import.meta.url));
```

**Explanation:** ESM does not define `__dirname`, `__filename`, `require`, `module`, or `exports`. `import.meta` provides module-specific metadata instead.

### Example 4: Interoperability

```javascript
// ESM importing a CommonJS package: module.exports becomes the default export
import express from "express";      // CJS package
import { readFile } from "node:fs/promises";

// Named imports from CJS work only when Node can detect them statically:
// import { Router } from "express"; // works for many packages, but not guaranteed

// CommonJS loading an ES module:
// const { add } = await import("./math.mjs");      // always works (async)
// const { add } = require("./math.mjs");           // Node 22.12+/20.19+, if the ESM has no top-level await

// Using require inside ESM when necessary:
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const legacyConfig = require("./legacy-config.cjs");
```

**Explanation:** ESM can always import CJS (as a default export). CJS loading ESM has historically required dynamic `import()` because ESM loading can be asynchronous; newer Node versions allow `require(esm)` for synchronous module graphs. `createRequire` lets ESM load CJS-only files like JSON configs.

### Example 5: Conditional loading

```javascript
// CommonJS: require anywhere
// const logger = process.env.NODE_ENV === "production"
//   ? require("./prod-logger.cjs")
//   : require("./dev-logger.cjs");

// ESM: static imports cannot be conditional; use dynamic import()
const loggerModule = process.env.NODE_ENV === "production"
  ? await import("node:console")
  : await import("node:console");
console.log(typeof loggerModule.Console); // "function"
```

**Explanation:** static `import` must be at the top level with a string literal. Dynamic `import()` returns a promise and can be used conditionally; with top-level `await`, it reads naturally. (The example imports the same built-in module twice just to remain runnable.)

## 5. Real-World Use Cases

- **New Node.js projects:** `"type": "module"` in `package.json`.
- **Library publishing:** dual packages using the `"exports"` field with `"import"` and `"require"` conditions.
- **Migrating legacy code:** converting CJS gradually, using `.cjs` files for scripts that must stay CommonJS.
- **Tooling:** some config files still require CJS (`.cjs`), depending on the tool.

## 6. Common Interview Follow-Up Questions

**Q: Why is ESM tree-shakable and CJS not?**
A: ESM imports/exports are static. `require` is a runtime call and `module.exports` can be modified dynamically.

**Q: Can you use `require` in an ES module?**
A: Not directly; use `createRequire(import.meta.url)`.

**Q: What does `"type": "module"` do?**
A: It makes `.js` files in that package scope be treated as ES modules.

**Q: What is the dual package hazard?**
A: When a package ships both CJS and ESM builds, an application may load both copies, creating two separate instances (for example, two singletons or failing `instanceof` checks).

## 7. Common Mistakes and Best Practices

- **Mistake:** mixing `require` and `import` in the same file.
- **Mistake:** omitting file extensions in ESM relative imports in Node.js.
- **Mistake:** using `__dirname` in ESM.
- **Mistake:** expecting live updates from CJS exported primitives.
- **Best practice:** use ESM for new code; be explicit with `.mjs`/`.cjs` or `"type"`.
- **Best practice:** use the `"exports"` field when publishing packages.

## 8. Key Takeaways

- CJS: `require`, synchronous, runtime, value copies.
- ESM: `import`/`export`, static, live bindings, top-level `await`, browser-native.
- Node.js uses the extension or `package.json` `"type"` to choose.
- ESM can import CJS; CJS loads ESM with `import()` (or `require` in newer Node).
- Prefer ESM for new projects.

## References

- [Node.js: Modules: ECMAScript modules](https://nodejs.org/api/esm.html)
- [Node.js: Modules: CommonJS modules](https://nodejs.org/api/modules.html)
- [Node.js: Packages ("type" and "exports")](https://nodejs.org/api/packages.html)
- [MDN: JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [Mozilla Hacks: ES modules: A cartoon deep-dive](https://hacks.mozilla.org/2018/03/es-modules-a-cartoon-deep-dive/)
