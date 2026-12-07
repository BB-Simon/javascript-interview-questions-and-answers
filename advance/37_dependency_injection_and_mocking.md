# Question 37: Dependency Injection and Mocking

## 1. Interview Question

What is dependency injection (DI), and why does it matter in JavaScript, where modules can simply import what they need? Compare constructor/parameter injection, composition roots, service containers, and module mocking (`vi.mock`/`jest.mock`). How do you design code that is easy to test without excessive mocking?

## 2. Short Interview Answer

**Dependency injection** means a unit **receives its dependencies from the outside** (as constructor arguments, function parameters, or context) instead of **creating or importing concrete implementations itself**. It is an application of **inversion of control**: the caller decides which implementation to use. Benefits: **testability** (pass fakes instead of real databases or HTTP clients), **flexibility** (swap implementations per environment or tenant), **explicit dependencies** (the signature documents what a unit needs), and **lifecycle control**. In JavaScript, the simplest and most common form is **manual DI**: factory functions or constructors accepting a `deps` object, all wired together in one place, the **composition root** (for example, `main.js` or the server bootstrap). **DI containers** (InversifyJS, tsyringe, NestJS, Awilix) automate wiring for large apps. The alternative, **module mocking** (`vi.mock("./db")`), replaces imported modules in tests; it works with code that imports dependencies directly but couples tests to file structure, relies on module-loader tricks (hoisting, ESM limitations), and leaks between tests if not reset. Best practice: inject **I/O boundaries** (database, HTTP, clock, randomness, logger), keep pure logic dependency-free, prefer **fakes** (simple working implementations) over deep mocks, and verify **behavior and outcomes** rather than every internal call.

## 3. Detailed Explanation

### Hard-wired vs injected dependencies

```mermaid
flowchart TB
    subgraph Hard["Hard-wired (imports concrete modules)"]
        S1["OrderService"] -->|"import db from './db'"| DB1[("Postgres")]
        S1 -->|"import stripe"| PAY1["Stripe SDK"]
        S1 -->|"Date.now()"| CLK1["System clock"]
    end
    subgraph Injected["Injected (composition root decides)"]
        ROOT["Composition root<br/>(main.js / test setup)"] -->|"creates & passes"| S2["createOrderService({ repo, payments, clock })"]
        ROOT --> R["repo: PostgresRepo | InMemoryRepo"]
        ROOT --> P["payments: StripeGateway | FakeGateway"]
        ROOT --> C["clock: systemClock | fixedClock"]
        R --> S2
        P --> S2
        C --> S2
    end

    classDef bad fill:#fecaca,stroke:#b91c1c,color:#000
    classDef good fill:#bbf7d0,stroke:#15803d,color:#000
    classDef root fill:#fde68a,stroke:#b45309,color:#000
    classDef dep fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class S1,DB1,PAY1,CLK1 bad
    class S2 good
    class ROOT root
    class R,P,C dep
```

**Reading the diagram:** a hard-wired service always uses real infrastructure, so tests need module mocking or real services. With injection, the composition root chooses implementations: production wiring in `main.js`, fake wiring in tests.

### Test doubles

| Double | Description | Example |
|---|---|---|
| Dummy | Passed but never used | `null` logger in a test that doesn't log |
| Stub | Returns canned answers | `getRate: () => 1.1` |
| Fake | Working lightweight implementation | In-memory repository |
| Spy | Records calls (may also delegate) | `vi.fn()` wrapped around a real function |
| Mock | Pre-programmed with expectations | `expect(mock).toHaveBeenCalledWith(...)` |

### DI approaches in JavaScript

| Approach | Pros | Cons |
|---|---|---|
| Parameter/constructor injection (manual) | Explicit, no magic, type-friendly | Wiring code grows in large apps |
| Context objects (`{ deps }`, request context) | Easy to extend | Can become a grab bag |
| DI container | Automatic wiring, lifetimes/scopes | Indirection, decorators/reflection |
| Module mocking | Works with direct imports | Couples tests to paths; ESM hoisting quirks |

## 4. Code Examples

### Example 1: Manual DI with factory functions

