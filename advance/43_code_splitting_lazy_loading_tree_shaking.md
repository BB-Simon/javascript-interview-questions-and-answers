# Question 43: Code Splitting, Lazy Loading, and Tree Shaking

## 1. Interview Question

How do code splitting, lazy loading, and tree shaking reduce the JavaScript a user downloads and executes? Explain how bundlers split chunks at dynamic `import()` boundaries, what prevents tree shaking (side effects, CommonJS, barrel files), and how to choose split points and preloading strategies without hurting performance.

## 2. Short Interview Answer

JavaScript is the most expensive asset per byte: it must be **downloaded, parsed, compiled, and executed**, mostly on the main thread. Three techniques reduce that cost. **Tree shaking** (dead-code elimination) removes **exports that are never imported**; it relies on the **static structure of ES modules** (`import`/`export` are analyzable at build time) and on code being **free of side effects**, declared via `"sideEffects": false` in `package.json` or `/*#__PURE__*/` annotations. CommonJS (`require`, dynamic `module.exports`), top-level side effects, and some re-export patterns (**barrel files**) defeat it. **Code splitting** divides the bundle into **chunks**: the bundler creates a separate chunk at every **dynamic `import()`**, plus **shared vendor chunks** for dependencies used by multiple chunks. **Lazy loading** loads a chunk **only when needed**: on route navigation (route-based splitting), on interaction (open a modal, editor, or chart), or when visible (`IntersectionObserver`). Pitfalls: splitting too finely creates **request waterfalls**, and lazy-loading something needed immediately delays it. Mitigate with **`<link rel="modulepreload">`/prefetch** on intent (hover, idle time), keep the **critical path** in the initial bundle, and **measure** with bundle analyzers and Core Web Vitals.

## 3. Detailed Explanation

### From one bundle to chunks

```mermaid
flowchart TB
    SRC["Source modules"] --> BUNDLER["Bundler (Vite/Rollup, webpack, esbuild)"]
    BUNDLER --> TS["Tree shaking<br/>(drop unused exports)"]
    TS --> MAIN["main.js<br/>(app shell + home route)"]
    TS --> VENDOR["vendor.js<br/>(shared deps: react, router)"]
    TS --> C1["settings.[hash].js<br/>(import('./Settings'))"]
    TS --> C2["editor.[hash].js<br/>(import('./RichEditor'))"]
    TS --> C3["charts.[hash].js<br/>(import('chart.js'))"]

    MAIN -->|"loaded immediately"| U["User"]
    VENDOR -->|"loaded immediately (cached long-term)"| U
    C1 -.->|"on navigation"| U
    C2 -.->|"on click"| U
    C3 -.->|"when visible"| U

    classDef src fill:#e5e7eb,stroke:#374151,color:#000
    classDef tool fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef initial fill:#fde68a,stroke:#b45309,color:#000
    classDef lazy fill:#bbf7d0,stroke:#15803d,color:#000
    class SRC,U src
    class BUNDLER,TS tool
    class MAIN,VENDOR initial
    class C1,C2,C3 lazy
```

**Reading the diagram:** tree shaking removes unused code first; the bundler then emits an initial bundle (yellow) and lazy chunks (green) at each dynamic `import()`. Content-hashed filenames allow long-term caching: unchanged chunks stay cached across deployments.

### What breaks tree shaking

| Cause | Why | Fix |
|---|---|---|
| CommonJS (`require`, `module.exports = ...`) | Exports aren't statically analyzable | Use ESM builds (`"module"`/`"exports"` fields) |
| Side effects at module top level | Bundler must keep the module in case the effect matters | `"sideEffects": false` (or list files with effects) |
| Barrel files (`index.js` re-exporting everything) | May force evaluation/inclusion of many modules, especially with side effects or in dev servers | Import from specific paths; mark package side-effect-free |
| Namespace object passed dynamically (`utils[name]()`) | Bundler can't know which exports are used | Import specific named exports |
| Classes/objects with all methods | Methods on one object can't be shaken individually | Export standalone functions |

