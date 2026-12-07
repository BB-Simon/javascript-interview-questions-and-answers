# Question 36: `Proxy` and `Reflect` Metaprogramming

## 1. Interview Question

What are `Proxy` and `Reflect`? How do proxy traps intercept fundamental object operations, why should traps forward through `Reflect`, what are proxy invariants, and what are practical uses (validation, reactivity, logging, negative indexes, API clients) and pitfalls (performance, identity, private fields)?

## 2. Short Interview Answer

A **`Proxy`** wraps a **target** object and lets a **handler** intercept the target's **internal operations** through **traps**: `get`, `set`, `has` (`in`), `deleteProperty`, `ownKeys`, `getOwnPropertyDescriptor`, `defineProperty`, `getPrototypeOf`, `apply` (function calls), `construct` (`new`), and more. Any trap you do not define falls through to the target. **`Reflect`** is a namespace with one method per internal operation (`Reflect.get`, `Reflect.set`, `Reflect.ownKeys`...), with the **same signatures as the traps**, so a trap can perform the **default behavior** with `Reflect.trap(...arguments)`. Using `Reflect` (and passing the **`receiver`**) keeps getters/setters and inheritance working correctly, and `Reflect` methods return booleans instead of throwing. Proxies must respect **invariants** (for example, `get` must report the real value of a non-writable, non-configurable property), or a `TypeError` is thrown. Uses: **validation**, **reactivity** (Vue 3, MobX, Immer drafts), **logging/tracing**, **default values**, **negative array indexes**, **dynamic API clients**, **revocable access**. Pitfalls: proxies are **slower** than plain objects in hot paths, `proxy !== target` (identity checks, `Set`/`WeakMap` keys), built-ins with internal slots (`Map`, `Date`) and `#private` fields don't work transparently through proxies, and too much "magic" hurts debuggability.

## 3. Detailed Explanation

### How a proxy intercepts operations

```mermaid
sequenceDiagram
    autonumber
    participant C as Code
    participant P as Proxy
    participant H as Handler traps
    participant R as Reflect
    participant T as Target

    C->>P: proxy.price = -5
    P->>H: set(target, "price", -5, receiver)
    H->>H: validate → throw RangeError
    C->>P: proxy.price = 10
    P->>H: set(target, "price", 10, receiver)
    H->>R: Reflect.set(target, "price", 10, receiver)
    R->>T: default [[Set]] (respects setters, prototype chain)
    R-->>H: true
    H-->>P: true (success)
    C->>P: proxy.name
    P->>T: no get trap → default [[Get]]
```

**Reading the diagram:** every operation on the proxy is routed to the matching trap if one exists. The trap can reject, transform, or forward the operation through `Reflect` to get the standard behavior.

### Common traps

| Trap | Intercepts |
|---|---|
| `get(target, key, receiver)` | `proxy.key`, `proxy[key]` |
| `set(target, key, value, receiver)` | Assignment |
| `has(target, key)` | `key in proxy` |
| `deleteProperty(target, key)` | `delete proxy.key` |
| `ownKeys(target)` | `Object.keys`, `Reflect.ownKeys`, `for...in` |
| `getOwnPropertyDescriptor` | Descriptor queries (also used by `Object.keys`) |
| `apply(target, thisArg, args)` | Calling a function proxy |
| `construct(target, args, newTarget)` | `new proxy()` |

### Why `Reflect` and `receiver` matter

If a target has a getter that uses `this`, forwarding with `target[key]` runs the getter with `this = target`, bypassing the proxy for nested accesses (breaking reactivity tracking). `Reflect.get(target, key, receiver)` runs it with `this = receiver` (the proxy, or an object inheriting from it).

## 4. Code Examples

### Example 1: Validation proxy

