# Question 46: Prototype Pollution

## 1. Interview Question

What is prototype pollution? How does it happen through unsafe merging, cloning, or path-based setters, what impact can it have (property injection, denial of service, privilege escalation, remote code execution gadgets), and how do you prevent and detect it?

## 2. Short Interview Answer

**Prototype pollution** is a JavaScript-specific vulnerability in which an attacker **adds or modifies properties on `Object.prototype`** (or another shared prototype). Because almost every object inherits from `Object.prototype`, a polluted property **appears on every object** that doesn't define it itself. It typically happens when code **recursively merges, clones, or sets properties by path** using **attacker-controlled keys** such as `"__proto__"`, `"constructor"`, and `"prototype"`: for example, `merge({}, JSON.parse('{"__proto__": {"isAdmin": true}}'))` or `set(obj, "__proto__.isAdmin", true)`. Impact depends on **gadgets**, existing code that reads properties that are normally absent: authorization checks (`if (user.isAdmin)`), options objects (`options.shell`, template engine options) leading to **remote code execution** in Node.js, **denial of service** (polluting `toString`), and **client-side XSS** via polluted configuration. Prevention: **reject dangerous keys** (`__proto__`, `constructor`, `prototype`) in merge/set utilities; use **`Object.create(null)`** or **`Map`** for dictionaries built from user data; check **own** properties (`Object.hasOwn`) instead of inherited ones; **validate input against schemas** that disallow unknown keys; keep dependencies updated (lodash, minimist, and others have had CVEs); and harden with **`Object.freeze(Object.prototype)`** or Node's `--disable-proto=delete` where compatible.

## 3. Detailed Explanation

### How pollution reaches every object

```mermaid
flowchart TB
    A["Attacker JSON body:<br/>{ &quot;__proto__&quot;: { &quot;isAdmin&quot;: true } }"] --> M["Unsafe deep merge:<br/>target[key] = merge(target[key], source[key])"]
    M -->|"key = '__proto__' →<br/>target.__proto__ is Object.prototype"| OP["Object.prototype.isAdmin = true"]
    OP --> U1["const user = { name: 'eve' }<br/>user.isAdmin → true"]
    OP --> U2["const options = {}<br/>options.isAdmin → true"]
    OP --> G["Gadget:<br/>if (req.user.isAdmin) grantAccess()"]

    classDef attacker fill:#fecaca,stroke:#b91c1c,color:#000
    classDef vuln fill:#fde68a,stroke:#b45309,color:#000
    classDef proto fill:#e9d5ff,stroke:#7e22ce,color:#000
    classDef victim fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class A attacker
    class M vuln
    class OP proto
    class U1,U2,G victim
```

**Reading the diagram:** `JSON.parse` creates an own property literally named `"__proto__"`. When an unsafe merge copies it with `target["__proto__"]`, the **accessor** on `Object.prototype` returns the prototype itself, so the merge writes into `Object.prototype`. Every object then inherits the injected property.

### Sources, sinks, and gadgets

| Part | Examples |
|---|---|
| **Source** (attacker-controlled keys) | JSON bodies, query strings (`?__proto__[x]=1` with `qs`-style parsers), URL fragments, YAML/config files, `postMessage` data |
| **Sink** (unsafe operation) | Recursive merge/extend, deep clone, path setters (`set(obj, path, value)`), `obj[a][b] = value` with user-controlled `a` and `b` |
| **Gadget** (code affected by inherited properties) | Default options lookups, auth flags, template engine options, `child_process` options (`shell`, `env`), HTML sanitizer configuration |

### Defenses

| Layer | Technique |
|---|---|
| Input | Schema validation (`additionalProperties: false`), reject dangerous keys |
| Data structures | `Map`, `Object.create(null)` for dictionaries |
| Code | `Object.hasOwn`, destructuring with defaults from trusted objects, avoid path setters on user input |
| Platform hardening | `Object.freeze(Object.prototype)`, `node --disable-proto=delete` / `throw` |
| Supply chain | Update vulnerable libraries; `npm audit`; SAST rules |

## 4. Code Examples

### Example 1: A vulnerable deep merge

