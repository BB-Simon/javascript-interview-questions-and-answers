# Question 47: Dynamic Imports

## 1. Interview Question

What is dynamic `import()`, how does it differ from static `import`, and how is it used for code splitting and lazy loading?

## 2. Short Interview Answer

Dynamic **`import(specifier)`** is a function-like expression that **loads a module at runtime** and returns a **promise** that resolves to the module's **namespace object** (all its exports, with the default under `.default`). Unlike static `import`, it can be used **anywhere** (inside functions, conditions, event handlers), the specifier can be **computed**, and it works in both ES modules and CommonJS. Its main use is **lazy loading**: bundlers like Vite, webpack, and Rollup turn each dynamic import into a **separate chunk** that is downloaded only when needed, reducing the initial bundle size and improving page load. Common uses include route-based code splitting, loading heavy libraries on demand (charts, editors, PDF tools), feature flags, locale files, and polyfills. Trade-offs: the first use has a network delay, so add loading states, error handling for failed chunk downloads, and optionally prefetching.

## 3. Detailed Explanation

### Static vs dynamic import

| | Static `import` | Dynamic `import()` |
|---|---|---|
| Position | Top level only | Anywhere |
| Specifier | String literal | Any expression (bundlers need it partially static) |
| Timing | Before the module runs | When the expression executes |
| Result | Bindings | Promise of a namespace object |
| Bundling | Included in the same chunk | Split into a separate chunk |
| Works in CommonJS | ❌ | ✅ |

### Lazy loading flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant App as main bundle (small)
    participant N as Network
    participant Chunk as chart-chunk.js

    U->>App: Opens the page (fast: no chart code)
    U->>App: Clicks "Show report"
    App->>App: show loading spinner
    App->>N: import("./chart.js")
    N->>Chunk: download + evaluate (first time only)
    Chunk-->>App: module namespace { renderChart, default }
    App->>U: render chart
    U->>App: Clicks again later
    App->>App: import() resolves from module cache (no download)
```

**Reading the diagram:** the initial bundle omits the chart code. The chunk is fetched on first use and cached; later calls resolve immediately from the module map.

### Bundler notes

- Fully dynamic paths (`import(userInput)`) cannot be bundled. Patterns like ``import(`./locales/${lang}.js`)`` work because the bundler creates a chunk for every file matching the pattern.
- Magic comments (webpack) or `/* @vite-ignore */` control naming and behavior.
- Frameworks wrap dynamic imports: `React.lazy(() => import("./Page"))`, Vue's `defineAsyncComponent`, Next.js `dynamic()`.

## 4. Code Examples

### Example 1: Basic usage and the namespace object

```javascript
const pathModule = await import("node:path");
console.log(typeof pathModule.join);              // "function"
console.log(pathModule.join("a", "b"));           // "a/b" (or "a\\b" on Windows)

const { default: assert } = await import("node:assert");
console.log(typeof assert);                       // "function"
```

**Explanation:** the promise resolves to the module namespace. Named exports are properties; the default export is in `.default`, which is easy to forget when destructuring.

### Example 2: Loading a heavy feature on demand

```javascript
// main.js
const button = document.querySelector("#export-pdf");

button.addEventListener("click", async () => {
  button.disabled = true;
  button.textContent = "Preparing…";
  try {
    const { exportToPdf } = await import("./pdf-export.js"); // separate chunk
    await exportToPdf(document.querySelector("#report"));
  } catch (error) {
    console.error("Could not load the PDF exporter", error);
    alertUser("Export failed. Check your connection and try again.");
  } finally {
    button.disabled = false;
    button.textContent = "Export PDF";
  }
});

function alertUser(message) {
  document.querySelector("#status").textContent = message;
}
```

**Explanation:** users who never export pay nothing for the PDF library. A loading state and error handling are required because chunk downloads can be slow or fail (for example, after a deployment removed old chunk files).

### Example 3: Route-based code splitting

```javascript
const routes = {
  "/": () => import("./pages/home.js"),
  "/settings": () => import("./pages/settings.js"),
  "/reports": () => import("./pages/reports.js"),
};

