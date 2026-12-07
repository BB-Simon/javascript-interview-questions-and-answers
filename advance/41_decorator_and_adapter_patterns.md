# Question 41: Decorator and Adapter Patterns

## 1. Interview Question

Explain the Decorator and Adapter patterns. How are decorators implemented in JavaScript with higher-order functions, object wrapping, and the TC39 decorators syntax (`@decorator`)? How does an adapter differ from a decorator and a facade, and where are these patterns used in real systems?

## 2. Short Interview Answer

A **Decorator** wraps an object or function to **add behavior while keeping the same interface**, so callers don't notice the wrapper. Decorators can be **stacked** (logging + caching + retries) and avoid subclass explosions. In JavaScript, the most common form is the **higher-order function**: `withRetry(fetchUser)` returns a function with the same signature that adds retries. Objects can be decorated by **wrapping** (delegating to the inner object) or with **proxies**. **TC39 decorators** (Stage 3, supported by TypeScript 5+ and Babel; arriving natively in engines) provide `@decorator` syntax for **classes, methods, accessors, and fields**: a method decorator receives the original method and a context object (`{ kind, name, addInitializer, ... }`) and returns a replacement. An **Adapter** **converts one interface into another** that the client expects: for example, wrapping a third-party SDK, a legacy callback API, or a different response shape so the rest of the app uses your own interface. Key difference: **decorator = same interface, extra behavior; adapter = different interface, same behavior; facade = simpler interface over a complex subsystem**. Adapters are central to **ports-and-adapters architecture** and to isolating vendor dependencies.

## 3. Detailed Explanation

### Decorator stacking vs adapter translation

```mermaid
flowchart LR
    subgraph Decorators["Decorator chain (same interface: fetchUser(id))"]
        C1["caller"] --> L["withLogging"] --> CA["withCache"] --> R["withRetry"] --> F["fetchUser(id)"]
    end
    subgraph Adapter["Adapter (interface translation)"]
        C2["app code<br/>payments.charge({ amountCents, customerId })"] --> AD["StripeAdapter"]
        AD -->|"stripe.paymentIntents.create(<br/>{ amount, currency, customer })"| SDK["Stripe SDK"]
    end

    classDef caller fill:#fde68a,stroke:#b45309,color:#000
    classDef deco fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef core fill:#bbf7d0,stroke:#15803d,color:#000
    classDef adapter fill:#e9d5ff,stroke:#7e22ce,color:#000
    class C1,C2 caller
    class L,CA,R deco
    class F,SDK core
    class AD adapter
```

**Reading the diagram:** each decorator has the same shape as the function it wraps, so they can be stacked in any order. The adapter sits between two different interfaces and translates calls and results.

### Related structural patterns

| Pattern | Interface seen by client | Purpose |
|---|---|---|
| Decorator | Same as wrapped object | Add responsibilities (cache, log, retry, auth) |
| Adapter | Target interface (different from adaptee) | Make incompatible interfaces work together |
| Facade | New, simplified interface | Hide subsystem complexity |
| Proxy (pattern) | Same as subject | Control access (lazy loading, permissions, remote) |

### TC39 decorator context (Stage 3)

| `context.kind` | Decorates | Return value replaces |
|---|---|---|
| `"class"` | Class | The class |
| `"method"` | Method | The method |
| `"getter"` / `"setter"` | Accessor | The accessor function |
| `"field"` | Field | An initializer transform `(initialValue) => newValue` |
| `"accessor"` | `accessor` auto-accessor | `{ get, set, init }` |

## 4. Code Examples

### Example 1: Function decorators (higher-order functions)

```javascript
const withLogging = (fn, log = console.log) =>
  async function logged(...args) {
    const start = Date.now();
    try {
      const result = await fn.apply(this, args);
      log(`${fn.name}(${args.join(", ")}) ok in ${Date.now() - start}ms`);
      return result;
    } catch (error) {
      log(`${fn.name}(${args.join(", ")}) failed: ${error.message}`);
      throw error;
    }
  };

const withRetry = (fn, { retries = 2 } = {}) =>
  async function retried(...args) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fn.apply(this, args);
      } catch (error) {
        if (attempt >= retries) throw error;
      }
    }
  };

const withCache = (fn, cache = new Map()) =>
  async function cached(key) {
    if (!cache.has(key)) cache.set(key, fn.call(this, key).catch((e) => (cache.delete(key), Promise.reject(e))));
    return cache.get(key);
  };

let calls = 0;
async function fetchUser(id) {
  calls++;
  if (calls === 1) throw new Error("network blip"); // first call fails
  return { id, name: "Ada" };
}

const getUser = withLogging(withCache(withRetry(fetchUser)), (line) => console.log(line.replace(/\d+ms/, "Xms")));
console.log(await getUser(1)); // logs "cached(1) ok in Xms", then { id: 1, name: 'Ada' }
console.log(await getUser(1)); // logs again (logging is outermost), but served from cache: no new fetch
console.log(calls);            // 2 (one failure + one success)
```

