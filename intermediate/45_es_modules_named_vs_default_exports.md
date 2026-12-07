# Question 45: ES Modules: Named vs Default Exports

## 1. Interview Question

How do ES modules work? What is the difference between named and default exports, what are live bindings, and which export style should you prefer?

## 2. Short Interview Answer

ES modules (ESM) are JavaScript's standard module system: each file has its **own scope**, runs in **strict mode**, and shares values only through `export` and `import`. **Named exports** (`export const x`, `export function f`) can be many per module and must be imported **by their exact name** (`import { f } from "./m.js"`, optionally renamed with `as`). A **default export** (`export default ...`) is one per module and can be imported under **any name** (`import anything from "./m.js"`). Imports are **live bindings**, not copies: if the exporting module changes an exported `let`, importers see the new value, but importers cannot reassign imports. Module structure is **static** (imports at the top level, string specifiers), which enables **tree shaking** and early error detection. Many teams **prefer named exports** for consistent names, better refactoring and autocomplete, and clearer tree shaking; default exports are common for "one main thing" files like React components or framework-required config files.

## 3. Detailed Explanation

### Syntax overview

| Export | Import |
|---|---|
| `export const PI = 3.14;` | `import { PI } from "./math.js";` |
| `export function add() {}` | `import { add as sum } from "./math.js";` |
| `export { a, b as c };` | `import { a, c } from "./m.js";` |
| `export default class User {}` | `import User from "./user.js";` |
| Both kinds | `import User, { validate } from "./user.js";` |
| Namespace | `import * as math from "./math.js";` |
| Re-export | `export { add } from "./math.js";` / `export * from "./math.js";` |
| Side-effect only | `import "./polyfills.js";` |

### Module characteristics

| Feature | Detail |
|---|---|
| Scope | Module scope; top-level variables are not global |
| Strict mode | Always on |
| Evaluation | Once per module specifier/URL, then cached (singletons) |
| `this` at top level | `undefined` |
| Loading in browsers | `<script type="module">` is deferred by default |
| Top-level `await` | Allowed |
| Bindings | Live, read-only for importers |

### Live bindings and module loading

```mermaid
flowchart LR
    subgraph counter["counter.js"]
        V["export let count = 0<br/>export function increment()"]
    end
    subgraph app["app.js"]
        I["import { count, increment }<br/>from './counter.js'"]
    end
    I -->|"reads live binding<br/>(not a copy)"| V
    I -.->|"count = 5 ❌ TypeError<br/>(read-only)"| V

    classDef mod fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef imp fill:#bbf7d0,stroke:#15803d,color:#000
    class V mod
    class I imp
```

**Reading the diagram:** an import is a read-only view of the exporter's variable. When `increment()` changes `count` in `counter.js`, `app.js` sees the updated value. Only the exporting module can change it.

### Named vs default: trade-offs

| | Named exports | Default export |
|---|---|---|
| Count per module | Many | One |
| Import name | Fixed (rename with `as`) | Anything (can drift across codebase) |
| Autocomplete / auto-import | Excellent | Weaker |
| Refactoring (rename) | Tools update all imports | Importers keep old local names |
| Tree shaking | Clear | Fine, but exporting one big object defeats it |
| Typical use | Utilities, constants, most modules | React components, framework configs, single-class modules |

## 4. Code Examples

### Example 1: Named and default exports together

```javascript
// user.js
export const ROLES = Object.freeze(["admin", "editor", "viewer"]);

export function isValidRole(role) {
  return ROLES.includes(role);
}

export default class User {
  constructor(name, role = "viewer") {
    if (!isValidRole(role)) throw new RangeError(`Invalid role: ${role}`);
    this.name = name;
    this.role = role;
  }
}
```

```javascript
// app.js
import User, { ROLES, isValidRole as checkRole } from "./user.js";

console.log(ROLES.length);           // 3
console.log(checkRole("owner"));     // false
console.log(new User("Ada").role);   // "viewer"
```

