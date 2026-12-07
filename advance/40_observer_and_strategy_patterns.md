# Question 40: Observer and Strategy Patterns

## 1. Interview Question

Explain the Observer (publish/subscribe) and Strategy patterns. How are they implemented idiomatically in JavaScript, how do `EventTarget`, Node's `EventEmitter`, and observables relate to Observer, and what pitfalls (memory leaks, error isolation, ordering, reentrancy) must an implementation handle?

## 2. Short Interview Answer

The **Observer** pattern lets a **subject** notify a dynamic set of **observers** when something happens, without knowing who they are, decoupling producers from consumers. JavaScript is built on it: DOM **`EventTarget`** (`addEventListener`), Node.js **`EventEmitter`**, state stores (`store.subscribe`), and **observables** (RxJS) all implement variants. **Pub/sub** adds a broker or channel between publishers and subscribers. A robust implementation must handle **unsubscription** (return a disposer; support `AbortSignal`) to prevent **memory leaks**, **error isolation** (one failing listener should not stop others), **safe iteration** while listeners add/remove themselves (iterate over a snapshot), **ordering and synchronous vs asynchronous delivery**, and **reentrancy** (an event emitted from inside a listener). The **Strategy** pattern defines a **family of interchangeable algorithms** behind a common interface and selects one at runtime, replacing conditional logic. In JavaScript, strategies are usually **plain functions or objects in a map** (`{ standard: calcStandard, express: calcExpress }`), passed as parameters (higher-order functions like `array.sort(compareFn)`), or injected dependencies. Observer handles **"who needs to know"**; Strategy handles **"how to do it"**.

## 3. Detailed Explanation

### Observer vs pub/sub

```mermaid
flowchart LR
    subgraph Observer["Observer (direct)"]
        S["Subject<br/>(cart)"] -->|"notify"| O1["Badge UI"]
        S -->|"notify"| O2["Analytics"]
        S -->|"notify"| O3["Persistence"]
    end
    subgraph PubSub["Pub/Sub (via broker)"]
        P1["Publisher A"] -->|"publish 'order.created'"| B(("Event bus /<br/>message broker"))
        P2["Publisher B"] -->|"publish"| B
        B -->|"topic subscribers"| SUB1["Email service"]
        B --> SUB2["Inventory service"]
    end

    classDef subject fill:#fde68a,stroke:#b45309,color:#000
    classDef obs fill:#bbf7d0,stroke:#15803d,color:#000
    classDef broker fill:#e9d5ff,stroke:#7e22ce,color:#000
    class S,P1,P2 subject
    class O1,O2,O3,SUB1,SUB2 obs
    class B broker
```

**Reading the diagram:** in Observer, the subject holds its observer list and calls them directly. In pub/sub, publishers and subscribers only know topic names and the broker, which can be in-process (an event bus) or distributed (Kafka, Redis, SNS).

### Strategy structure

| Part | JavaScript form |
|---|---|
| Strategy interface | Function signature or object shape |
| Concrete strategies | Functions/objects |
| Context | Code that calls the selected strategy |
| Selection | Map lookup, configuration, dependency injection |

### Implementation concerns for observers

