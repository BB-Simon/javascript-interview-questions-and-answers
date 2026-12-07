# Question 51: Testing Strategies for JavaScript Applications

## 1. Interview Question

How do you design a testing strategy for a JavaScript application? Compare unit, integration, component, contract, and end-to-end tests (the test pyramid vs the testing trophy), explain how to test asynchronous code, time, and network calls reliably, and discuss flaky tests, coverage, property-based testing, and what makes tests maintainable.

## 2. Short Interview Answer

A testing strategy balances **confidence, speed, and maintenance cost**. **Unit tests** check small pieces (pure functions, reducers, domain logic) in isolation: fast and precise. **Integration tests** check that pieces work together (a route handler with a real database in a container, a component with its hooks and a mocked network layer). **Component tests** render UI and interact with it like a user (Testing Library). **Contract tests** verify that a consumer and provider agree on an API (Pact, schema checks). **End-to-end (E2E)** tests drive the real app in a browser (Playwright, Cypress): highest confidence, slowest, and the most prone to flakiness. The classic **test pyramid** recommends many unit tests and few E2E tests; Kent C. Dodds' **testing trophy** emphasizes **integration tests** for the best confidence per cost, plus **static analysis** (TypeScript, ESLint) as the base. Good tests **test behavior through public interfaces, not implementation details**, follow **Arrange-Act-Assert**, are **deterministic** (control time with fake timers or an injected clock, randomness with seeds, network with MSW or fakes), are **isolated** (no shared mutable state, independent order), and **await all async work** (async assertions, `findBy` queries, never arbitrary sleeps). **Coverage** finds untested code but doesn't prove correctness; use it as a signal, and consider **mutation testing** (Stryker) and **property-based testing** (fast-check) for critical logic. Flaky tests should be **fixed or quarantined quickly**, since they erode trust in the whole suite.

## 3. Detailed Explanation

### Pyramid vs trophy

```mermaid
flowchart TB
    subgraph Pyramid["Test pyramid"]
        P3["E2E (few)"]
        P2["Integration (some)"]
        P1["Unit (many)"]
        P3 --- P2 --- P1
    end
    subgraph Trophy["Testing trophy"]
        T4["E2E (few, critical journeys)"]
        T3["Integration (most)"]
        T2["Unit (pure logic)"]
        T1["Static: TypeScript, ESLint"]
        T4 --- T3 --- T2 --- T1
    end

    classDef e2e fill:#fecaca,stroke:#b91c1c,color:#000
    classDef integ fill:#fde68a,stroke:#b45309,color:#000
    classDef unit fill:#bbf7d0,stroke:#15803d,color:#000
    classDef static fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class P3,T4 e2e
    class P2,T3 integ
    class P1,T2 unit
    class T1 static
```

**Reading the diagram:** both models agree that E2E tests should be few and focused on critical user journeys. The trophy shifts emphasis toward integration tests, which exercise real collaboration between modules while remaining fast enough to run often, and counts static analysis as the cheapest first layer.

### Test types compared

| Type | Scope | Speed | Confidence | Typical tools |
|---|---|---|---|---|
| Static | Types, lint rules | Instant | Catches whole classes of bugs | TypeScript, ESLint |
| Unit | Function/class/module | ms | Logic correctness | Vitest, Jest, `node:test` |
| Integration | Several modules, real DB or HTTP layer | 10s–100s of ms | Wiring works | Vitest + Testcontainers, Supertest, MSW |
| Component | UI component + user interactions | 10s of ms | UI behavior | Testing Library, Storybook interaction tests |
| Contract | API agreement between services | Fast | Integration compatibility | Pact, OpenAPI validators |
| E2E | Full system in a browser | Seconds | User journeys work | Playwright, Cypress |

### Sources of flakiness and fixes

| Cause | Fix |
|---|---|
| Real time/timers | Fake timers, injected clock |
| Real network | MSW, fakes, contract tests |
| Arbitrary `sleep` waits | Await conditions (`findBy`, `expect.poll`, Playwright auto-waiting) |
| Shared state between tests | Fresh fixtures per test; reset mocks and DBs |
| Order dependence | Randomize test order; isolate state |
| Animations, async rendering | Disable animations in tests; wait for UI state |

