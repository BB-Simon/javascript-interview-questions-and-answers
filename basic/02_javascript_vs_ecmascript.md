# Question 02: JavaScript vs ECMAScript

## 1. Interview Question

What is the difference between JavaScript and ECMAScript? What do terms like "ES6" and "ES2020" mean?

## 2. Short Interview Answer

ECMAScript is the official **specification** (the standard document) that defines the core language: syntax, types, operators, objects, and built-ins like `Array` and `Promise`. It is maintained by the TC39 committee at Ecma International and published as ECMA-262. JavaScript is the most popular **implementation** of that specification, plus the extra APIs that environments add (such as the DOM in browsers or `fs` in Node.js). "ES6" is ECMAScript 2015, the big update that added `let`, `const`, classes, arrow functions, modules, and promises. Since 2015 a new edition is released every year (ES2016, ES2017, and so on).

## 3. Detailed Explanation

### Specification vs. implementation

Think of ECMAScript as a **recipe** and JavaScript engines as **cooks**:

- The **recipe** (ECMAScript, ECMA-262) says exactly how `Array.prototype.map` must behave, how `===` compares values, and what `let` means.
- **Cooks** (engines such as V8 in Chrome and Node.js, SpiderMonkey in Firefox, and JavaScriptCore in Safari) follow the recipe and produce working software.

Because all engines follow the same specification, the same JavaScript code behaves the same way across browsers (as long as the engine supports the features you use).

### What ECMAScript does NOT cover

ECMAScript only defines the core language. These are **not** part of ECMAScript:

| Feature | Defined by |
|---|---|
| `document`, `window`, DOM | WHATWG DOM / HTML standards |
| `fetch` | WHATWG Fetch standard |
| `setTimeout` | HTML standard (browsers); Node.js implements its own |
| `fs`, `process`, `require` | Node.js |
| `console.log` | WHATWG Console standard (de facto) |

So "JavaScript in the browser" = ECMAScript core + Web APIs. "JavaScript in Node.js" = ECMAScript core + Node APIs.

### How features are added: the TC39 process

TC39 (Technical Committee 39) is a group of engine developers, companies, and community members. New features move through **stages**:

| Stage | Meaning |
|---|---|
| 0 | Idea |
| 1 | Proposal is being explored |
| 2 | Draft: syntax and semantics are mostly defined |
| 2.7 | Approved in principle; tests and validation in progress |
| 3 | Candidate: ready for implementation feedback |
| 4 | Finished: included in the next yearly edition |

Engines often ship Stage 3 features before the official yearly release.

### Version naming

| Name | Year | Notable features |
|---|---|---|
| ES3 | 1999 | Regular expressions, `try`/`catch` |
| ES5 | 2009 | Strict mode, `JSON`, `Array.prototype.map`/`filter`/`forEach` |
| ES6 / ES2015 | 2015 | `let`/`const`, arrow functions, classes, modules, promises, destructuring, template literals |
| ES2017 | 2017 | `async`/`await` |
| ES2020 | 2020 | Optional chaining `?.`, nullish coalescing `??`, `BigInt`, `Promise.allSettled` |
| ES2022 | 2022 | Class fields and private `#fields`, top-level `await`, `Array.prototype.at` |
| ES2023+ | 2023+ | `toSorted`, `toReversed`, `findLast`, and more |

"ES6" is the only edition commonly referred to by number. After 2015, people use the year.

### Why it matters in real development

- **Compatibility:** when you use a newer feature, you must check whether your target browsers or Node.js versions support it. Tools like Babel can *transpile* (convert) newer syntax into older syntax.
- **Documentation:** MDN pages list the specification each feature comes from and its browser support.
- **Interviews:** knowing which features came from which edition shows that you understand how the language evolves.

## 4. Code Examples

### Example 1: ES5 vs. ES2015+ syntax for the same task

```javascript
// ES5 style
var numbersES5 = [1, 2, 3];
var doubledES5 = numbersES5.map(function (n) {
  return n * 2;
});

// ES2015+ style
const numbers = [1, 2, 3];
const doubled = numbers.map((n) => n * 2);

console.log(doubledES5); // [2, 4, 6]
console.log(doubled);    // [2, 4, 6]
```