| Concern | Solution |
|---|---|
| Memory leaks | Return unsubscribe functions; `AbortSignal`; `WeakRef` rarely |
| One listener throws | Catch per listener; report errors |
| Mutation during emit | Iterate over a copy of the listener list |
| Sync vs async delivery | Document it; async delivery via microtasks prevents reentrancy surprises |
| Too many listeners | Warnings (Node's `MaxListenersExceededWarning`) |

## 4. Code Examples

### Example 1: A robust typed-event emitter

```javascript
class Emitter {
  #listeners = new Map(); // event → Set(listener)

  on(event, listener, { signal, once = false } = {}) {
    if (signal?.aborted) return () => {};
    const wrapped = once
      ? (...args) => {
          off();
          listener(...args);
        }
      : listener;
    if (!this.#listeners.has(event)) this.#listeners.set(event, new Set());
    this.#listeners.get(event).add(wrapped);
    const off = () => this.#listeners.get(event)?.delete(wrapped);
    signal?.addEventListener("abort", off, { once: true });
    return off;
  }

  emit(event, payload) {
    const listeners = [...(this.#listeners.get(event) ?? [])]; // snapshot
    const errors = [];
    for (const listener of listeners) {
      try {
        listener(payload);
      } catch (error) {
        errors.push(error); // isolate failures
      }
    }
    if (errors.length) queueMicrotask(() => { throw new AggregateError(errors, `Listener errors for "${event}"`); });
    return listeners.length;
  }
}

const cart = new Emitter();
const log = [];
const controller = new AbortController();

cart.on("item:added", (item) => log.push(`badge +1 (${item.sku})`), { signal: controller.signal });
cart.on("item:added", () => { throw new Error("analytics down"); });
cart.on("item:added", (item) => log.push(`saved ${item.sku}`), { once: true });

process.on?.("uncaughtException", (e) => log.push(`reported: ${e.errors.map((x) => x.message)}`));

cart.emit("item:added", { sku: "A1" });
controller.abort();                       // unsubscribe the badge listener
cart.emit("item:added", { sku: "B2" });   // only the throwing listener remains
setTimeout(() => console.log(log), 0);
// ['badge +1 (A1)', 'saved A1', 'reported: analytics down', 'reported: analytics down']
```

**Explanation:** the emitter supports `once`, `AbortSignal` unsubscription, snapshot iteration, and error isolation: the failing analytics listener doesn't prevent the others from running, and its error is still reported (asynchronously, so `emit` callers aren't interrupted).

### Example 2: Using the platform: `EventTarget` and `EventEmitter`

```javascript
// Browser and Node.js 15+: EventTarget + CustomEvent (Node 19+ has CustomEvent globally)
class TodoStore extends EventTarget {
  #todos = [];
  add(title) {
    const todo = { id: this.#todos.length + 1, title };
    this.#todos.push(todo);
    this.dispatchEvent(new CustomEvent("added", { detail: todo }));
  }
}

const store = new TodoStore();
store.addEventListener("added", (event) => console.log("added:", event.detail.title));
store.add("Write docs"); // "added: Write docs"

// Node.js EventEmitter
import { EventEmitter, once } from "node:events";
const jobs = new EventEmitter();
setTimeout(() => jobs.emit("done", { id: 42 }), 5);
const [result] = await once(jobs, "done"); // promise-based waiting for one event
console.log("job done:", result.id);       // "job done: 42"
```

**Explanation:** prefer built-in event primitives before writing your own. `EventTarget` works in browsers, Node.js, and Deno; `events.once` and `events.on` bridge emitters to promises and async iterators.

### Example 3: Observable store with selectors

```javascript
function createStore(reducer, initialState) {
  let state = initialState;
  const subscribers = new Set();
  return {
    getState: () => state,
    dispatch(action) {
      const next = reducer(state, action);
      if (next === state) return;          // no change → no notifications
      const prev = state;
      state = next;
      [...subscribers].forEach((fn) => fn(state, prev));
    },
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };
}

// Notify only when a selected slice changes
const select = (store, selector, onChange) =>
  store.subscribe((state, prev) => {
    const value = selector(state);
    if (!Object.is(value, selector(prev))) onChange(value);
  });

const store = createStore((s, a) => (a.type === "inc" ? { ...s, count: s.count + 1 } : s), { count: 0, user: "Ada" });
const seen = [];
const unsubscribe = select(store, (s) => s.count, (count) => seen.push(count));

store.dispatch({ type: "inc" });
store.dispatch({ type: "noop" });
store.dispatch({ type: "inc" });
unsubscribe();
store.dispatch({ type: "inc" });
console.log(seen, store.getState().count); // [1, 2] 3
```

**Explanation:** this is the core of Redux/Zustand subscriptions. Selectors with reference comparisons limit work to observers whose data actually changed; immutable updates make that comparison cheap.

### Example 4: Strategy pattern with a map of functions

```javascript
const shippingStrategies = {
  standard: ({ weightKg }) => 500 + weightKg * 100,
  express: ({ weightKg }) => 1500 + weightKg * 200,
  pickup: () => 0,
  international: ({ weightKg, country }) => (country === "CA" ? 2000 : 3500) + weightKg * 400,
};

function calculateShipping(order, method) {
  const strategy = shippingStrategies[method];
  if (!strategy) throw new RangeError(`Unknown shipping method: ${method}`);
  return strategy(order);
}

const order = { weightKg: 2, country: "CA" };
console.log(
  Object.keys(shippingStrategies).map((method) => `${method}: ${calculateShipping(order, method)}`)
);
// ['standard: 700', 'express: 1900', 'pickup: 0', 'international: 2800']
```

