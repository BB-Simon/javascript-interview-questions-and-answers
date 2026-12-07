# Question 34: Symbols and Well-Known Symbols

## 1. Interview Question

What are symbols, how do they differ from strings as property keys, and what are they used for? Explain the global symbol registry, well-known symbols (`Symbol.iterator`, `Symbol.toPrimitive`, `Symbol.hasInstance`, `Symbol.toStringTag`, `Symbol.asyncIterator`, `Symbol.species`), and how symbols enable metaprogramming and protocol-based design.

## 2. Short Interview Answer

A **symbol** is a primitive value that is **unique and immutable**: `Symbol("id") !== Symbol("id")`; the description is only a debugging label. Used as property keys, symbols **cannot collide** with string keys or with other libraries' symbols, and they are **hidden from ordinary enumeration**: `for...in`, `Object.keys`, `JSON.stringify` skip them (though `Object.getOwnPropertySymbols` and `Reflect.ownKeys` reveal them, so they are **not** private). **`Symbol.for(key)`** uses a **global registry** shared across realms (iframes, workers), returning the same symbol for the same key; `Symbol.keyFor` reverses it. **Well-known symbols** are hooks the language uses to let objects customize built-in behavior: `Symbol.iterator` (for `for...of`, spread), `Symbol.asyncIterator` (`for await`), `Symbol.toPrimitive` (type conversion), `Symbol.toStringTag` (`Object.prototype.toString` output), `Symbol.hasInstance` (`instanceof`), `Symbol.species` (derived object constructors), `Symbol.isConcatSpreadable`, and the regular-expression protocol symbols (`Symbol.match`, `Symbol.replace`, etc.). Newer ones include `Symbol.dispose`/`Symbol.asyncDispose` for **explicit resource management** (`using`). Symbols are how JavaScript implements **protocols** without name collisions.

## 3. Detailed Explanation

### Strings vs symbols as keys

| | String key | Symbol key |
|---|---|---|
| Uniqueness | Same text = same key | Every `Symbol()` is unique |
| `Object.keys` / `for...in` | Included | Skipped |
| `JSON.stringify` | Included | Skipped |
| `Object.getOwnPropertySymbols` / `Reflect.ownKeys` | — / included | Included |
| `Object.assign` / spread | Copied | Copied (if enumerable) |
| Collision risk | High (e.g. two libraries adding `id`) | None |

### Well-known symbols as language hooks

```mermaid
flowchart LR
    O["Your object"] --> I["[Symbol.iterator]"]
    O --> AI["[Symbol.asyncIterator]"]
    O --> TP["[Symbol.toPrimitive]"]
    O --> TT["[Symbol.toStringTag]"]
    O --> HI["static [Symbol.hasInstance]"]
    O --> DS["[Symbol.dispose]"]

    I --> L1["for...of, spread,<br/>destructuring, Array.from"]
    AI --> L2["for await...of"]
    TP --> L3["+obj, `${obj}`, obj + 1"]
    TT --> L4["Object.prototype.toString"]
    HI --> L5["x instanceof Class"]
    DS --> L6["using declarations"]

    classDef obj fill:#fde68a,stroke:#b45309,color:#000
    classDef sym fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef lang fill:#bbf7d0,stroke:#15803d,color:#000
    class O obj
    class I,AI,TP,TT,HI,DS sym
    class L1,L2,L3,L4,L5,L6 lang
```

**Reading the diagram:** implementing a method under a well-known symbol makes your object participate in a language feature (green). Because the keys are symbols, these protocol methods never clash with your object's ordinary properties.

### Local vs registered symbols