### Split point strategies

| Strategy | When it loads | Good for |
|---|---|---|
| Route-based | On navigation | Pages of an SPA |
| Interaction-based | On click/hover/focus | Modals, editors, emoji pickers |
| Visibility-based | When scrolled into view | Below-the-fold widgets, comments, maps |
| Idle-based | `requestIdleCallback` | Likely-next routes |
| Feature/permission-based | When enabled | Admin panels, A/B variants |

## 4. Code Examples

### Example 1: Tree-shakeable vs non-tree-shakeable library code

```javascript
// ❌ Hard to shake: one object holding everything, plus a top-level side effect
// utils-bad.js
// export default {
//   formatDate(d) { /* ... */ },
//   formatCurrency(n) { /* ... */ },
//   parseCsv(text) { /* ... huge ... */ },
// };
// window.__utilsLoaded = true; // side effect forces the module to be kept

// ✅ Tree-shakeable: named exports, no top-level side effects
// utils-good.js
export const formatDate = (date, locale = "en-US") =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);

export const formatCurrency = (amount, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);

export function parseCsv(text) {
  return text.trim().split("\n").map((line) => line.split(","));
}

// Consumer: only formatCurrency ends up in the production bundle
// import { formatCurrency } from "./utils-good.js";
console.log(formatCurrency(1234.5)); // "$1,234.50"
```

**Explanation:** bundlers mark exports that no module imports and remove them during minification. Default-exporting an object of functions prevents per-function elimination. Libraries like `lodash-es` and `date-fns` are designed with one export per function for this reason.

### Example 2: Package configuration for tree shaking

```javascript
// package.json of a library (shown as a JS object)
const packageJson = {
  name: "@acme/ui",
  type: "module",
  sideEffects: ["**/*.css"],          // all JS is side-effect free except CSS imports
  exports: {
    ".": { import: "./dist/index.js", require: "./dist/index.cjs" },
    "./button": "./dist/button.js",   // deep entry points avoid barrel costs
  },
};

// Marking a call as pure so it can be removed if the result is unused
export const theme = /*#__PURE__*/ createTheme({ primary: "#2563eb" });
function createTheme(tokens) {
  return Object.freeze({ ...tokens });
}

console.log(packageJson.sideEffects, theme.primary); // ['**/*.css'] "#2563eb"
```

**Explanation:** `sideEffects` tells the bundler it can skip entire modules whose exports are unused. Listing CSS keeps global stylesheet imports. `/*#__PURE__*/` tells minifiers a call has no side effects, so unused results (like an unused `theme`) can be dropped.

### Example 3: Lazy loading on interaction with preloading on intent

```javascript
let editorModulePromise = null;
const loadEditor = () => (editorModulePromise ??= import("./RichEditor.js")); // cached: loads once

function setupEditorButton(button, mountPoint) {
  // Prefetch when the user shows intent (hover/focus), before they click
  const prefetch = () => loadEditor().catch(() => {}); // ignore here; handled on click
  button.addEventListener("pointerenter", prefetch, { once: true });
  button.addEventListener("focus", prefetch, { once: true });

  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Loading editor…";
    try {
      const { mountEditor } = await loadEditor();
      mountEditor(mountPoint);
      button.hidden = true;
    } catch (error) {
      editorModulePromise = null; // allow retry (e.g. after a network error or new deploy)
      button.disabled = false;
      button.textContent = "Retry loading editor";
      console.error("Editor chunk failed to load", error);
    }
  });
}
```

**Explanation:** the large editor isn't in the initial bundle. Starting the download on hover hides most of the latency. Handling load failures matters in production: after a deployment, old chunk filenames may return 404 for users with a stale page.

### Example 4: Route-based splitting in React

