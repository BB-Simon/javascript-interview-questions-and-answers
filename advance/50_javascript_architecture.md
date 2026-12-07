# Question 50: Architecting Large JavaScript Applications

## 1. Interview Question

How would you architect a large, long-lived JavaScript/TypeScript application? Discuss feature-based (vertical) structure vs layer-based structure, module boundaries and public APIs, dependency rules, state management choices, monorepos, micro-frontends, configuration, and how to keep architecture enforceable as the team grows.

## 2. Short Interview Answer

Architecture is about **managing change**: making the common changes easy and keeping the blast radius of each change small. For large apps, prefer **feature-based (vertical) modules** (`features/checkout`, `features/catalog`) over purely **layer-based** folders (`components/`, `services/`, `utils/`), so code that changes together lives together. Each module exposes a **small public API** (an `index.ts` entry) and hides its internals; **dependency rules** flow one way, for example `app → features → entities/domain → shared`, with **no cycles** and no reaching into another feature's internals. Inside a feature, separate **pure domain logic** from **I/O adapters** (API clients, storage) and **UI**, applying dependency inversion at boundaries. For state, distinguish **server state** (cache it with TanStack Query/SWR), **URL state**, **local UI state**, and true **global client state** (a small store like Zustand or Redux), rather than putting everything in one global store. As organizations grow, **monorepos** (pnpm workspaces + Nx/Turborepo) share packages with fast, cached builds; **micro-frontends** allow independent deployment per team but add runtime complexity and should be justified by **organizational** needs, not technology. Make architecture **enforceable**: TypeScript project references, ESLint import-boundary rules, dependency-cruiser in CI, **architecture decision records (ADRs)**, and validated typed configuration. Choose the simplest architecture that fits current scale, and evolve it.

## 3. Detailed Explanation

### Layer-based vs feature-based

| | Layer-based (`components/`, `hooks/`, `services/`) | Feature-based (`features/cart/{ui,model,api}`) |
|---|---|---|
| Finding code for a feature | Scattered across folders | Co-located |
| Change blast radius | Touches many folders | Mostly one folder |
| Team ownership | Hard to assign | Natural (CODEOWNERS per feature) |
| Deleting a feature | Hunt across folders | Delete one folder |
| Risk | Giant shared folders, implicit coupling | Duplicated utilities (fix with `shared/`) |

### Dependency rules

```mermaid
flowchart TB
    APP["app/<br/>routing, providers, composition root"] --> F1["features/checkout"]
    APP --> F2["features/catalog"]
    APP --> F3["features/account"]
    F1 --> E["entities / domain<br/>(Product, Cart, User models + pure logic)"]
    F2 --> E
    F3 --> E
    F1 --> SH["shared/<br/>ui kit, http client, utils, config"]
    F2 --> SH
    E --> SH
    F1 -.-x|"❌ no imports between features' internals"| F2

    classDef app fill:#fde68a,stroke:#b45309,color:#000
    classDef feat fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef domain fill:#bbf7d0,stroke:#15803d,color:#000
    classDef shared fill:#e5e7eb,stroke:#374151,color:#000
    class APP app
    class F1,F2,F3 feat
    class E domain
    class SH shared
```

**Reading the diagram:** dependencies point downward only. Features depend on domain entities and shared code but not on each other's internals; cross-feature workflows are composed in `app/` or communicate through events or shared domain APIs. Lower layers never import higher ones, which prevents cycles.

### Choosing where state lives

| State kind | Examples | Recommended home |
|---|---|---|
| Server state | Products, user profile, orders | TanStack Query / SWR / RTK Query (cache + revalidation) |
| URL state | Filters, pagination, selected tab | Router search params |
| Form state | Inputs, validation errors | Form library or local state |
| Local UI state | Open/closed, hover | Component state |
| Global client state | Theme, auth session, cart (offline) | Small store (Zustand, Redux Toolkit, signals) |

### Scaling options

| Option | Solves | Costs |
|---|---|---|
| Modular monolith (single repo + strict boundaries) | Most codebases | Discipline and tooling |
| Monorepo with packages | Shared code across apps; independent versioning | Build orchestration (Nx/Turborepo) |
| Micro-frontends | Independent deployments for many teams | Runtime integration, duplicated dependencies, UX consistency |
| Microservices (backend) | Independent scaling/deployment | Distributed systems complexity |