```javascript
function unsafeMerge(target, source) {
  for (const key in source) {
    const value = source[key];
    if (value && typeof value === "object") {
      if (!target[key] || typeof target[key] !== "object") target[key] = {};
      unsafeMerge(target[key], value); // target["__proto__"] is Object.prototype!
    } else {
      target[key] = value;
    }
  }
  return target;
}

const attackerBody = JSON.parse('{ "theme": "dark", "__proto__": { "isAdmin": true } }');
const settings = unsafeMerge({}, attackerBody);

const randomUser = { name: "Eve" };
console.log(settings.theme);                     // "dark"
console.log(randomUser.isAdmin);                 // true (polluted!)
console.log(Object.hasOwn(randomUser, "isAdmin")); // false (inherited from Object.prototype)

delete Object.prototype.isAdmin; // clean up so the rest of the program is unaffected
console.log({}.isAdmin);         // undefined
```

**Explanation:** `JSON.parse` creates an own `"__proto__"` key; `for...in` enumerates it; `target["__proto__"]` resolves to `Object.prototype`, and the recursive call writes into it. Every object in the process now has `isAdmin: true`.

### Example 2: A safe merge

```javascript
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const isPlainObject = (v) => v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

function safeMerge(target, source) {
  for (const key of Object.keys(source)) {   // own enumerable keys only
    if (FORBIDDEN_KEYS.has(key)) continue;    // or throw, to surface attacks
    const value = source[key];
    if (isPlainObject(value)) {
      const existing = Object.hasOwn(target, key) && isPlainObject(target[key]) ? target[key] : {};
      target[key] = safeMerge(existing, value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

const merged = safeMerge({ ui: { theme: "light" } }, JSON.parse('{"ui":{"theme":"dark"},"__proto__":{"isAdmin":true},"constructor":{"prototype":{"x":1}}}'));
console.log(merged.ui.theme, ({}).isAdmin, ({}).x); // "dark" undefined undefined
```

**Explanation:** skipping dangerous keys, iterating only own keys, and only recursing into existing **own** plain objects blocks all three pollution vectors (`__proto__`, and `constructor.prototype`).

### Example 3: Path-based setters

```javascript
function unsafeSet(obj, path, value) {
  const keys = path.split(".");
  let current = obj;
  for (const key of keys.slice(0, -1)) current = current[key] ??= {};
  current[keys.at(-1)] = value;
}

function safeSet(obj, path, value) {
  const keys = path.split(".");
  if (keys.some((k) => k === "__proto__" || k === "constructor" || k === "prototype")) {
    throw new Error(`Refusing to set unsafe path: ${path}`);
  }
  let current = obj;
  for (const key of keys.slice(0, -1)) {
    if (!Object.hasOwn(current, key)) current[key] = {};
    current = current[key];
  }
  current[keys.at(-1)] = value;
}

const form = {};
unsafeSet(form, "constructor.prototype.polluted", "yes"); // {}.constructor is Object → Object.prototype
console.log(({}).polluted); // "yes"
delete Object.prototype.polluted;

try {
  safeSet({}, "__proto__.polluted", "yes");
} catch (error) {
  console.log(error.message); // "Refusing to set unsafe path: __proto__.polluted"
}
```

**Explanation:** path setters used for form handling or config overrides (`?settings.a.b=1`) are a classic sink. The `constructor.prototype` path reaches `Object.prototype` without ever using the string `__proto__`, which is why blocking only `__proto__` is insufficient.

### Example 4: Null-prototype dictionaries and `Map`

```javascript
// Counting words from user input: keys are attacker-controlled
function countWordsUnsafe(text) {
  const counts = {};
  for (const word of text.split(/\s+/)) counts[word] = (counts[word] ?? 0) + 1;
  return counts;
}
console.log(countWordsUnsafe("hello constructor")["constructor"]); // "function Object() { [native code] }1" (inherited!)

function countWordsSafe(text) {
  const counts = new Map();
  for (const word of text.split(/\s+/)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}
console.log(countWordsSafe("hello constructor __proto__ __proto__").get("__proto__")); // 2

const dict = Object.create(null); // no prototype: no inherited keys, no __proto__ accessor
dict["__proto__"] = "just a key";
console.log(Object.keys(dict), Object.getPrototypeOf(dict)); // ['__proto__'] null
```