**Explanation:** the default export is imported without braces; named exports use braces and can be renamed with `as`.

### Example 2: Live bindings

```javascript
// counter.js
export let count = 0;
export function increment() {
  count += 1;
}
```

```javascript
// main.js
import { count, increment } from "./counter.js";

console.log(count); // 0
increment();
console.log(count); // 1 (live binding, not a copy)

// count = 10;      // ❌ TypeError: Assignment to constant variable.
```

**Explanation:** unlike destructuring an object (which copies values), an import stays linked to the exporting variable. CommonJS `require` behaves differently: it copies the exported value at the time of the call.

### Example 3: Barrel files and re-exports

```javascript
// components/index.js (a "barrel")
export { Button } from "./Button.js";
export { Modal } from "./Modal.js";
export { default as Avatar } from "./Avatar.js"; // re-export a default as named

// elsewhere
import { Button, Avatar } from "./components/index.js";
```

**Explanation:** barrels give a clean public API for a folder. Be careful: very large barrels can slow down bundlers and dev servers and can create circular dependencies; import directly from files in performance-sensitive code.

### Example 4: The default-export naming problem

```javascript
// formatDate.js
export default function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

// a.js: import formatDate from "./formatDate.js";
// b.js: import fmt from "./formatDate.js";
// c.js: import toISO from "./formatDate.js";
// Three names for the same function: harder to search and refactor.

// Prefer:
// export function formatDate(date) { ... }
// import { formatDate } from "./formatDate.js";
```

**Explanation:** named exports keep names consistent across the codebase, and IDE auto-import works more reliably.

### Example 5: Using modules in the browser

```javascript
// index.html:
// <script type="module" src="./main.js"></script>

// main.js
import { formatPrice } from "./utils/format.js"; // the file extension is required in browsers
console.log(formatPrice(1999));
```

```javascript
// utils/format.js
export const formatPrice = (cents) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
// Output: "$19.99"
```

**Explanation:** browsers resolve relative URLs literally, so extensions are needed (bundlers and Node with some settings are more flexible). Module scripts are deferred and run in strict mode. Bare specifiers like `"lodash"` need an import map or a bundler.

## 5. Real-World Use Cases

- **Application code:** splitting features into modules with explicit public APIs.
- **Libraries:** publishing ESM so bundlers can tree-shake unused exports.
- **Frameworks:** Next.js pages and React components often use default exports by convention.
- **Configuration files:** `export default defineConfig({...})` for Vite, ESLint flat config.

## 6. Common Interview Follow-Up Questions

**Q: Can a module have both named and default exports?**
A: Yes.

**Q: What are live bindings?**
A: Imports reference the exporting module's variables, so updates are visible, but importers cannot reassign them.

**Q: Why do ES modules enable tree shaking?**
A: Their imports/exports are static and analyzable at build time, so bundlers can drop unused exports.

**Q: Is a module evaluated each time it is imported?**
A: No. Once per resolved URL; later imports share the same instance.

## 7. Common Mistakes and Best Practices

- **Mistake:** mixing up braces: `import { User }` vs `import User`.
- **Mistake:** exporting one big default object of utilities (hurts tree shaking).
- **Mistake:** relying on module side effects at import time.
- **Mistake:** circular imports that access values before initialization.
- **Best practice:** prefer named exports for consistency and tooling.
- **Best practice:** keep modules focused and side-effect free.

## 8. Key Takeaways

- Modules have their own scope, strict mode, and are evaluated once.
- Named exports: many, imported by name. Default export: one, any name.
- Imports are live, read-only bindings.
- Static structure enables tree shaking and early errors.
- Prefer named exports unless a convention requires default.

## References

- [MDN: JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [MDN: export](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/export)
- [MDN: import](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import)
- [JavaScript.info: Export and Import](https://javascript.info/import-export)
- [v8.dev: JavaScript modules](https://v8.dev/features/modules)
