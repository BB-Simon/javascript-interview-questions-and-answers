# Question 35: Property Descriptors and Object Integrity

## 1. Interview Question

What are property descriptors? Explain data vs accessor descriptors, the `writable`, `enumerable`, and `configurable` attributes and their defaults, how `Object.defineProperty` differs from assignment, and how `preventExtensions`, `seal`, and `freeze` are built on these attributes.

## 2. Short Interview Answer

Every property has a **descriptor** describing its behavior. A **data descriptor** has `value` and `writable`; an **accessor descriptor** has `get` and/or `set`; both kinds have **`enumerable`** (shown by `for...in`, `Object.keys`, spread, JSON) and **`configurable`** (can be deleted, and its attributes changed). Properties created by **assignment or object literals** default to **`true`** for all attributes, while properties created with **`Object.defineProperty`** default to **`false`** for any attribute not specified, which is a common source of bugs (an "invisible", read-only, undeletable property). `configurable: false` is a one-way door: you can no longer delete the property or change it between data/accessor, though a writable data property can still be changed to `writable: false`. Object-level integrity builds on this: **`Object.preventExtensions`** blocks new properties; **`Object.seal`** also sets every property `configurable: false`; **`Object.freeze`** also sets data properties `writable: false`. All are **shallow** and irreversible. Built-ins use descriptors extensively (e.g. `Math.PI` is non-writable and non-configurable; class methods are non-enumerable), and libraries use them for read-only APIs, lazy getters, and hiding internal properties.

## 3. Detailed Explanation

### Descriptor attributes

| Attribute | Applies to | Meaning | Default via literal/assignment | Default via `defineProperty` |
|---|---|---|---|---|
| `value` | Data | The stored value | given | `undefined` |
| `writable` | Data | Can the value change? | `true` | `false` |
| `get` / `set` | Accessor | Functions called on read/write | — | `undefined` |
| `enumerable` | Both | Visible in enumeration | `true` | `false` |
| `configurable` | Both | Deletable; attributes changeable | `true` | `false` |

### Integrity levels

```mermaid
flowchart LR
    N["Normal object<br/>add ✅ delete ✅ change ✅ reconfigure ✅"] -->|"Object.preventExtensions"| PE["Non-extensible<br/>add ❌ delete ✅ change ✅"]
    PE -->|"Object.seal<br/>(all props configurable: false)"| SE["Sealed<br/>add ❌ delete ❌ change ✅"]
    SE -->|"Object.freeze<br/>(data props writable: false)"| FR["Frozen<br/>add ❌ delete ❌ change ❌"]

    classDef n fill:#bbf7d0,stroke:#15803d,color:#000
    classDef pe fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef se fill:#fde68a,stroke:#b45309,color:#000
    classDef fr fill:#fecaca,stroke:#b91c1c,color:#000
    class N n
    class PE pe
    class SE se
    class FR fr
```

**Reading the diagram:** each level adds restrictions on top of the previous one, by changing the object's extensibility flag and the descriptors of existing properties. None of these steps can be undone, and none affect nested objects.

### Rules for `configurable: false`

| Change | Allowed when `configurable: false`? |
|---|---|
| Delete property | ❌ |
| Change `enumerable` | ❌ |
| Switch data ↔ accessor | ❌ |
| Change `get`/`set` functions | ❌ |
| `writable: true → false` | ✅ (one-way) |
| Change `value` if `writable: true` | ✅ |

## 4. Code Examples

### Example 1: Inspecting and the defaults trap

```javascript
const user = { name: "Ada" };
console.log(Object.getOwnPropertyDescriptor(user, "name"));
// { value: 'Ada', writable: true, enumerable: true, configurable: true }

Object.defineProperty(user, "id", { value: 42 }); // other attributes default to false
console.log(Object.getOwnPropertyDescriptor(user, "id"));
// { value: 42, writable: false, enumerable: false, configurable: false }

user.id = 99;                   // silently ignored in sloppy mode (TypeError in strict mode)
console.log(user.id);           // 42
console.log(Object.keys(user)); // ['name'] ("id" is non-enumerable)
console.log(JSON.stringify(user)); // {"name":"Ada"}
console.log(delete user.id);    // false (non-configurable)
```

**Explanation:** forgetting the `false` defaults of `defineProperty` produces properties that are hidden, read-only, and undeletable. This snippet runs in sloppy mode; in an ES module or strict code, the assignment would throw.

### Example 2: Read-only and hidden properties for a public API

```javascript
function createClient(apiKey) {
  const client = {};
  Object.defineProperties(client, {
    version: { value: "2.1.0", enumerable: true },      // read-only, visible
    _apiKey: { value: apiKey },                          // hidden from enumeration/JSON
    request: {
      value(path) {
        return `GET ${path} (key: ${this._apiKey.slice(0, 4)}…)`;
      },
    },
  });
  return Object.freeze(client);
}

const client = createClient("sk_live_123456");
console.log(client.request("/users"));     // "GET /users (key: sk_l…)"
console.log(JSON.stringify(client));       // {"version":"2.1.0"}
console.log(Object.isFrozen(client));      // true
```

**Explanation:** non-enumerable properties keep internals out of logs and serialization. This is **not security**: `Object.getOwnPropertyNames` or direct access still reveals `_apiKey`. Use closures or `#private` fields for real privacy.