```javascript
function createValidated(target, schema) {
  return new Proxy(target, {
    set(obj, key, value, receiver) {
      const validate = schema[key];
      if (!validate) throw new TypeError(`Unknown property "${String(key)}"`);
      if (!validate(value)) throw new RangeError(`Invalid value for "${String(key)}": ${value}`);
      return Reflect.set(obj, key, value, receiver);
    },
    deleteProperty(obj, key) {
      throw new TypeError(`Cannot delete "${String(key)}"`);
    },
  });
}

const product = createValidated(
  { name: "Lamp", price: 30 },
  { name: (v) => typeof v === "string" && v.length > 0, price: (v) => Number.isFinite(v) && v >= 0 }
);

product.price = 45;
console.log(product.price); // 45

for (const attempt of [() => (product.price = -1), () => (product.colour = "red"), () => delete product.name]) {
  try {
    attempt();
  } catch (error) {
    console.log(error.message);
  }
}
// Invalid value for "price": -1
// Unknown property "colour"
// Cannot delete "name"
```

**Explanation:** the proxy enforces a schema on every write and also catches typos (`colour`). This is useful at development time or for configuration objects; for request validation, schema libraries are usually more appropriate.

### Example 2: A minimal reactivity system (Vue 3 style)

```javascript
const effects = new WeakMap(); // target → Map(key → Set(effect))
let activeEffect = null;

function track(target, key) {
  if (!activeEffect) return;
  if (!effects.has(target)) effects.set(target, new Map());
  const depsMap = effects.get(target);
  if (!depsMap.has(key)) depsMap.set(key, new Set());
  depsMap.get(key).add(activeEffect);
}

function trigger(target, key) {
  effects.get(target)?.get(key)?.forEach((effect) => effect());
}

function reactive(target) {
  return new Proxy(target, {
    get(obj, key, receiver) {
      track(obj, key);
      const value = Reflect.get(obj, key, receiver);
      return value !== null && typeof value === "object" ? reactive(value) : value;
    },
    set(obj, key, value, receiver) {
      const old = obj[key];
      const ok = Reflect.set(obj, key, value, receiver);
      if (!Object.is(old, value)) trigger(obj, key);
      return ok;
    },
  });
}

function effect(fn) {
  const run = () => {
    activeEffect = run;
    try {
      fn();
    } finally {
      activeEffect = null;
    }
  };
  run();
}

const state = reactive({ count: 1, user: { name: "Ada" } });
const renders = [];
effect(() => renders.push(`count=${state.count}, name=${state.user.name}`));

state.count = 2;          // re-runs the effect
state.user.name = "Grace"; // nested reactivity
state.count = 2;          // same value: no re-run
console.log(renders);
// ['count=1, name=Ada', 'count=2, name=Ada', 'count=2, name=Grace']
```

**Explanation:** the `get` trap records which effect read which property; the `set` trap re-runs those effects when the value changes. Vue 3's reactivity core works on this principle (with caching of proxies, batching, and many refinements).

### Example 3: Negative indexes and default values

```javascript
const withNegativeIndexes = (array) =>
  new Proxy(array, {
    get(target, key, receiver) {
      if (typeof key === "string" && /^-\d+$/.test(key)) {
        return target[target.length + Number(key)];
      }
      return Reflect.get(target, key, receiver);
    },
  });

const letters = withNegativeIndexes(["a", "b", "c"]);
console.log(letters[-1], letters[-3], letters.length); // "c" "a" 3

const withDefaults = (target, fallback) =>
  new Proxy(target, {
    get: (obj, key, receiver) => (key in obj ? Reflect.get(obj, key, receiver) : fallback),
  });

const translations = withDefaults({ hello: "Bonjour" }, "[missing translation]");
console.log(translations.hello, translations.goodbye); // "Bonjour" "[missing translation]"
```

**Explanation:** property keys arrive as strings (or symbols), so numeric indexes must be parsed. Note that `Array.prototype.at(-1)` now covers the negative-index case natively; proxies are better reserved for cases without built-in support.

### Example 4: A dynamic API client using `get` and `apply`

