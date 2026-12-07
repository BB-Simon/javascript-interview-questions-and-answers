# Question 38: SOLID Principles in JavaScript

## 1. Interview Question

Explain the SOLID principles and show how each applies to JavaScript, a dynamically typed, multi-paradigm language with modules, closures, and duck typing. Where do the principles help, and where can they be over-applied?

## 2. Short Interview Answer

SOLID is five design principles for maintainable code. **S – Single Responsibility:** a module should have **one reason to change**, so separate concerns like validation, persistence, formatting, and transport. **O – Open/Closed:** code should be **open for extension, closed for modification**: add behavior through new strategies, plugins, or handlers rather than editing a growing `switch`. **L – Liskov Substitution:** anything that claims to implement a contract must be **usable wherever that contract is expected** without surprises (same inputs accepted, same guarantees, no unexpected exceptions); in JavaScript this applies to **duck-typed interfaces**, not just subclasses. **I – Interface Segregation:** clients should not depend on methods they don't use, so prefer **small, focused interfaces** (or function parameters) over large "god objects". **D – Dependency Inversion:** high-level policy should depend on **abstractions**, with concrete details (database, HTTP) **injected** at the composition root. In JavaScript, these map naturally to **small modules and functions, higher-order functions and strategy maps, duck-typed contracts (often expressed as TypeScript interfaces), and dependency injection**. Over-application leads to needless layers, tiny classes, and premature abstraction; apply SOLID where change is likely and pain is real.

## 3. Detailed Explanation

### SOLID at a glance

| Principle | Smell it fixes | JavaScript tools |
|---|---|---|
| SRP | Module changes for many unrelated reasons | Separate modules/functions; functional core |
| OCP | Ever-growing `switch`/`if` chains | Strategy maps, plugins, event handlers, middleware |
| LSP | Subtypes that throw "not supported" or change meaning | Honest contracts, composition over inheritance |
| ISP | Clients forced to stub unused methods | Small interfaces, pass only needed functions |
| DIP | Business logic importing infrastructure | Dependency injection, ports and adapters |

### Dependency inversion (ports and adapters)

```mermaid
flowchart TB
    subgraph Core["Domain / application core (high-level policy)"]
        UC["checkout use case"]
        PORT1["Port: PaymentGateway<br/>{ charge(amount) }"]
        PORT2["Port: OrderRepository<br/>{ save(order) }"]
        UC --> PORT1
        UC --> PORT2
    end
    subgraph Infra["Infrastructure (low-level details)"]
        A1["StripeAdapter"]
        A2["PostgresOrderRepository"]
        A3["InMemoryOrderRepository (tests)"]
    end
    A1 -.->|"implements"| PORT1
    A2 -.->|"implements"| PORT2
    A3 -.->|"implements"| PORT2

    classDef core fill:#bbf7d0,stroke:#15803d,color:#000
    classDef port fill:#fde68a,stroke:#b45309,color:#000
    classDef infra fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class UC core
    class PORT1,PORT2 port
    class A1,A2,A3 infra
```

**Reading the diagram:** the core defines the contracts it needs (yellow ports); infrastructure implements them. Source-code dependencies point **toward** the core, so business rules never import Stripe or Postgres, and implementations can be swapped.

## 4. Code Examples

### Example 1: Single Responsibility

```javascript
// ❌ One function: parsing, validation, persistence, and email
// async function registerUser(req) { /* parse body, validate, hash, insert SQL, send email, format response */ }

// ✅ Separate responsibilities, each with one reason to change
const parseRegistration = (body) => ({
  email: String(body.email ?? "").trim().toLowerCase(),
  password: String(body.password ?? ""),
});

const validateRegistration = ({ email, password }) => {
  const errors = [];
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) errors.push("Invalid email");
  if (password.length < 12) errors.push("Password must be at least 12 characters");
  return errors;
};

async function registerUser(body, { users, hasher, mailer }) {
  const input = parseRegistration(body);
  const errors = validateRegistration(input);
  if (errors.length) return { ok: false, errors };
  const user = await users.create({ email: input.email, passwordHash: await hasher.hash(input.password) });
  await mailer.sendWelcome(user.email);
  return { ok: true, userId: user.id };
}

console.log(validateRegistration(parseRegistration({ email: " ADA@x.io ", password: "short" })));
// ['Password must be at least 12 characters']
```

**Explanation:** validation rules, persistence, hashing, and email delivery change for different reasons and are owned by different modules. Each can be tested and modified independently.

### Example 2: Open/Closed with a strategy registry

```javascript
// ❌ Every new format requires editing this function
function exportReportClosed(rows, format) {
  switch (format) {
    case "csv": return rows.map((r) => Object.values(r).join(",")).join("\n");
    case "json": return JSON.stringify(rows);
    default: throw new Error(`Unsupported format ${format}`);
  }
}

// ✅ New formats are added by registration, not modification
const exporters = new Map([
  ["csv", (rows) => rows.map((r) => Object.values(r).join(",")).join("\n")],
  ["json", (rows) => JSON.stringify(rows)],
]);

const registerExporter = (format, fn) => exporters.set(format, fn);
function exportReport(rows, format) {
  const exporter = exporters.get(format);
  if (!exporter) throw new Error(`Unsupported format ${format}`);
  return exporter(rows);
}

registerExporter("markdown", (rows) =>
  rows.map((r) => `| ${Object.values(r).join(" | ")} |`).join("\n")
);

const rows = [{ name: "Ada", score: 90 }];
console.log(exportReport(rows, "csv"), exportReportClosed(rows, "json")); // "Ada,90" '[{"name":"Ada","score":90}]'
console.log(exportReport(rows, "markdown"));                               // "| Ada | 90 |"
```