| | `Symbol("x")` | `Symbol.for("x")` |
|---|---|---|
| Identity | Unique every call | Same symbol for the same key, across realms |
| Use | Private-ish keys within a module | Cross-library/cross-realm protocols |
| `Symbol.keyFor` | `undefined` | `"x"` |
| Usable as `WeakMap` key | ✅ (ES2023) | ❌ (registered symbols can't be collected) |

## 4. Code Examples

### Example 1: Uniqueness and collision-free metadata

```javascript
const id = Symbol("id");
const anotherId = Symbol("id");
console.log(id === anotherId, id.description); // false "id"

const user = { name: "Ada", [id]: 123 };
user.id = "public-id"; // a string key with the same text does not collide

console.log(user[id], user.id);                 // 123 "public-id"
console.log(Object.keys(user));                 // ['name', 'id']
console.log(JSON.stringify(user));              // {"name":"Ada","id":"public-id"}
console.log(Object.getOwnPropertySymbols(user)); // [Symbol(id)] (discoverable: not private)
```

**Explanation:** libraries can attach metadata to objects they don't own (for example, a cache key or an internal marker) without colliding with user properties. React uses `Symbol.for("react.element")` to mark elements, which also protects against JSON-injected fake elements (JSON cannot contain symbols).

### Example 2: `Symbol.toPrimitive`

```javascript
class Money {
  constructor(cents, currency) {
    this.cents = cents;
    this.currency = currency;
  }

  [Symbol.toPrimitive](hint) {
    if (hint === "number") return this.cents / 100;
    if (hint === "string") return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
    return this.cents / 100; // "default" hint (e.g. +, ==)
  }
}

const price = new Money(1999, "USD");
console.log(`${price}`);     // "19.99 USD" (string hint)
console.log(+price);         // 19.99 (number hint)
console.log(price * 2);      // 39.98
console.log(price > 10);     // true
```

**Explanation:** `Symbol.toPrimitive` takes precedence over `valueOf`/`toString` and receives a hint, giving full control over coercion. Use it sparingly: implicit conversions can make code harder to read.

### Example 3: `Symbol.toStringTag` and `Symbol.hasInstance`

```javascript
class Queue {
  get [Symbol.toStringTag]() {
    return "Queue";
  }
}
console.log(Object.prototype.toString.call(new Queue())); // "[object Queue]"
console.log(String(new Queue()));                         // "[object Queue]"

// Duck-typed instanceof
class Iterable {
  static [Symbol.hasInstance](value) {
    return value != null && typeof value[Symbol.iterator] === "function";
  }
}
console.log([1, 2] instanceof Iterable, "abc" instanceof Iterable, {} instanceof Iterable); // true true false
```

**Explanation:** `toStringTag` improves debugging output; `hasInstance` customizes `instanceof`, here turning it into a protocol check. Customizing `instanceof` can confuse readers, so document it well.

### Example 4: Symbols for protocols between libraries

```javascript
// A "serializable" protocol shared across packages via the global registry
const SERIALIZE = Symbol.for("acme.serialize");

class Point {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
  [SERIALIZE]() {
    return { type: "Point", coords: [this.x, this.y] };
  }
}

// Another package (or another realm, such as an iframe) can look up the same symbol
function serialize(value) {
  const protocolKey = Symbol.for("acme.serialize");
  return typeof value?.[protocolKey] === "function" ? value[protocolKey]() : value;
}

console.log(serialize(new Point(1, 2))); // { type: 'Point', coords: [1, 2] }
console.log(Symbol.keyFor(SERIALIZE));   // "acme.serialize"
```

**Explanation:** registered symbols let independent code agree on a protocol without importing each other. Namespace the key (`"acme.serialize"`) to avoid registry collisions. Node.js uses `Symbol.for("nodejs.util.inspect.custom")` this way for custom `console.log` output.

### Example 5: Explicit resource management with `Symbol.dispose`

```javascript
const dispose = Symbol.dispose ?? Symbol.for("Symbol.dispose");

class TempFile {
  constructor(name) {
    this.name = name;
    console.log(`open ${name}`);
  }
  [dispose]() {
    console.log(`delete ${this.name}`);
  }
}

// With `using` (TypeScript 5.2+, and natively in newer engines):
//   { using file = new TempFile("report.tmp"); ... } // disposed automatically at block end
//
// Equivalent manual pattern:
{
  const file = new TempFile("report.tmp");
  try {
    console.log(`write to ${file.name}`);
  } finally {
    file[dispose]();
  }
}
```

**Expected output**

```text
open report.tmp
write to report.tmp
delete report.tmp
```

**Explanation:** the Explicit Resource Management proposal adds `using` declarations that call `[Symbol.dispose]()` (or `[Symbol.asyncDispose]()` for `await using`) when the scope exits, like `try...finally` but automatic. Check runtime support before using `using` syntax directly.

## 5. Real-World Use Cases

- **Iteration protocols:** custom collections with `Symbol.iterator`/`Symbol.asyncIterator`.
- **Frameworks:** React element markers (`Symbol.for("react.element")`), Vue internal flags.
- **Node.js:** `util.inspect.custom` for debug output; `Symbol.asyncDispose` on resources.
- **Libraries:** non-colliding metadata keys on user objects; observable interop (`Symbol.observable`).
- **Resource cleanup:** `using` with disposable objects (file handles, locks, DB connections).

## 6. Common Interview Follow-Up Questions

**Q: Are symbol properties private?**
A: No. They are hidden from ordinary enumeration but discoverable with `Object.getOwnPropertySymbols`.

**Q: What is the difference between `Symbol()` and `Symbol.for()`?**
A: `Symbol()` always creates a new unique symbol; `Symbol.for()` returns a shared symbol from the global registry.

**Q: Can you convert a symbol to a string implicitly?**
A: No. `` `${sym}` `` or `sym + ""` throws a TypeError; use `String(sym)` or `sym.description`.

**Q: Why are well-known symbols used instead of string method names?**
A: To add new protocols to the language without breaking existing objects that might already have properties with those names.

## 7. Common Mistakes and Best Practices

- **Mistake:** treating symbols as a security mechanism.
- **Mistake:** expecting `JSON.stringify` to include symbol keys.
- **Mistake:** implicit string conversion of symbols (throws).
- **Best practice:** use local symbols for internal keys, `Symbol.for` with namespaced keys for shared protocols.
- **Best practice:** implement well-known symbols to integrate with language features.

## 8. Key Takeaways

- Symbols are unique primitive keys that never collide.
- They are skipped by `Object.keys`, `for...in`, and JSON, but not truly private.
- `Symbol.for` provides shared, cross-realm symbols.
- Well-known symbols let objects customize iteration, coercion, `instanceof`, and more.
- `Symbol.dispose` powers explicit resource management (`using`).

## References

- [MDN: Symbol](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol)
- [MDN: Symbol.toPrimitive](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/toPrimitive)
- [JavaScript.info: Symbol type](https://javascript.info/symbol)
- [TC39: Explicit Resource Management proposal](https://github.com/tc39/proposal-explicit-resource-management)
- [Node.js: util.inspect.custom](https://nodejs.org/api/util.html#utilinspectcustom)