```javascript
function createApiClient(baseUrl, fetchImpl) {
  const build = (segments) =>
    new Proxy(() => {}, {
      get(_, key) {
        if (key === "then") return undefined; // avoid being treated as a thenable by await
        return build([...segments, String(key)]);
      },
      apply(_, __, [options = {}]) {
        const method = segments.at(-1).toUpperCase();
        const path = segments.slice(0, -1).join("/");
        return fetchImpl(`${baseUrl}/${path}`, { method, ...options });
      },
    });
  return build([]);
}

const fakeFetch = async (url, init) => `${init.method} ${url}`;
const api = createApiClient("https://api.example.com", fakeFetch);

console.log(await api.users.get());                      // "GET https://api.example.com/users"
console.log(await api.users["42"].orders.post({ body: "{}" })); // "POST https://api.example.com/users/42/orders"
```

**Explanation:** the target is a function so the proxy supports both property access and calls. Returning `undefined` for `then` is crucial: without it, `await api.users` would treat the proxy as a thenable and hang. Such "magic" clients are concise but lose autocomplete and type safety unless paired with TypeScript types.

### Example 5: Pitfalls: identity, internal slots, and invariants

```javascript
const target = new Map([["a", 1]]);
const proxied = new Proxy(target, {});

try {
  proxied.get("a"); // Map methods need the real Map's internal slot
} catch (error) {
  console.log(error.constructor.name); // "TypeError" (Method Map.prototype.get called on incompatible receiver)
}

const bound = new Proxy(target, {
  get(obj, key) {
    const value = Reflect.get(obj, key, obj);
    return typeof value === "function" ? value.bind(obj) : value;
  },
});
console.log(bound.get("a"), bound === target); // 1 false

const frozen = Object.freeze({ id: 1 });
const lying = new Proxy(frozen, { get: () => 999 });
try {
  console.log(lying.id);
} catch (error) {
  console.log(error.name); // "TypeError" (invariant: non-writable, non-configurable property must report its real value)
}

const { proxy, revoke } = Proxy.revocable({ secret: "x" }, {});
revoke();
try {
  proxy.secret;
} catch (error) {
  console.log("revoked:", error.name); // "revoked: TypeError"
}
```

**Explanation:** built-ins with internal slots (`Map`, `Set`, `Date`, typed arrays) and objects with `#private` fields require binding methods to the real target. Proxies have a different identity than their targets. The engine enforces invariants so proxies cannot lie about frozen data. `Proxy.revocable` creates capabilities that can be cut off.

## 5. Real-World Use Cases

- **Reactivity:** Vue 3, MobX, Valtio, Solid stores.
- **Immutability helpers:** Immer drafts track mutations through proxies.
- **Testing:** spies and auto-mocks that record calls and property access.
- **ORMs and API clients:** dynamic property-based query builders.
- **Sandboxing and access control:** revocable proxies, membranes.

## 6. Common Interview Follow-Up Questions

**Q: Why use `Reflect` inside traps?**
A: It performs the default operation with correct semantics (receiver, setters, return values) and keeps code symmetric with trap signatures.

**Q: What are proxy invariants?**
A: Rules the engine enforces so proxies can't misreport non-configurable or non-extensible target state.

**Q: Are proxies slow?**
A: Slower than direct property access; fine for most app-level use, but avoid in hot loops.

**Q: Can you proxy a primitive?**
A: No. The target must be an object (including functions).

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting to return `true` from `set` (strict mode TypeError).
- **Mistake:** using `target[key]` instead of `Reflect.get(target, key, receiver)`.
- **Mistake:** proxying `Map`/`Date`/class instances with private fields without binding.
- **Mistake:** unintentionally creating thenables.
- **Best practice:** keep traps small and predictable; document proxy behavior clearly.

## 8. Key Takeaways

- Proxies intercept fundamental object operations via traps.
- `Reflect` provides the default behavior with matching signatures.
- The engine enforces invariants on proxy behavior.
- Uses include validation, reactivity, defaults, logging, and dynamic APIs.
- Watch out for performance, identity, internal slots, and private fields.

## References

- [MDN: Proxy](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy)
- [MDN: Reflect](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect)
- [MDN: Meta programming guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Meta_programming)
- [JavaScript.info: Proxy and Reflect](https://javascript.info/proxy)
- [Vue.js: Reactivity in Depth](https://vuejs.org/guide/extras/reactivity-in-depth.html)