**Explanation:** objects used as dictionaries inherit `constructor`, `toString`, `__proto__`, and more, causing both bugs and vulnerabilities. A `Map` or a null-prototype object treats every key as plain data.

### Example 5: Hardening the runtime

```javascript
// Option 1: freeze built-in prototypes at application startup (test compatibility first)
Object.freeze(Object.prototype);

const victim = {};
const merged = Object.assign(victim, JSON.parse('{"__proto__": {"polluted": true}}'));
// Object.assign uses [[Set]] for "__proto__", which changes victim's prototype only (not global)
console.log(({}).polluted);                     // undefined
console.log(Object.isFrozen(Object.prototype)); // true

// Attempting direct pollution now fails (TypeError in strict mode/ES modules, silently ignored in sloppy mode)
try {
  Object.prototype.injected = 1;
} catch (error) {
  console.log(error.name);
}
console.log(({}).injected); // undefined

// Option 2 (Node.js): remove the __proto__ accessor entirely
//   node --disable-proto=delete server.js   (or --disable-proto=throw)
```

**Explanation:** freezing `Object.prototype` stops pollution entirely, but some old libraries legitimately extend prototypes and will break, so test first. Node's `--disable-proto` removes the `__proto__` accessor (code must then use `Object.getPrototypeOf`/`setPrototypeOf`). In an ES module, the assignment throws (modules are strict), so the `catch` logs `TypeError`.

## 5. Real-World Use Cases

- **Historic CVEs:** lodash (`merge`, `defaultsDeep`, `set`), jQuery `$.extend(true, ...)`, minimist, hoek, and many others.
- **Server-side RCE chains:** polluting options consumed by `child_process.spawn` or template engines.
- **Client-side XSS:** polluted configuration of sanitizers or script loaders (tools like PPScan and DOM Invader find these).
- **Security reviews:** auditing all merge/clone/set utilities that touch request data.

## 6. Common Interview Follow-Up Questions

**Q: Why does `JSON.parse` allow `__proto__` keys?**
A: `JSON.parse` creates own data properties (it uses define semantics), so `"__proto__"` becomes an ordinary own key. The danger appears when that key is later used in an assignment.

**Q: Does `Object.assign` cause global pollution?**
A: Not directly: `Object.assign(target, { ["__proto__"]: x })` changes only `target`'s prototype. Recursive merges are the real danger.

**Q: Is `structuredClone` safe?**
A: It copies own properties into new objects and doesn't invoke the `__proto__` setter, so it does not pollute prototypes.

**Q: How do you detect prototype pollution?**
A: Dependency scanning (`npm audit`, Snyk), SAST rules for merge/set sinks, fuzzing with `__proto__`/`constructor.prototype` payloads, and runtime checks of `Object.prototype` in tests.

## 7. Common Mistakes and Best Practices

- **Mistake:** blocking only `__proto__` and forgetting `constructor.prototype`.
- **Mistake:** using `for...in` without own-property checks in merge utilities.
- **Mistake:** using plain objects as dictionaries for user-controlled keys.
- **Mistake:** checking `if (obj.flag)` where `flag` may be inherited.
- **Best practice:** schema-validate inputs and strip unknown keys.
- **Best practice:** use `Map`/`Object.create(null)`; keep libraries patched.

## 8. Key Takeaways

- Prototype pollution injects properties into shared prototypes, affecting all objects.
- Sources are user-controlled keys; sinks are unsafe merge/clone/set operations.
- Impact depends on gadgets that read inherited properties.
- Block `__proto__`, `constructor`, and `prototype`; prefer `Map` and null-prototype objects.
- Harden with validation, own-property checks, frozen prototypes, and dependency updates.

## References

- [OWASP: Prototype Pollution Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html)
- [PortSwigger Web Security Academy: Prototype pollution](https://portswigger.net/web-security/prototype-pollution)
- [MDN: Object.prototype.__proto__](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/proto)
- [Node.js CLI: --disable-proto](https://nodejs.org/api/cli.html#--disable-protomode)
- [Snyk: Prototype pollution in lodash (CVE-2019-10744)](https://security.snyk.io/vuln/SNYK-JS-LODASH-450202)