## 4. Code Examples

### Example 1: A feature module with a public API

```javascript
// features/cart/model/cart.js: pure domain logic (no I/O, easily unit tested)
export const emptyCart = () => ({ items: [] });

export function addItem(cart, product, quantity = 1) {
  const existing = cart.items.find((item) => item.productId === product.id);
  const items = existing
    ? cart.items.map((item) => (item.productId === product.id ? { ...item, quantity: item.quantity + quantity } : item))
    : [...cart.items, { productId: product.id, priceCents: product.priceCents, quantity }];
  return { ...cart, items };
}

export const cartTotal = (cart) => cart.items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);

// features/cart/index.js: the ONLY file other modules may import
// export { emptyCart, addItem, cartTotal } from "./model/cart.js";
// export { CartButton } from "./ui/CartButton.jsx";
// export { useCart } from "./model/useCart.js";
// (api/, internal helpers, and private components are not exported)

const cart = addItem(addItem(emptyCart(), { id: "p1", priceCents: 1500 }), { id: "p1", priceCents: 1500 }, 2);
console.log(cart.items, cartTotal(cart)); // [{ productId: 'p1', priceCents: 1500, quantity: 3 }] 4500
```

**Explanation:** the feature's public API is a stable contract; its internals can be refactored freely. Pure domain functions hold the business rules, independent of React, fetch, or storage.

### Example 2: Enforcing boundaries with ESLint

```javascript
// eslint.config.js (flat config) using eslint-plugin-boundaries
import boundaries from "eslint-plugin-boundaries";

export default [
  {
    plugins: { boundaries },
    settings: {
      "boundaries/elements": [
        { type: "app", pattern: "src/app/*" },
        { type: "feature", pattern: "src/features/*", capture: ["feature"] },
        { type: "entity", pattern: "src/entities/*" },
        { type: "shared", pattern: "src/shared/*" },
      ],
    },
    rules: {
      "boundaries/element-types": [
        "error",
        {
          default: "disallow",
          rules: [
            { from: "app", allow: ["feature", "entity", "shared"] },
            { from: "feature", allow: ["entity", "shared"] }, // no feature → feature
            { from: "entity", allow: ["shared"] },
            { from: "shared", allow: ["shared"] },
          ],
        },
      ],
      // Only import a feature through its public index
      "no-restricted-imports": ["error", { patterns: ["@/features/*/*"] }],
    },
  },
];
```

**Explanation:** architecture that lives only in a diagram erodes. Lint rules (or dependency-cruiser, Nx module boundaries) make violations fail CI, so new team members learn the rules from tooling rather than code review.

### Example 3: Validated, typed configuration at startup

```javascript
function loadConfig(env) {
  const errors = [];
  const required = (key) => {
    const value = env[key];
    if (value === undefined || value === "") errors.push(`${key} is required`);
    return value;
  };
  const int = (key, fallback) => {
    const raw = env[key] ?? String(fallback);
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isInteger(parsed)) errors.push(`${key} must be an integer`);
    return parsed;
  };

  const config = Object.freeze({
    env: env.NODE_ENV ?? "development",
    port: int("PORT", 3000),
    databaseUrl: required("DATABASE_URL"),
    featureFlags: Object.freeze({ newCheckout: env.FEATURE_NEW_CHECKOUT === "true" }),
  });

  if (errors.length) throw new Error(`Invalid configuration:\n- ${errors.join("\n- ")}`);
  return config;
}

console.log(loadConfig({ DATABASE_URL: "postgres://db/app", PORT: "8080" }).port); // 8080
try {
  loadConfig({ PORT: "abc" });
} catch (error) {
  console.log(error.message);
  // Invalid configuration:
  // - PORT must be an integer
  // - DATABASE_URL is required
}
```

**Explanation:** reading `process.env` all over the codebase creates hidden dependencies and late failures. Load and validate configuration once (fail fast at startup with all errors), then inject the frozen config object.

### Example 4: Cross-feature communication through events