**Explanation:** each decorator preserves the `(id) => Promise<user>` signature, so they compose freely. Order matters: the cache wraps the retry, so a cached result already includes retry behavior; logging is outermost to measure total time. The cache stores promises (deduplicating concurrent calls) and evicts failures.

### Example 2: Object decorator by delegation

```javascript
function createFileStorage() {
  const files = new Map();
  return {
    async read(path) {
      if (!files.has(path)) throw new Error(`ENOENT: ${path}`);
      return files.get(path);
    },
    async write(path, data) {
      files.set(path, data);
    },
  };
}

// Decorator: adds encryption-like transformation, same interface
function withEncoding(storage, { encode, decode }) {
  return {
    ...storage, // delegate any other methods unchanged
    read: async (path) => decode(await storage.read(path)),
    write: (path, data) => storage.write(path, encode(data)),
  };
}

// Decorator: adds metrics, same interface
function withMetrics(storage, metrics) {
  return {
    ...storage,
    read: (path) => (metrics.reads++, storage.read(path)),
    write: (path, data) => (metrics.writes++, storage.write(path, data)),
  };
}

const raw = createFileStorage();
const metrics = { reads: 0, writes: 0 };
const toBase64 = (s) => Buffer.from(s).toString("base64");
const fromBase64 = (s) => Buffer.from(s, "base64").toString();
const storage = withMetrics(withEncoding(raw, { encode: toBase64, decode: fromBase64 }), metrics);

await storage.write("/notes.txt", "secret plans");
console.log(await raw.read("/notes.txt"));     // "c2VjcmV0IHBsYW5z" (stored encoded)
console.log(await storage.read("/notes.txt")); // "secret plans"
console.log(metrics);                          // { reads: 1, writes: 1 }
```

**Explanation:** the client uses `storage` exactly like the raw storage. New capabilities are added by composition instead of creating `EncodedMeteredFileStorage` subclasses for every combination.

### Example 3: TC39 method decorators (TypeScript 5+/Babel syntax)

```typescript
// Requires TypeScript 5+ ("experimentalDecorators": false) or Babel's 2023-11 decorators plugin.
function logged(originalMethod, context) {
  const name = String(context.name);
  return function (...args) {
    console.log(`→ ${name}(${args.join(", ")})`);
    const result = originalMethod.call(this, ...args);
    console.log(`← ${name} = ${result}`);
    return result;
  };
}

function bound(originalMethod, context) {
  context.addInitializer(function () {
    this[context.name] = this[context.name].bind(this); // runs per instance
  });
}

class Calculator {
  factor = 2;

  @logged
  @bound
  scale(value) {
    return value * this.factor;
  }
}

const { scale } = new Calculator();
scale(21);
// → scale(21)
// ← scale = 42
```

**Explanation:** a method decorator receives the method and a context, and returns a replacement. Decorators apply bottom-up (`@bound` first, then `@logged`). `addInitializer` runs code during construction, here binding the method so it can be detached safely. Note that this new standard differs from TypeScript's legacy `experimentalDecorators` (used by older Angular and NestJS code), which had a different signature.

### Example 4: Adapter for a third-party SDK

```javascript
// Our app's port (the interface the rest of the code depends on)
// payments.charge({ customerId, amountCents, currency }) → { id, status: "succeeded" | "failed" }

// Fake vendor SDK with a different interface
const vendorSdk = {
  payments: {
    async createIntent({ amount, currency, customer, confirm }) {
      return { intent_id: `pi_${customer}_${amount}`, state: confirm && amount < 100_000 ? "SUCCEEDED" : "REQUIRES_ACTION" };
    },
  },
};

function createVendorPaymentsAdapter(sdk) {
  const statusMap = { SUCCEEDED: "succeeded", REQUIRES_ACTION: "failed" };
  return {
    async charge({ customerId, amountCents, currency = "usd" }) {
      const response = await sdk.payments.createIntent({
        amount: amountCents,
        currency: currency.toUpperCase(),
        customer: customerId,
        confirm: true,
      });
      return { id: response.intent_id, status: statusMap[response.state] ?? "failed" };
    },
  };
}

const payments = createVendorPaymentsAdapter(vendorSdk);
console.log(await payments.charge({ customerId: "c1", amountCents: 2500 }));    // { id: 'pi_c1_2500', status: 'succeeded' }
console.log(await payments.charge({ customerId: "c1", amountCents: 500_000 })); // { id: 'pi_c1_500000', status: 'failed' }
```