### Example 3: Lazy getter that replaces itself with a data property

```javascript
const config = {
  get parsedRules() {
    const value = JSON.parse('{"maxItems": 100, "strict": true}'); // pretend this is expensive
    Object.defineProperty(this, "parsedRules", { value, writable: false, enumerable: true });
    return value;
  },
};

console.log(Object.getOwnPropertyDescriptor(config, "parsedRules").get !== undefined); // true (accessor)
console.log(config.parsedRules.maxItems); // 100 (computed once)
console.log(Object.getOwnPropertyDescriptor(config, "parsedRules").value.strict); // true (now a data property)
```

**Explanation:** the first access computes the value and redefines the property as a plain data property, so later reads are as fast as normal property access. This requires the original accessor to be `configurable` (true by default for object literal getters).

### Example 4: seal vs freeze in practice

```javascript
"use strict";
const sealed = Object.seal({ status: "draft", meta: { tags: [] } });
sealed.status = "published";           // ✅ allowed: values can change
try {
  sealed.extra = true;                 // ❌ cannot add
} catch (error) {
  console.log("seal add:", error.name); // "seal add: TypeError"
}

const frozen = Object.freeze({ status: "draft", meta: { tags: [] } });
try {
  frozen.status = "published";         // ❌ cannot change
} catch (error) {
  console.log("freeze change:", error.name); // "freeze change: TypeError"
}
frozen.meta.tags.push("js");           // nested objects are NOT frozen
console.log(sealed.status, frozen.meta.tags); // "published" ['js']
console.log(Object.isSealed(frozen), Object.isFrozen(sealed)); // true false
```

**Explanation:** every frozen object is also sealed and non-extensible. Use `seal` for fixed-shape objects whose values change (configuration with known keys), and `freeze` for constants.

### Example 5: Descriptors of built-ins and classes

```javascript
console.log(Object.getOwnPropertyDescriptor(Math, "PI"));
// { value: 3.141592653589793, writable: false, enumerable: false, configurable: false }

class Point {
  constructor(x) { this.x = x; }
  norm() { return Math.abs(this.x); }
}
console.log(Object.getOwnPropertyDescriptor(Point.prototype, "norm").enumerable); // false
console.log(Object.getOwnPropertyDescriptor(new Point(1), "x").enumerable);       // true

// Copying with descriptors (preserves getters/setters, unlike spread)
const source = { get now() { return "computed at read time"; } };
const spreadCopy = { ...source };                                       // getter invoked, value copied
const descriptorCopy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(source));
console.log(typeof Object.getOwnPropertyDescriptor(spreadCopy, "now").get);     // "undefined"
console.log(typeof Object.getOwnPropertyDescriptor(descriptorCopy, "now").get); // "function"
```

**Explanation:** spread and `Object.assign` read values (invoking getters) and create plain data properties. `Object.getOwnPropertyDescriptors` + `Object.defineProperties` (or `Object.create(proto, descriptors)`) clone accessors and attributes faithfully.

## 5. Real-World Use Cases

- **Library APIs:** read-only constants and version fields; non-enumerable helper methods.
- **Polyfills:** adding methods to prototypes as non-enumerable (to avoid showing up in `for...in`).
- **Lazy initialization:** self-replacing getters for expensive values.
- **Configuration objects:** `seal`/`freeze` to catch typos and accidental mutation.
- **Frameworks:** Vue 2's reactivity system converted properties into getter/setter pairs with `defineProperty`.

## 6. Common Interview Follow-Up Questions

**Q: What are the default attributes for `Object.defineProperty`?**
A: Any unspecified attribute defaults to `false` (`value`/`get`/`set` to `undefined`).

**Q: Can you unfreeze an object?**
A: No. Create a new copy instead.

**Q: Why are class methods non-enumerable?**
A: So they don't appear in `for...in` over instances or in object spreads, matching built-in behavior.

**Q: What's the difference between `Object.keys` and `Object.getOwnPropertyNames`?**
A: `keys` returns own enumerable string keys; `getOwnPropertyNames` includes non-enumerable ones (both exclude symbols).

## 7. Common Mistakes and Best Practices

- **Mistake:** relying on `defineProperty` defaults unknowingly.
- **Mistake:** thinking non-enumerable means private.
- **Mistake:** expecting freeze/seal to be deep.
- **Best practice:** specify all attributes explicitly in `defineProperty`.
- **Best practice:** copy with `getOwnPropertyDescriptors` when accessors must be preserved.

## 8. Key Takeaways

- Descriptors define value/accessor behavior plus writable/enumerable/configurable flags.
- Literals and assignment default to `true`; `defineProperty` defaults to `false`.
- `configurable: false` is (mostly) irreversible.
- `preventExtensions` → `seal` → `freeze` add increasing, shallow restrictions.
- Non-enumerable is about visibility, not security.

## References

- [MDN: Object.defineProperty()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/defineProperty)
- [MDN: Enumerability and ownership of properties](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Enumerability_and_ownership_of_properties)
- [MDN: Object.getOwnPropertyDescriptors()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/getOwnPropertyDescriptors)
- [JavaScript.info: Property flags and descriptors](https://javascript.info/property-descriptors)
- [ECMAScript spec: Property attributes](https://tc39.es/ecma262/#sec-property-attributes)