```javascript
function createOrderService({ orderRepo, payments, clock, logger }) {
  return {
    async placeOrder({ customerId, items }) {
      const total = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
      if (total <= 0) throw new Error("Order total must be positive");

      const charge = await payments.charge({ customerId, amountCents: total });
      const order = await orderRepo.save({
        customerId,
        items,
        total,
        chargeId: charge.id,
        createdAt: clock.now(),
      });
      logger.info("order placed", { orderId: order.id });
      return order;
    },
  };
}

// Composition root (production) would look like:
// const service = createOrderService({
//   orderRepo: createPostgresOrderRepo(pool),
//   payments: createStripeGateway(process.env.STRIPE_KEY),
//   clock: { now: () => new Date() },
//   logger: pino(),
// });
```

**Explanation:** the service depends on **interfaces** (objects with `save`, `charge`, `now`, `info`) rather than concrete modules. Its dependencies are visible in its signature.

### Example 2: Testing with fakes instead of mocks

```javascript
function createInMemoryOrderRepo() {
  const orders = new Map();
  let nextId = 1;
  return {
    async save(order) {
      const saved = { ...order, id: `ord_${nextId++}` };
      orders.set(saved.id, saved);
      return saved;
    },
    async findById(id) {
      return orders.get(id) ?? null;
    },
  };
}

function createFakePayments({ failWith } = {}) {
  const charges = [];
  return {
    charges,
    async charge(request) {
      if (failWith) throw new Error(failWith);
      const charge = { id: `ch_${charges.length + 1}`, ...request };
      charges.push(charge);
      return charge;
    },
  };
}

const fixedClock = { now: () => new Date("2025-01-01T00:00:00Z") };
const silentLogger = { info() {} };

// Test 1: happy path
const repo = createInMemoryOrderRepo();
const payments = createFakePayments();
const service = createOrderService({ orderRepo: repo, payments, clock: fixedClock, logger: silentLogger });

const order = await service.placeOrder({ customerId: "c1", items: [{ priceCents: 500, qty: 2 }] });
console.log(order.total, payments.charges.length, (await repo.findById(order.id)).chargeId); // 1000 1 "ch_1"

// Test 2: payment failure → nothing saved
const failingService = createOrderService({
  orderRepo: createInMemoryOrderRepo(),
  payments: createFakePayments({ failWith: "card_declined" }),
  clock: fixedClock,
  logger: silentLogger,
});
await failingService
  .placeOrder({ customerId: "c1", items: [{ priceCents: 500, qty: 1 }] })
  .catch((error) => console.log(error.message)); // "card_declined"

function createOrderService({ orderRepo, payments, clock, logger }) {
  return {
    async placeOrder({ customerId, items }) {
      const total = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
      if (total <= 0) throw new Error("Order total must be positive");
      const charge = await payments.charge({ customerId, amountCents: total });
      const saved = await orderRepo.save({ customerId, items, total, chargeId: charge.id, createdAt: clock.now() });
      logger.info("order placed", { orderId: saved.id });
      return saved;
    },
  };
}
```

**Explanation:** fakes behave like real implementations, so tests assert on **outcomes** (what was saved, what was charged) instead of on exact call sequences. Tests stay valid when internal implementation details change. The fakes can also be reused across many tests and even for local development.

### Example 3: Module mocking with Vitest (when code imports directly)

```javascript
// emailService.js
// import { sendMail } from "./mailer.js";
// export async function sendWelcome(user) {
//   await sendMail({ to: user.email, subject: "Welcome!" });
//   return true;
// }

// emailService.test.js
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./mailer.js", () => ({
  sendMail: vi.fn().mockResolvedValue({ id: "msg_1" }), // hoisted above imports
}));

import { sendMail } from "./mailer.js";
import { sendWelcome } from "./emailService.js";

describe("sendWelcome", () => {
  beforeEach(() => vi.clearAllMocks()); // avoid leaking calls between tests

  it("sends a welcome email", async () => {
    await sendWelcome({ email: "ada@example.com" });
    expect(sendMail).toHaveBeenCalledWith({ to: "ada@example.com", subject: "Welcome!" });
  });
});
```

**Explanation:** `vi.mock` (or `jest.mock`) replaces a module in the module registry. It is convenient for legacy code, but the test depends on the module path and on hoisting behavior, and over-specifying calls makes tests brittle. Use it at true boundaries (mailer, HTTP), not for internal helpers.

### Example 4: Injecting time and randomness