## 4. Code Examples

### Example 1: Unit tests with Node's built-in test runner

```javascript
import { test, describe } from "node:test";
import assert from "node:assert/strict";

function applyDiscount(totalCents, code) {
  if (!Number.isInteger(totalCents) || totalCents < 0) throw new RangeError("Invalid total");
  const discounts = { SAVE10: 0.1, HALF: 0.5 };
  const rate = discounts[code] ?? 0;
  return Math.round(totalCents * (1 - rate));
}

describe("applyDiscount", () => {
  test("applies a known code", () => {
    assert.equal(applyDiscount(10_000, "SAVE10"), 9_000);
  });

  test("ignores unknown codes", () => {
    assert.equal(applyDiscount(10_000, "BOGUS"), 10_000);
  });

  test("rejects invalid totals", () => {
    assert.throws(() => applyDiscount(-1, "SAVE10"), RangeError);
  });
});
// Run: node --test   → reports 3 passing tests
```

**Explanation:** pure functions are the easiest code to test: no setup, no mocks, fast. Push as much business logic as possible into pure functions. `node:test` needs no dependencies; Vitest and Jest offer the same structure with more features.

### Example 2: Testing async code and time deterministically

```javascript
import { test } from "node:test";
import assert from "node:assert/strict";

function createSessionTimer({ timeoutMs, onExpire, clock = { setTimeout, clearTimeout } }) {
  let handle = null;
  return {
    touch() {
      clock.clearTimeout(handle);
      handle = clock.setTimeout(onExpire, timeoutMs);
    },
  };
}

test("expires after inactivity", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); // fake timers from node:test
  let expired = 0;
  const timer = createSessionTimer({ timeoutMs: 1_000, onExpire: () => expired++ });

  timer.touch();
  t.mock.timers.tick(900);
  timer.touch();             // activity resets the timer
  t.mock.timers.tick(900);
  assert.equal(expired, 0);
  t.mock.timers.tick(100);
  assert.equal(expired, 1);
});

test("async rejection is asserted, not ignored", async () => {
  const fetchUser = async (id) => {
    if (!id) throw new TypeError("id required");
    return { id };
  };
  await assert.rejects(fetchUser(""), TypeError); // must await, or the test passes vacuously
  assert.deepEqual(await fetchUser("u1"), { id: "u1" });
});
```

**Explanation:** fake timers make time-based tests instant and deterministic instead of waiting for real seconds. For async code, always `await` (or return) the promise in the test; forgetting it is the most common reason async tests pass when they shouldn't.

### Example 3: Component test with Testing Library and MSW

```jsx
// UserProfile.test.jsx (Vitest + React Testing Library + MSW)
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { UserProfile } from "./UserProfile";

const server = setupServer(
  http.get("/api/users/:id", ({ params }) => HttpResponse.json({ id: params.id, name: "Ada Lovelace" }))
);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

test("shows the user and allows following", async () => {
  const user = userEvent.setup();
  render(<UserProfile userId="42" />);

  expect(await screen.findByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument(); // waits for fetch
  await user.click(screen.getByRole("button", { name: /follow/i }));
  expect(screen.getByRole("button", { name: /following/i })).toBeInTheDocument();
});

test("shows an error state when the API fails", async () => {
  server.use(http.get("/api/users/:id", () => new HttpResponse(null, { status: 500 })));
  render(<UserProfile userId="42" />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i);
});
```

**Explanation:** the test interacts like a user (roles, accessible names, clicks) and doesn't depend on component internals such as state variable names or hook structure, so refactors don't break it. MSW intercepts requests at the network layer, so the real `fetch` code runs. `findBy*` queries wait for async UI instead of using sleeps. (This block uses JSX.)

### Example 4: Property-based testing

```javascript
import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";

const encode = (obj) => new URLSearchParams(obj).toString();
const decode = (str) => Object.fromEntries(new URLSearchParams(str));

test("decode(encode(x)) round-trips any string record", () => {
  fc.assert(
    fc.property(fc.dictionary(fc.string(), fc.string()), (record) => {
      // fc.dictionary builds null-prototype objects; compare against a plain copy
      assert.deepEqual(decode(encode(record)), { ...record });
    })
  );
});

test("sorting is idempotent and preserves length", () => {
  fc.assert(
    fc.property(fc.array(fc.integer()), (arr) => {
      const once = [...arr].sort((a, b) => a - b);
      const twice = [...once].sort((a, b) => a - b);
      assert.deepEqual(twice, once);
      assert.equal(once.length, arr.length);
    })
  );
});
```

