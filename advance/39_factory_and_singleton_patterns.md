# Question 39: Factory and Singleton Patterns

## 1. Interview Question

Explain the Factory and Singleton patterns in JavaScript. How do factory functions, static factory methods, and abstract factories differ from constructors? How are singletons implemented with ES modules, and why are they often considered an anti-pattern? What are the alternatives?

## 2. Short Interview Answer

A **factory** is any function or method that **creates and returns objects**, hiding the details of construction: which class to instantiate, how to configure it, or whether to reuse an existing instance. In JavaScript, **factory functions** (`createUser(data)`) are idiomatic: no `new`, no `this` binding issues, easy privacy through closures, and the ability to return different implementations behind one interface. **Static factory methods** (`Money.fromCents`, `Temporal.PlainDate.from`) give named, validating constructors. An **abstract factory** creates **families of related objects** (for example, UI components for a theme, or repositories for a storage backend). A **singleton** ensures **one instance** with a global access point. In JavaScript, the simplest singleton is a **module-level instance**: ES modules are evaluated once and cached, so `export const db = createDb()` is shared by all importers. Singletons are often called an **anti-pattern** because they introduce **hidden global state**, **tight coupling**, **test interference** (state leaking between tests), and **lifecycle problems** (initialization order, configuration, multiple instances in different bundles or realms). Better alternatives: create instances in a **composition root** and **inject** them, or use factories with explicit lifetime management.

## 3. Detailed Explanation

### Factory variants

```mermaid
flowchart LR
    C["Caller"] --> FF["Factory function<br/>createLogger(options)"]
    C --> SF["Static factory<br/>Money.fromDecimal(19.99, 'USD')"]
    C --> AF["Abstract factory<br/>storageFactory.createRepo()<br/>storageFactory.createCache()"]
    FF --> P1["ConsoleLogger | JsonLogger | NoopLogger"]
    SF --> P2["Money instance (validated)"]
    AF --> P3["Family: Postgres repo + Redis cache<br/>or InMemory repo + Map cache"]

    classDef caller fill:#fde68a,stroke:#b45309,color:#000
    classDef factory fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef product fill:#bbf7d0,stroke:#15803d,color:#000
    class C caller
    class FF,SF,AF factory
    class P1,P2,P3 product
```

**Reading the diagram:** callers request objects through factories (blue) and receive products (green) without knowing concrete classes. An abstract factory guarantees that related products are compatible with each other.

### Constructors vs factories

| | `new Class()` | Factory function |
|---|---|---|
| Return type | Always a new instance of that class | Any object: subtype, cached instance, proxy |
| Naming | Class name only | Descriptive (`fromJSON`, `createTestUser`) |
| `this` pitfalls | Forgetting `new`, method detachment | None (closures) |
| Privacy | `#private` fields | Closures |
| `instanceof` | Works | Not applicable unless returning class instances |
| Async creation | Constructors can't be async | `async function create()` works |

### Singleton trade-offs

| Benefit | Cost |
|---|---|
| One shared resource (connection pool, cache) | Hidden dependency: any module can import and mutate it |
| Simple access | Hard to substitute in tests; state leaks between tests |
| Lazy initialization possible | Initialization order and configuration problems |
| — | Duplicate "singletons" with multiple package versions, bundles, or realms |

## 4. Code Examples

### Example 1: Factory function returning different implementations

```javascript
function createLogger({ format = "text", level = "info", sink = console.log } = {}) {
  const levels = ["debug", "info", "warn", "error"];
  const minimum = levels.indexOf(level);

  const formatters = {
    text: (lvl, msg, meta) => `[${lvl.toUpperCase()}] ${msg}${meta ? ` ${JSON.stringify(meta)}` : ""}`,
    json: (lvl, msg, meta) => JSON.stringify({ level: lvl, msg, ...meta }),
  };
  const formatter = formatters[format];
  if (!formatter) throw new RangeError(`Unknown format: ${format}`);

  const log = (lvl) => (msg, meta) => {
    if (levels.indexOf(lvl) >= minimum) sink(formatter(lvl, msg, meta));
  };

  return Object.freeze({
    debug: log("debug"),
    info: log("info"),
    warn: log("warn"),
    error: log("error"),
    child: (bindings) =>
      createLogger({ format, level, sink: (line) => sink(format === "json" ? line : `${line} ${JSON.stringify(bindings)}`) }),
  });
}

const logger = createLogger({ format: "json", level: "info" });
logger.debug("hidden");                          // filtered out
logger.info("user created", { userId: 7 });      // {"level":"info","msg":"user created","userId":7}
createLogger().warn("disk almost full");         // [WARN] disk almost full
```

**Explanation:** callers get a consistent logger API regardless of format. Methods are closures, so `const { info } = logger; info("x")` works without `bind`.

### Example 2: Static factory methods with validation and async creation

```javascript
class Temperature {
  #celsius;
  constructor(celsius) {
    if (!Number.isFinite(celsius) || celsius < -273.15) throw new RangeError("Invalid temperature");
    this.#celsius = celsius;
  }
  static fromCelsius(c) {
    return new Temperature(c);
  }
  static fromFahrenheit(f) {
    return new Temperature(((f - 32) * 5) / 9);
  }
  get celsius() {
    return Math.round(this.#celsius * 10) / 10;
  }
}

class Database {
  #connection;
  constructor(connection) {
    this.#connection = connection; // constructor stays synchronous
  }
  static async connect(url) {
    const connection = await Promise.resolve({ url, connected: true }); // e.g. await driver.connect(url)
    return new Database(connection);
  }
  get isConnected() {
    return this.#connection.connected;
  }
}

console.log(Temperature.fromFahrenheit(212).celsius); // 100
const db = await Database.connect("postgres://localhost/app");
console.log(db.isConnected); // true
```