```javascript
function createTokenService({ clock = { now: () => Date.now() }, random = Math.random } = {}) {
  return {
    issue(userId, ttlMs = 60_000) {
      const token = `${userId}.${Math.floor(random() * 1e9).toString(36)}`;
      return { token, expiresAt: clock.now() + ttlMs };
    },
    isExpired(issued) {
      return clock.now() >= issued.expiresAt;
    },
  };
}

let fakeNow = 1_000;
const tokens = createTokenService({ clock: { now: () => fakeNow }, random: () => 0.5 });

const issued = tokens.issue("u1", 500);
console.log(issued);                    // { token: 'u1.89oqgw', expiresAt: 1500 }
console.log(tokens.isExpired(issued));  // false
fakeNow = 2_000;
console.log(tokens.isExpired(issued));  // true
```

**Explanation:** time and randomness are hidden inputs. Injecting them makes tests deterministic without global fake timers. Defaults keep the production call site simple. (Real tokens should use `crypto.randomUUID()`/`crypto.getRandomValues`, not `Math.random`.)

### Example 5: A tiny DI container with lifetimes

```javascript
function createContainer() {
  const registrations = new Map();
  const singletons = new Map();

  return {
    register(name, factory, { lifetime = "singleton" } = {}) {
      registrations.set(name, { factory, lifetime });
      return this;
    },
    resolve(name) {
      const registration = registrations.get(name);
      if (!registration) throw new Error(`No registration for "${name}"`);
      if (registration.lifetime === "singleton") {
        if (!singletons.has(name)) singletons.set(name, registration.factory(this));
        return singletons.get(name);
      }
      return registration.factory(this); // transient
    },
  };
}

const container = createContainer()
  .register("config", () => ({ dbUrl: "postgres://localhost/app" }))
  .register("db", (c) => ({ url: c.resolve("config").dbUrl, query: async () => [] }))
  .register("userRepo", (c) => ({ db: c.resolve("db"), findAll: () => c.resolve("db").query() }), {
    lifetime: "transient",
  });

const repoA = container.resolve("userRepo");
const repoB = container.resolve("userRepo");
console.log(repoA !== repoB, repoA.db === repoB.db, repoA.db.url); // true true "postgres://localhost/app"
```

**Explanation:** containers centralize wiring and manage lifetimes (singleton, transient, per-request scoped). Libraries like Awilix and NestJS add auto-resolution and scopes. For small and medium apps, a hand-written composition root is often clearer.

## 5. Real-World Use Cases

- **Backend services:** injecting repositories, queues, caches, and external API clients.
- **Frontend:** React Context as DI for API clients, feature flags, and analytics.
- **Testing:** in-memory fakes for repositories; fixed clocks; fake HTTP with MSW.
- **Multi-tenant or multi-environment apps:** different implementations per tenant/region.
- **Frameworks:** NestJS and Angular use DI containers as a core concept.

## 6. Common Interview Follow-Up Questions

**Q: Why use DI if JavaScript can mock modules?**
A: DI makes dependencies explicit and swappable without loader tricks; tests don't depend on file paths or hoisting.

**Q: What is a composition root?**
A: The single place where the application's object graph is assembled with concrete implementations.

**Q: What's the difference between a fake and a mock?**
A: A fake is a working simplified implementation; a mock is configured with expectations about how it is called.

**Q: What's the risk of over-mocking?**
A: Tests that mirror implementation details, break on refactors, and pass even when the real integration is broken.

## 7. Common Mistakes and Best Practices

- **Mistake:** injecting everything, including pure helper functions.
- **Mistake:** asserting every internal call (brittle tests).
- **Mistake:** global singletons imported everywhere (hidden coupling).
- **Mistake:** not resetting module mocks between tests.
- **Best practice:** inject I/O boundaries; keep core logic pure.
- **Best practice:** prefer fakes and outcome-based assertions; add integration tests for real adapters.

## 8. Key Takeaways

- DI passes dependencies in; the composition root chooses implementations.
- It improves testability, flexibility, and clarity of dependencies.
- Manual DI with factories is simple and effective in JavaScript.
- Module mocking works but couples tests to structure; use it at boundaries.
- Prefer fakes and behavior-focused tests over heavy mocking.

## References

- [Martin Fowler: Inversion of Control Containers and the Dependency Injection pattern](https://martinfowler.com/articles/injection.html)
- [Martin Fowler: Mocks Aren't Stubs](https://martinfowler.com/articles/mocksArentStubs.html)
- [Vitest: Mocking](https://vitest.dev/guide/mocking)
- [Jest: Manual Mocks](https://jestjs.io/docs/manual-mocks)
- [Awilix (GitHub)](https://github.com/jeffijoe/awilix)