**Explanation:** instead of hand-picking examples, property-based tests generate hundreds of random inputs (including edge cases like empty strings, unicode, and special keys) and check **invariants**. When a property fails, fast-check **shrinks** the input to a minimal counterexample. (Writing this very test, fast-check immediately reported the counterexample `{__proto__: null}`: generated dictionaries have a null prototype while `Object.fromEntries` returns a plain object, which is exactly the kind of edge case these tests surface.) It's especially valuable for parsers, serializers, and data transformations.

### Example 5: End-to-end test with Playwright

```javascript
// tests/checkout.spec.js
import { test, expect } from "@playwright/test";

test("guest can complete checkout", async ({ page }) => {
  await page.goto("/products/coffee-mug");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByTestId("cart-count")).toHaveText("1"); // auto-retrying assertion

  await page.getByRole("link", { name: "Checkout" }).click();
  await page.getByLabel("Email").fill("guest@example.com");
  await page.getByLabel("Card number").fill("4242 4242 4242 4242");
  await page.getByRole("button", { name: "Pay" }).click();

  await expect(page.getByRole("heading", { name: "Thank you for your order" })).toBeVisible();
});
// Run: npx playwright test  (traces, screenshots, and videos on failure help debug flakes)
```

**Explanation:** E2E tests cover critical user journeys across the full stack. Playwright auto-waits for elements and retries assertions, avoiding most timing flakiness. Keep the E2E suite small and focused; seed test data via APIs instead of the UI to keep tests fast and independent.

## 5. Real-World Use Cases

- **Business logic:** unit and property-based tests for pricing, permissions, and parsers.
- **APIs:** integration tests with Supertest and a real Postgres in Testcontainers.
- **Frontend:** component tests with Testing Library and MSW; visual regression for design systems.
- **Microservices:** consumer-driven contract tests (Pact) instead of shared staging environments.
- **Release confidence:** a small set of Playwright E2E smoke tests on every deploy.

## 6. Common Interview Follow-Up Questions

**Q: What is "testing implementation details" and why is it bad?**
A: Asserting on internal state, private methods, or exact call sequences. Such tests break on harmless refactors and miss real behavior bugs.

**Q: Is 100% coverage a good goal?**
A: Not by itself. Coverage shows what ran, not what was verified; aim for meaningful tests on critical paths and use mutation testing to measure test quality.

**Q: How do you handle flaky tests?**
A: Find the root cause (timing, shared state, network); quarantine temporarily if needed, but fix quickly, because flakes erode trust in CI.

**Q: When do you mock?**
A: At boundaries you don't control or that are slow/non-deterministic (network, time, payment providers); prefer fakes and real implementations for your own code.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting to await async assertions.
- **Mistake:** using `sleep` to wait for async work.
- **Mistake:** over-mocking internal modules.
- **Mistake:** large, slow, flaky E2E suites as the primary safety net.
- **Best practice:** test behavior through public interfaces; follow Arrange-Act-Assert.
- **Best practice:** control time, randomness, and network; isolate test state.
- **Best practice:** run fast tests on every change and full suites in CI.

## 8. Key Takeaways

- Balance test types for confidence per cost; integration tests often give the most value.
- Test behavior, not implementation details.
- Make tests deterministic: control time, randomness, and network.
- Coverage is a signal; mutation and property-based testing improve quality.
- Keep E2E tests few, focused, and reliable; fix flaky tests promptly.

## References

- [Kent C. Dodds: The Testing Trophy and Testing Classifications](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
- [Martin Fowler: The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)
- [Testing Library: Guiding Principles](https://testing-library.com/docs/guiding-principles)
- [Node.js: Test runner](https://nodejs.org/api/test.html)
- [Mock Service Worker (MSW)](https://mswjs.io/docs/)
- [Playwright: Best Practices](https://playwright.dev/docs/best-practices)
- [fast-check documentation](https://fast-check.dev/)