**Explanation:** the core function is closed to modification; plugins extend it. This is how ESLint rules, Babel plugins, and webpack loaders work.

### Example 3: Liskov Substitution with duck-typed contracts

```javascript
// Contract: cache.get(key) → value | undefined; cache.set(key, value) → void; never throws for normal keys
class MemoryCache {
  #map = new Map();
  get(key) { return this.#map.get(key); }
  set(key, value) { this.#map.set(key, value); }
}

// ❌ Violates the contract: throws for operations callers rely on
class ReadOnlyCache extends MemoryCache {
  set() { throw new Error("Not supported"); }
}

// ✅ Honors the contract while changing behavior
class NullCache {
  get() { return undefined; } // always a miss
  set() {}                    // accepted, ignored
}

async function getUserCached(id, cache, loadUser) {
  const cached = cache.get(id);
  if (cached) return cached;
  const user = await loadUser(id);
  cache.set(id, user); // works with ANY valid cache
  return user;
}

const load = async (id) => ({ id });
console.log(await getUserCached(1, new MemoryCache(), load)); // { id: 1 }
console.log(await getUserCached(1, new NullCache(), load));   // { id: 1 }
await getUserCached(1, new ReadOnlyCache(), load).catch((e) => console.log("LSP violation:", e.message));
// "LSP violation: Not supported"
```

**Explanation:** `ReadOnlyCache` "is a" `MemoryCache` by inheritance but cannot be substituted safely. `NullCache` shares no base class yet is a valid substitute. In JavaScript, LSP is about honoring behavioral contracts, whether via inheritance or duck typing.

### Example 4: Interface Segregation

```javascript
// ❌ A fat dependency: the report function only needs to read orders,
// but callers must provide (or stub) a full repository with 10+ methods.
// function buildRevenueReport(orderRepository) { ... orderRepository.findPaidBetween(...) ... }

// ✅ Depend only on what you use: here, a single function
async function buildRevenueReport(findPaidOrdersBetween, { from, to }) {
  const orders = await findPaidOrdersBetween(from, to);
  return orders.reduce((total, order) => total + order.totalCents, 0);
}

const fakeFinder = async () => [{ totalCents: 1500 }, { totalCents: 2500 }];
console.log(await buildRevenueReport(fakeFinder, { from: "2025-01-01", to: "2025-01-31" })); // 4000
```

**Explanation:** a function parameter is the smallest possible interface. Tests provide one function instead of mocking a large repository; the report is reusable with any data source.

### Example 5: Dependency Inversion

```javascript
// High-level policy depends on an abstraction (an object with `send`)
function createAlertService({ notifier, threshold }) {
  return {
    check(metric) {
      if (metric.value > threshold) {
        notifier.send(`${metric.name} is ${metric.value} (threshold ${threshold})`);
        return true;
      }
      return false;
    },
  };
}

// Low-level details implement the abstraction
const slackNotifier = { send: (text) => console.log(`[slack] ${text}`) };
const smsNotifier = { send: (text) => console.log(`[sms] ${text.slice(0, 40)}`) };

createAlertService({ notifier: slackNotifier, threshold: 90 }).check({ name: "cpu", value: 95 });
createAlertService({ notifier: smsNotifier, threshold: 90 }).check({ name: "memory", value: 97 });
// [slack] cpu is 95 (threshold 90)
// [sms] memory is 97 (threshold 90)
```

**Explanation:** the alerting policy never imports a Slack or SMS SDK. New channels are added without touching the policy, and tests pass a recording notifier.

## 5. Real-World Use Cases

- **Backend architecture:** hexagonal (ports and adapters) or clean architecture in Node.js services.
- **Plugin systems:** OCP in build tools, linters, editors.
- **Frontend:** small hooks and components (SRP), render props/slots (OCP), context-provided services (DIP).
- **Library APIs:** small interfaces that are easy to implement and mock (ISP).

## 6. Common Interview Follow-Up Questions

**Q: How does SOLID apply without classes?**
A: The principles are about dependencies and responsibilities; modules, functions, closures, and duck-typed objects express them naturally.

**Q: What is a classic LSP violation?**
A: A subclass that throws for inherited methods or strengthens preconditions (e.g., `Square extends Rectangle` with coupled width/height).

**Q: Can SOLID be over-applied?**
A: Yes: excessive interfaces and indirection for code that rarely changes adds complexity (YAGNI).

**Q: How does TypeScript help?**
A: Interfaces describe contracts explicitly, and the compiler checks implementations, making ISP/LSP/DIP easier to enforce.

## 7. Common Mistakes and Best Practices

- **Mistake:** "god" modules or services with many responsibilities.
- **Mistake:** subclasses that disable parent behavior.
- **Mistake:** abstractions with one implementation and no expected variation.
- **Best practice:** apply SOLID where change is frequent; refactor toward it when pain appears.
- **Best practice:** keep dependencies pointing toward business logic.

## 8. Key Takeaways

- SRP: one reason to change per module.
- OCP: extend via strategies/plugins rather than editing core logic.
- LSP: implementations must honor contracts, including duck-typed ones.
- ISP: depend on minimal interfaces, even single functions.
- DIP: core logic depends on abstractions; details are injected.

## References

- [Robert C. Martin: The Principles of OOD](http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod)
- [Martin Fowler: Dependency Injection](https://martinfowler.com/articles/injection.html)
- [Alistair Cockburn: Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/)
- [TypeScript Handbook: Interfaces and Object Types](https://www.typescriptlang.org/docs/handbook/2/objects.html)
- [Refactoring.Guru: Design Patterns](https://refactoring.guru/design-patterns)