**Explanation:** named factories clarify units and intent (`fromFahrenheit`). Constructors cannot be `async`, so async initialization belongs in a static factory that returns a fully ready instance.

### Example 3: Abstract factory for environment-specific families

```javascript
const inMemoryInfrastructure = () => {
  const store = new Map();
  return {
    createUserRepository: () => ({
      save: async (user) => (store.set(user.id, user), user),
      findById: async (id) => store.get(id) ?? null,
    }),
    createCache: () => {
      const cache = new Map();
      return { get: async (k) => cache.get(k), set: async (k, v) => void cache.set(k, v) };
    },
  };
};

// const postgresInfrastructure = (pool, redis) => ({ createUserRepository: ..., createCache: ... });

function createApp(infrastructure) {
  const users = infrastructure.createUserRepository();
  const cache = infrastructure.createCache();
  return {
    async getUser(id) {
      const cached = await cache.get(id);
      if (cached) return { ...cached, fromCache: true };
      const user = await users.findById(id);
      if (user) await cache.set(id, user);
      return user;
    },
    register: (user) => users.save(user),
  };
}

const app = createApp(inMemoryInfrastructure());
await app.register({ id: "u1", name: "Ada" });
console.log(await app.getUser("u1")); // { id: 'u1', name: 'Ada' }
console.log(await app.getUser("u1")); // { id: 'u1', name: 'Ada', fromCache: true }
```

**Explanation:** the app asks the factory for a compatible family of components. Switching between in-memory (tests, local dev) and production infrastructure is one line at the composition root.

### Example 4: Module singleton and its testing problem

```javascript
// counterStore.js (module singleton: evaluated once, shared by all importers)
const state = { count: 0 };
export const counterStore = {
  increment: () => ++state.count,
  get count() {
    return state.count;
  },
};

// In tests, every test file importing counterStore shares the same state:
counterStore.increment();
counterStore.increment();
console.log(counterStore.count); // 2 (a later test would start at 2, not 0)

// ✅ Export a factory as well, and create the shared instance in one place
export function createCounterStore(initial = 0) {
  let count = initial;
  return { increment: () => ++count, get count() { return count; } };
}
const isolated = createCounterStore();
isolated.increment();
console.log(isolated.count); // 1 (independent instance per test)
```

**Explanation:** module caching makes singletons trivial but also makes state global across the whole process (and across tests in the same worker). Exporting the factory lets tests and alternative environments create isolated instances.

### Example 5: Lazy singleton with safe concurrent initialization

```javascript
function lazySingleton(factory) {
  let instancePromise = null;
  return {
    get() {
      instancePromise ??= factory().catch((error) => {
        instancePromise = null; // allow retry after failure
        throw error;
      });
      return instancePromise;
    },
    reset() {
      instancePromise = null; // useful in tests
    },
  };
}

let created = 0;
const dbPool = lazySingleton(async () => {
  created++;
  await new Promise((r) => setTimeout(r, 10)); // e.g. connecting
  return { id: created };
});

const [a, b] = await Promise.all([dbPool.get(), dbPool.get()]);
console.log(a === b, created); // true 1 (concurrent callers share one initialization)
```

**Explanation:** caching the **promise** rather than the instance prevents two concurrent callers from both creating a connection pool (an initialization race). Resetting on failure avoids caching a rejected promise forever.

## 5. Real-World Use Cases

- **Factories:** `createStore` (Redux), `createApp` (Vue), `createServer` (Node.js `http`), `createClient` (Redis, Supabase), test data builders (`createTestUser`).
- **Static factories:** `Array.from`, `Promise.resolve`, `Object.fromEntries`, `Response.json`.
- **Abstract factories:** theming systems, cross-platform UI kits, storage backends.
- **Singletons (used carefully):** database connection pools, configuration loaded once, loggers, Prisma client in development hot-reload setups.

## 6. Common Interview Follow-Up Questions

**Q: Why are factory functions popular in JavaScript?**
A: They avoid `new`/`this` pitfalls, enable closures for privacy, can return any implementation, and can be async.

**Q: How do you implement a singleton in JavaScript?**
A: Export an instance from an ES module (evaluated once) or use a lazily initialized module-scoped variable.

**Q: Why are singletons considered an anti-pattern?**
A: They are hidden global state: they couple modules, complicate testing, and hide lifecycle and configuration issues.

**Q: Can a module singleton exist twice?**
A: Yes: with duplicate package versions in `node_modules`, different bundles, separate realms (iframes, workers), or cache-busted imports.

## 7. Common Mistakes and Best Practices

- **Mistake:** singletons holding mutable request-specific state on a server.
- **Mistake:** caching a rejected initialization promise forever.
- **Mistake:** async work inside constructors.
- **Best practice:** create shared instances at the composition root and inject them.
- **Best practice:** use static factories for named, validated, or async construction.

## 8. Key Takeaways

- Factories encapsulate object creation and can return any implementation.
- Static factories give named, validated, and async construction.
- Abstract factories produce compatible families of objects.
- ES modules make singletons easy but introduce global state.
- Prefer explicit instance creation and injection over hidden singletons.

## References

- [Refactoring.Guru: Factory Method](https://refactoring.guru/design-patterns/factory-method)
- [Refactoring.Guru: Abstract Factory](https://refactoring.guru/design-patterns/abstract-factory)
- [Refactoring.Guru: Singleton](https://refactoring.guru/design-patterns/singleton)
- [Patterns.dev: Singleton Pattern](https://www.patterns.dev/vanilla/singleton-pattern)
- [Patterns.dev: Factory Pattern](https://www.patterns.dev/vanilla/factory-pattern)