```javascript
// shared/events.js: a typed domain event bus decouples features
function createEventBus() {
  const handlers = new Map();
  return {
    publish(type, payload) {
      for (const handler of handlers.get(type) ?? []) handler(payload);
    },
    subscribe(type, handler) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(handler);
      return () => handlers.get(type).delete(handler);
    },
  };
}

const bus = createEventBus();
const log = [];

// features/analytics subscribes; it doesn't import checkout
bus.subscribe("order.placed", ({ orderId, totalCents }) => log.push(`analytics: ${orderId} ${totalCents}`));
// features/loyalty subscribes independently
bus.subscribe("order.placed", ({ totalCents }) => log.push(`loyalty: +${Math.floor(totalCents / 100)} points`));

// features/checkout publishes; it doesn't know who listens
bus.publish("order.placed", { orderId: "o-1", totalCents: 4599 });
console.log(log); // ['analytics: o-1 4599', 'loyalty: +45 points']
```

**Explanation:** events let features react to each other without direct imports, keeping dependency rules intact. Use them for side effects (analytics, notifications); for request/response interactions, compose features in the app layer instead, since event chains are harder to trace.

### Example 5: Monorepo layout and task orchestration

```javascript
// Repository layout (pnpm workspaces + Turborepo/Nx)
const layout = {
  "apps/web": "Customer-facing Next.js app",
  "apps/admin": "Internal admin SPA",
  "apps/api": "Node.js API",
  "packages/ui": "Design system components",
  "packages/domain": "Shared pure business logic and types",
  "packages/api-client": "Generated, typed API client",
  "packages/config": "Shared ESLint/TS configs",
};

// turbo.json: tasks run in dependency order and are cached by input hash
const turboJson = {
  tasks: {
    build: { dependsOn: ["^build"], outputs: ["dist/**", ".next/**"] },
    test: { dependsOn: ["^build"] },
    lint: {},
  },
};

console.log(Object.keys(layout).filter((path) => path.startsWith("packages/")).length); // 4
console.log(turboJson.tasks.build.dependsOn); // ['^build'] (build dependencies first)
```

**Explanation:** a monorepo makes cross-package changes atomic (one PR updates the API, client, and UI) and shares tooling. Task runners only rebuild/test what changed (`turbo run test --filter=...[origin/main]`), keeping CI fast as the repo grows.

## 5. Real-World Use Cases

- **Large SPAs:** Feature-Sliced Design or similar vertical-slice structures.
- **Platform teams:** monorepos with a shared design system and generated API clients.
- **Enterprises with many teams:** micro-frontends (Module Federation, single-spa) when independent deployment is required.
- **Backend services:** modular monoliths with clear domain modules before splitting into services.
- **Governance:** ADRs documenting decisions (state library, monorepo tool, API style).

## 6. Common Interview Follow-Up Questions

**Q: When would you choose micro-frontends?**
A: When many autonomous teams need independent release cycles; not for small teams, because it adds runtime and consistency costs.

**Q: How do you avoid circular dependencies?**
A: One-directional layer rules, public module APIs, lint/CI checks (dependency-cruiser, `madge --circular`), and extracting shared code downward.

**Q: How do you decide where state should live?**
A: By kind: server state in a query cache, URL state in the router, local state in components, and only truly global client state in a store.

**Q: How do you keep architecture from eroding?**
A: Automated enforcement (lint rules, project references), ADRs, code owners, and regular refactoring.

## 7. Common Mistakes and Best Practices

- **Mistake:** a giant `utils/` or `shared/` folder that everything depends on.
- **Mistake:** one global store for all state, including server data.
- **Mistake:** adopting micro-frontends or microservices for technical fashion.
- **Mistake:** architecture documented but not enforced.
- **Best practice:** feature-based modules with public APIs and one-way dependencies.
- **Best practice:** pure domain logic, adapters at the edges, validated config, ADRs.

## 8. Key Takeaways

- Architecture optimizes for change: co-locate what changes together.
- Feature modules with small public APIs and one-way dependency rules scale well.
- Separate server, URL, local, and global state.
- Monorepos and micro-frontends solve organizational problems at a cost.
- Enforce boundaries with tooling, and record decisions.

## References

- [Feature-Sliced Design](https://feature-sliced.design/)
- [Martin Fowler: Micro Frontends](https://martinfowler.com/articles/micro-frontends.html)
- [TanStack Query: Overview (server state)](https://tanstack.com/query/latest/docs/framework/react/overview)
- [Turborepo documentation](https://turborepo.com/docs)
- [eslint-plugin-boundaries (GitHub)](https://github.com/javierbrea/eslint-plugin-boundaries)
- [Michael Nygard: Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