**Explanation:** the adapter translates names, units, casing, and status values. If the vendor changes or is replaced, only the adapter changes; the domain code and its tests keep using `charge`.

### Example 5: Adapting callback APIs and different data shapes

```javascript
import { promisify } from "node:util";

// Legacy callback API → promise interface
function legacyGeocode(address, callback) {
  setTimeout(() => {
    if (!address) callback(new Error("Empty address"));
    else callback(null, { lat_deg: 51.5, lng_deg: -0.12, formatted: address.toUpperCase() });
  }, 5);
}
const geocodeAsync = promisify(legacyGeocode);

// Shape adapter: vendor response → our domain model
const toLocation = (raw) => ({ latitude: raw.lat_deg, longitude: raw.lng_deg, label: raw.formatted });

const geocode = async (address) => toLocation(await geocodeAsync(address));
console.log(await geocode("10 downing st"));
// { latitude: 51.5, longitude: -0.12, label: '10 DOWNING ST' }
await geocode("").catch((error) => console.log(error.message)); // "Empty address"
```

**Explanation:** `util.promisify` is a ready-made adapter from Node-style callbacks to promises. Mapping response shapes at the boundary keeps vendor field names out of the rest of the codebase.

## 5. Real-World Use Cases

- **Decorators:** Express/Koa middleware, React higher-order components, `memoize`/`debounce`/`retry` wrappers, NestJS and Angular decorators, MobX `@observable`/`@action`.
- **Adapters:** payment/email/SMS provider wrappers, storage adapters (S3 vs local disk), database drivers behind a repository interface, `util.promisify`, API response mappers, Auth.js database adapters.
- **Facades:** SDK entry points that hide complex subsystems (`createClient()`).

## 6. Common Interview Follow-Up Questions

**Q: Decorator vs inheritance?**
A: Decorators add behavior at runtime by composition and can be combined freely; inheritance fixes combinations at definition time and can explode into many subclasses.

**Q: Decorator vs adapter vs facade?**
A: Decorator keeps the interface and adds behavior; adapter changes the interface to match what clients expect; facade simplifies a complex subsystem.

**Q: Are `@decorators` standard JavaScript?**
A: The TC39 decorators proposal is at Stage 3 and is supported by TypeScript 5+ and Babel; native engine support is in progress. Legacy TypeScript `experimentalDecorators` use a different API.

**Q: Does decorator order matter?**
A: Yes. For example, caching outside a retry caches the final result, while retrying outside a cache retries cache lookups.

## 7. Common Mistakes and Best Practices

- **Mistake:** decorators that change the signature or return type (breaking callers).
- **Mistake:** losing `this` (use `fn.apply(this, args)` in wrappers).
- **Mistake:** leaking vendor types/shapes through adapters.
- **Mistake:** mixing legacy and standard decorator semantics.
- **Best practice:** keep each decorator focused on one concern; document stacking order.
- **Best practice:** put adapters at system boundaries and test them with contract tests.

## 8. Key Takeaways

- Decorators add behavior while preserving the interface; they compose.
- Higher-order functions are JavaScript's most natural decorators.
- TC39 decorators provide standard `@` syntax with a context object.
- Adapters translate between interfaces to isolate third-party or legacy code.
- Distinguish decorator, adapter, facade, and proxy by their intent.

## References

- [Refactoring.Guru: Decorator](https://refactoring.guru/design-patterns/decorator)
- [Refactoring.Guru: Adapter](https://refactoring.guru/design-patterns/adapter)
- [TC39: Decorators proposal](https://github.com/tc39/proposal-decorators)
- [TypeScript 5.0 release notes: Decorators](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html#decorators)
- [Node.js: util.promisify](https://nodejs.org/api/util.html#utilpromisifyoriginal)