```jsx
import { lazy, Suspense } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

const Dashboard = lazy(() => import("./routes/Dashboard.jsx"));
const Settings = lazy(() => import("./routes/Settings.jsx"));
const AdminPanel = lazy(() => import(/* webpackChunkName: "admin" */ "./routes/AdminPanel.jsx"));

const withSuspense = (element) => <Suspense fallback={<p>Loading…</p>}>{element}</Suspense>;

const router = createBrowserRouter([
  { path: "/", element: withSuspense(<Dashboard />) },
  { path: "/settings", element: withSuspense(<Settings />) },
  { path: "/admin", element: withSuspense(<AdminPanel />) },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
```

**Explanation:** each route becomes its own chunk, downloaded on first navigation. Frameworks like Next.js, Remix, and SvelteKit split by route automatically. To avoid a waterfall (route chunk → then its data → then nested chunks), routers support loaders that fetch code and data in parallel. (This block uses JSX, so it needs a JSX-aware build step.)

### Example 5: Visibility-based loading and analyzing the bundle

```javascript
function lazyMountWhenVisible(element, loader, { rootMargin = "200px" } = {}) {
  const observer = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const { mount } = await loader();
      mount(element);
    },
    { rootMargin } // start loading a bit before it becomes visible
  );
  observer.observe(element);
  return () => observer.disconnect();
}

// lazyMountWhenVisible(document.querySelector("#comments"), () => import("./comments.js"));
// lazyMountWhenVisible(document.querySelector("#map"), () => import("./map-widget.js"));

// Build-time analysis (commands):
//   npx vite-bundle-visualizer
//   npx webpack-bundle-analyzer dist/stats.json
//   npx source-map-explorer dist/assets/*.js
```

**Explanation:** below-the-fold widgets (comments, maps, charts) load only when the user scrolls near them. Bundle analyzers show what is in each chunk, revealing accidental inclusions like a whole icon library or duplicated dependencies.

## 5. Real-World Use Cases

- **SPAs:** route-based chunks; admin features loaded only for admins.
- **E-commerce:** lazy-loading reviews, recommendations, and 3D viewers.
- **Dashboards:** loading charting libraries only when a chart is displayed.
- **Design systems:** per-component entry points and side-effect-free packages.
- **Internationalization:** loading only the active locale's messages via `import(`./locales/${lang}.js`)`.

## 6. Common Interview Follow-Up Questions

**Q: Why does tree shaking require ES modules?**
A: ESM imports/exports are static, so bundlers can determine usage at build time; CommonJS can be dynamic.

**Q: Can code splitting hurt performance?**
A: Yes. Too many small chunks add requests and waterfalls; lazy-loading critical content delays rendering.

**Q: What is a vendor chunk?**
A: A chunk with third-party dependencies shared across entry points, cached separately because it changes less often.

**Q: What's the difference between preload and prefetch?**
A: `preload`/`modulepreload` fetch resources needed for the current page with high priority; `prefetch` fetches likely-future resources with low priority.

## 7. Common Mistakes and Best Practices

- **Mistake:** importing entire libraries (`import _ from "lodash"`) for one function.
- **Mistake:** barrel files that pull in unrelated modules.
- **Mistake:** lazy-loading above-the-fold content.
- **Mistake:** not handling chunk-load failures after deployments.
- **Best practice:** split by route and heavy features; preload on intent.
- **Best practice:** set performance budgets and check bundle size in CI.

## 8. Key Takeaways

- JavaScript cost = download + parse + compile + execute; ship less of it.
- Tree shaking removes unused ESM exports when code is side-effect free.
- Dynamic `import()` creates split points for lazy-loaded chunks.
- Choose split points by route, interaction, visibility, and likelihood of use.
- Measure with bundle analyzers and Web Vitals; avoid waterfalls.

## References

- [web.dev: Reduce JavaScript payloads with code splitting](https://web.dev/articles/reduce-javascript-payloads-with-code-splitting)
- [webpack: Tree Shaking](https://webpack.js.org/guides/tree-shaking/)
- [Rollup: Tree-shaking](https://rollupjs.org/introduction/#tree-shaking)
- [React: lazy](https://react.dev/reference/react/lazy)
- [MDN: rel=modulepreload](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/rel/modulepreload)