**Explanation**

- The ES5 version uses `var` and a function expression.
- The ES2015 version uses `const` (block-scoped, cannot be reassigned) and an arrow function with an implicit return.
- Both produce the same result: `[2, 4, 6]`. The newer syntax is shorter and avoids some pitfalls of `var`.

### Example 2: Language feature vs. environment API

```javascript
// ECMAScript (core language): works in browsers AND Node.js
const total = [10, 20, 30].reduce((sum, n) => sum + n, 0);
console.log(total); // 60

// Environment-specific checks
if (typeof document !== "undefined") {
  console.log("Running in a browser: DOM API is available");
} else if (typeof process !== "undefined") {
  console.log("Running in Node.js: process API is available");
}
```

**Explanation**

- `Array.prototype.reduce` is defined in ECMAScript, so it works everywhere.
- `document` exists only in browsers, and `process` only in Node.js. We use `typeof` because accessing an undeclared variable directly throws a `ReferenceError`, while `typeof` on an undeclared variable safely returns `"undefined"`.

**Expected output in Node.js**

```text
60
Running in Node.js: process API is available
```

**Common mistake:** writing `if (document)` in code that may run in Node.js. This throws `ReferenceError: document is not defined`.

### Example 3: Checking a newer feature safely (feature detection)

```javascript
const scores = [40, 90, 75];

// Array.prototype.toSorted (ES2023) returns a new sorted array without mutating
const sorted = typeof scores.toSorted === "function"
  ? scores.toSorted((a, b) => a - b)
  : [...scores].sort((a, b) => a - b); // fallback: copy, then sort

console.log(sorted); // [40, 75, 90]
console.log(scores); // [40, 90, 75] (original unchanged)
```

**Explanation:** this is **feature detection**. Instead of checking the browser name, we check whether the feature exists. The fallback copies the array with spread syntax before calling `sort`, because `sort` mutates the original array.

## 5. Real-World Use Cases

- **Build tooling:** Babel, TypeScript, and esbuild compile modern ECMAScript to older targets based on a browser support list (for example, `browserslist`).
- **Node.js upgrades:** teams check which ECMAScript features each Node.js version supports before adopting them.
- **Polyfills:** libraries such as `core-js` add missing built-in methods (for example, `Array.prototype.at`) to older environments.
- **Code reviews:** knowing that `structuredClone` is a Web/Node API and not ECMAScript helps when writing code that must run in multiple runtimes.

## 6. Common Interview Follow-Up Questions

**Q: What is TC39?**
A: The Ecma committee that evolves ECMAScript. It uses a staged proposal process, and a feature at Stage 4 is added to the next yearly edition.

**Q: What is the difference between transpiling and polyfilling?**
A: Transpiling rewrites new **syntax** (like arrow functions or optional chaining) into older syntax. Polyfilling adds missing **built-in functions or objects** (like `Promise` or `Array.prototype.includes`) at runtime.

**Q: Is `setTimeout` part of ECMAScript?**
A: No. It is defined by the HTML standard for browsers and implemented separately by Node.js.

## 7. Common Mistakes and Best Practices

- **Mistake:** saying "ECMAScript is a different language". It is the specification of the language.
- **Mistake:** assuming every new feature works everywhere. Always check support for your targets.
- **Best practice:** use feature detection instead of browser detection.
- **Best practice:** read MDN's "Specifications" and "Browser compatibility" sections when using newer features.

## 8. Key Takeaways

- ECMAScript (ECMA-262) is the standard; JavaScript is an implementation of it plus environment APIs.
- TC39 adds features through a staged process; a new edition ships every year.
- ES6 = ES2015, the biggest modernization of the language.
- DOM, `fetch`, timers, and Node's `fs` are environment APIs, not ECMAScript.
- Use transpilers and polyfills to support older environments.

## References

- [ECMAScript Language Specification (ECMA-262)](https://tc39.es/ecma262/)
- [TC39 Process Document](https://tc39.es/process-document/)
- [MDN: JavaScript technologies overview](https://developer.mozilla.org/en-US/docs/Web/JavaScript/JavaScript_technologies_overview)
- [JavaScript.info: Manuals and specifications](https://javascript.info/manuals-specifications)