async function navigate(path) {
  const loadPage = routes[path] ?? (() => import("./pages/not-found.js"));
  const page = await loadPage();
  page.default.render(document.querySelector("#app"));
}

// window.addEventListener("popstate", () => navigate(location.pathname));
```

**Explanation:** each page becomes its own chunk. Wrapping imports in functions (instead of calling them up front) is what keeps them lazy. React's `lazy(() => import("./Settings"))` uses the same pattern.

### Example 4: Loading a locale with a template path

```javascript
const SUPPORTED = new Set(["en", "fr", "de"]);

async function loadMessages(lang) {
  const safeLang = SUPPORTED.has(lang) ? lang : "en"; // never import arbitrary input
  const module = await import(`./locales/${safeLang}.js`);
  return module.default;
}

// const messages = await loadMessages(navigator.language.slice(0, 2));
```

**Explanation:** the allow-list prevents requests for unexpected paths and keeps the bundler's set of chunks predictable.

### Example 5: Preloading to hide latency

```javascript
const loadEditor = () => import("./rich-text-editor.js");

const editorButton = document.querySelector("#edit");
// Start downloading when the user shows intent (hover/focus), before the click
editorButton.addEventListener("pointerenter", loadEditor, { once: true });
editorButton.addEventListener("focus", loadEditor, { once: true });

editorButton.addEventListener("click", async () => {
  const { openEditor } = await loadEditor(); // likely already loaded
  openEditor();
});
```

**Explanation:** calling `import()` multiple times for the same module returns the same cached module, so preloading on hover is free if the user never clicks again. Bundlers also support `<link rel="modulepreload">` and prefetch hints.

## 5. Real-World Use Cases

- **SPAs:** route-level splitting with `React.lazy`, Vue Router lazy routes, Angular `loadComponent`.
- **Heavy libraries:** charts, maps, Markdown/rich text editors, syntax highlighting.
- **Internationalization:** loading only the user's language.
- **Feature flags and A/B tests:** loading variant code only for some users.
- **Node.js:** loading plugins by name, or loading ESM from CommonJS.

## 6. Common Interview Follow-Up Questions

**Q: What does `import()` return?**
A: A promise resolving to the module namespace object.

**Q: Is `import()` a function?**
A: It looks like one, but it is special syntax; you cannot assign it to a variable or call it with `apply`.

**Q: How does dynamic import help performance?**
A: Less JavaScript is downloaded, parsed, and executed on initial load, improving metrics such as LCP and INP.

**Q: Can over-splitting hurt?**
A: Yes. Too many tiny chunks add request overhead and request waterfalls. Split at meaningful boundaries (routes, large features).

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting `.default` for default exports.
- **Mistake:** no loading or error handling for chunk loads.
- **Mistake:** importing fully user-controlled paths.
- **Mistake:** dynamically importing modules that are needed immediately anyway.
- **Best practice:** split by routes and heavy, rarely used features.
- **Best practice:** preload on user intent and measure bundle sizes.

## 8. Key Takeaways

- `import()` loads modules at runtime and returns a promise of the namespace.
- It enables code splitting: bundlers create separate chunks.
- Use it for routes, heavy features, locales, and conditional code.
- Handle loading states and chunk-load errors.
- Modules are cached; repeated `import()` calls are cheap.

## References

- [MDN: import()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import)
- [JavaScript.info: Dynamic imports](https://javascript.info/modules-dynamic-imports)
- [web.dev: Reduce JavaScript payloads with code splitting](https://web.dev/articles/reduce-javascript-payloads-with-code-splitting)
- [React: lazy](https://react.dev/reference/react/lazy)
- [v8.dev: Dynamic import()](https://v8.dev/features/dynamic-import)