**Explanation:** instead of a `switch` that grows with every method, each algorithm is a separate function with the same signature. Adding a method is adding an entry (Open/Closed). Strategies are trivially unit-testable.

### Example 5: Strategies as injected objects (with state and configuration)

```javascript
const retryStrategies = {
  none: () => ({ nextDelay: () => null }),
  fixed: ({ delayMs, maxAttempts }) => ({
    nextDelay: (attempt) => (attempt < maxAttempts ? delayMs : null),
  }),
  exponential: ({ baseMs, maxAttempts, capMs = 10_000 }) => ({
    nextDelay: (attempt) => (attempt < maxAttempts ? Math.min(capMs, baseMs * 2 ** attempt) : null),
  }),
};

function scheduleRetries(strategy) {
  const delays = [];
  for (let attempt = 0; ; attempt++) {
    const delay = strategy.nextDelay(attempt);
    if (delay === null) return delays;
    delays.push(delay);
  }
}

console.log(scheduleRetries(retryStrategies.fixed({ delayMs: 100, maxAttempts: 3 })));        // [100, 100, 100]
console.log(scheduleRetries(retryStrategies.exponential({ baseMs: 100, maxAttempts: 5 })));   // [100, 200, 400, 800, 1600]
console.log(scheduleRetries(retryStrategies.none()));                                         // []
```

**Explanation:** strategy factories capture configuration, and the context (`scheduleRetries`) depends only on the `nextDelay` interface. The same idea underlies sorting comparators, Passport.js authentication strategies, and pluggable caching policies.

## 5. Real-World Use Cases

- **Observer:** DOM events, Node streams and emitters, Redux/Zustand subscriptions, WebSocket message handlers, RxJS observables, domain events in backends.
- **Pub/sub:** micro-frontend communication, Redis pub/sub, Kafka, cross-tab `BroadcastChannel`.
- **Strategy:** payment providers, shipping/pricing rules, authentication (Passport strategies), compression algorithms, sorting comparators, retry/backoff policies.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between Observer and pub/sub?**
A: Observer: the subject knows and calls its observers directly. Pub/sub: a broker decouples publishers and subscribers via topics.

**Q: How do you prevent memory leaks with observers?**
A: Always unsubscribe (return disposers, use `AbortSignal`, tie lifetimes to components) and avoid holding large objects in listener closures.

**Q: Should emit be synchronous?**
A: It depends: synchronous delivery is predictable and fast but allows reentrancy; asynchronous delivery decouples timing but makes ordering less obvious. Document the choice.

**Q: How is Strategy different from simple polymorphism?**
A: Strategy is polymorphism applied to an algorithm chosen at runtime, typically via composition rather than inheritance.

## 7. Common Mistakes and Best Practices

- **Mistake:** never unsubscribing listeners.
- **Mistake:** one failing listener breaking all notifications.
- **Mistake:** modifying the listener list during iteration without a snapshot.
- **Mistake:** giant `switch` statements instead of strategy maps.
- **Best practice:** use platform primitives (`EventTarget`, `EventEmitter`) where possible.
- **Best practice:** keep strategies small, pure when possible, and selected in one place.

## 8. Key Takeaways

- Observer decouples event producers from consumers; JavaScript's event systems are built on it.
- Robust observers need unsubscription, error isolation, and snapshot iteration.
- Pub/sub adds a broker and topic-based decoupling.
- Strategy swaps algorithms behind a common interface, often a map of functions.
- Observer answers "who to notify"; Strategy answers "how to compute".

## References

- [Refactoring.Guru: Observer](https://refactoring.guru/design-patterns/observer)
- [Refactoring.Guru: Strategy](https://refactoring.guru/design-patterns/strategy)
- [MDN: EventTarget](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget)
- [Node.js: Events](https://nodejs.org/api/events.html)
- [Patterns.dev: Observer Pattern](https://www.patterns.dev/vanilla/observer-pattern)
