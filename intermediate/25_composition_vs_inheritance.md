# Question 25: Composition vs Inheritance

## 1. Interview Question

What is the difference between composition and inheritance? Why is "favor composition over inheritance" common advice, and how do you implement composition in JavaScript?

## 2. Short Interview Answer

**Inheritance** models an **"is-a"** relationship: a subclass extends a parent and inherits its behavior (`Admin extends User`). **Composition** models a **"has-a"** or **"can-do"** relationship: an object is built by **combining smaller, independent pieces of behavior** (a `Car` *has an* `Engine`; a `Duck` *can* fly and swim). Inheritance couples subclasses tightly to their parents, so changes in a base class can break subclasses (the **fragile base class** problem), and rigid hierarchies struggle when objects need combinations of behaviors (the "gorilla-banana problem": you wanted a banana but got the gorilla holding it and the whole jungle). Composition keeps pieces small, swappable, and testable. In JavaScript, composition is implemented with objects that **hold references to collaborators** (dependency injection), **factory functions that merge behaviors**, **mixins**, and **higher-order functions**. Inheritance remains fine for shallow, stable "is-a" hierarchies like custom error classes.

## 3. Detailed Explanation

### The problem with deep hierarchies

Imagine a game with these classes:

```text
Character
 ├── Warrior (can fight)
 ├── Mage (can cast spells)
 └── ...now we need a "Paladin" that can fight AND cast spells
```

With single inheritance, `Paladin` must choose one parent and duplicate the other behavior, or the shared behavior must be moved up into `Character`, making every character "able to cast spells". Each new combination makes the hierarchy worse.

### Visual comparison

```mermaid
flowchart TB
    subgraph Inheritance["Inheritance: rigid tree (is-a)"]
        C["Character"]
        W["Warrior<br/>fight()"]
        M["Mage<br/>cast()"]
        P["Paladin<br/>fight()? cast()?<br/>(must duplicate one)"]
        C --> W
        C --> M
        W -.->|"extends one parent only"| P
    end

    subgraph Composition["Composition: assemble behaviors (has-a / can-do)"]
        F["canFight(state)"]
        S["canCast(state)"]
        H["canHeal(state)"]
        P2["createPaladin()<br/>= state + canFight + canCast + canHeal"]
        M2["createMage()<br/>= state + canCast"]
        F --> P2
        S --> P2
        H --> P2
        S --> M2
    end

    classDef inh fill:#fecaca,stroke:#b91c1c,color:#000
    classDef comp fill:#bbf7d0,stroke:#15803d,color:#000
    classDef beh fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class C,W,M,P inh
    class P2,M2 comp
    class F,S,H beh
```

**Reading the diagram:** inheritance (red) forces each class into one position in a tree. Composition (green) builds objects from independent behaviors (blue), so any combination is possible without duplication.

### Comparison table

| Aspect | Inheritance | Composition |
|---|---|---|
| Relationship | "is-a" | "has-a" / "can-do" |
| Coupling | Tight (child depends on parent internals) | Loose (depends on small interfaces) |
| Flexibility | Fixed at class definition | Combine or swap at runtime |
| Reuse | Vertical (down the tree) | Horizontal (any object can use any behavior) |
| Testing | Requires the whole hierarchy | Test each piece independently; inject fakes |
| Good for | Stable taxonomies, framework base classes, errors | Most application logic |

### Composition techniques in JavaScript

1. **Object composition / delegation:** an object holds collaborators and delegates calls to them (`this.logger.info(...)`).
2. **Dependency injection:** collaborators are passed in through the constructor or factory, making them swappable.
3. **Functional mixins:** functions that add behavior to an object (`withLogging(obj)`), often via factory functions.
4. **Higher-order functions:** wrapping behavior around functions (decorators, middleware).

## 4. Code Examples

### Example 1: The inheritance problem

```javascript
class Character {
  constructor(name) {
    this.name = name;
    this.health = 100;
  }
}

class Warrior extends Character {
  fight() { return `${this.name} swings a sword`; }
}

class Mage extends Character {
  cast() { return `${this.name} casts a fireball`; }
}

// Paladin needs both: single inheritance forces duplication
class Paladin extends Warrior {
  cast() { return `${this.name} casts a fireball`; } // duplicated from Mage
}

console.log(new Paladin("Uther").cast()); // "Uther casts a fireball"
```

**Explanation:** `cast` is copied into `Paladin`. If the spell logic changes in `Mage`, the copy can silently diverge. Moving `cast` into `Character` would give it to warriors who should not have it.

### Example 2: Composition with behavior factories

```javascript
const canFight = (state) => ({
  fight: () => `${state.name} swings a sword`,
});

const canCast = (state) => ({
  cast: (spell = "fireball") => {
    if (state.mana < 10) return `${state.name} is out of mana`;
    state.mana -= 10;
    return `${state.name} casts ${spell} (mana left: ${state.mana})`;
  },
});

const canHeal = (state) => ({
  heal: (amount) => {
    state.health = Math.min(100, state.health + amount);
    return `${state.name} heals to ${state.health}`;
  },
});

function createPaladin(name) {
  const state = { name, health: 80, mana: 20 };
  return Object.freeze({
    ...canFight(state),
    ...canCast(state),
    ...canHeal(state),
    get status() { return { ...state }; },
  });
}

const paladin = createPaladin("Uther");
console.log(paladin.fight());   // "Uther swings a sword"
console.log(paladin.cast());    // "Uther casts fireball (mana left: 10)"
console.log(paladin.heal(30));  // "Uther heals to 100"
console.log(paladin.status);    // { name: 'Uther', health: 100, mana: 10 }
```

**Explanation:** each behavior is a small function that receives shared `state` and returns methods. `createPaladin` combines exactly the behaviors it needs. `state` is private (captured in closures), and `status` returns a copy. Adding a `createBattleMage` only requires combining different behaviors, with no duplication.

**Caution:** spreading behaviors means a later behavior silently overwrites a method with the same name from an earlier one. Keep method names distinct or detect conflicts.

### Example 3: Composition through delegation and dependency injection

```javascript
class OrderService {
  constructor({ repository, paymentGateway, notifier }) {
    this.repository = repository;
    this.paymentGateway = paymentGateway;
    this.notifier = notifier;
  }

  async placeOrder(order) {
    const payment = await this.paymentGateway.charge(order.totalCents);
    const saved = await this.repository.save({ ...order, paymentId: payment.id });
    await this.notifier.send(order.customerEmail, `Order ${saved.id} confirmed`);
    return saved;
  }
}

// Production would pass real implementations; tests pass simple fakes:
const fakeDeps = {
  repository: { save: async (order) => ({ ...order, id: "ord_1" }) },
  paymentGateway: { charge: async () => ({ id: "pay_1" }) },
  notifier: { send: async (to, msg) => console.log(`notify ${to}: ${msg}`) },
};

new OrderService(fakeDeps)
  .placeOrder({ totalCents: 2500, customerEmail: "ada@example.com" })
  .then((order) => console.log(order.paymentId)); // logs the notification, then "pay_1"
```

**Explanation:** `OrderService` **has** a repository, a payment gateway, and a notifier. It does not inherit from any of them. Each collaborator can be swapped (Stripe vs PayPal, email vs SMS) without changing `OrderService`, and testing requires no real database or network.

### Example 4: Functional mixins with classes

```javascript
const Serializable = (Base) => class extends Base {
  toJSON() {
    return { type: this.constructor.name, ...this };
  }
};

const Timestamped = (Base) => class extends Base {
  constructor(...args) {
    super(...args);
    this.createdAt = new Date(0).toISOString();
  }
};

class Entity {
  constructor(id) {
    this.id = id;
  }
}

class Invoice extends Serializable(Timestamped(Entity)) {}

console.log(JSON.stringify(new Invoice("inv_1")));
// {"type":"Invoice","id":"inv_1","createdAt":"1970-01-01T00:00:00.000Z"}
```

**Explanation:** "subclass factory" mixins take a base class and return a subclass with added behavior. They let you compose behaviors into a class hierarchy without one rigid tree. (`new Date(0)` keeps the output deterministic.) Use sparingly: long mixin chains become hard to debug.

## 5. Real-World Use Cases

- **React:** moved from class inheritance and mixins to composition with components and hooks (`useAuth`, `useFetch`), which are composable units of behavior.
- **Node.js services:** controllers composed from injected repositories, caches, and clients.
- **Game development:** entity-component systems compose entities from components (position, physics, rendering).
- **Middleware pipelines:** Express and Koa compose request handling from small functions.
- **Where inheritance still fits:** `class ValidationError extends Error`, `class MyElement extends HTMLElement`, Node.js `Transform` streams.

## 6. Common Interview Follow-Up Questions

**Q: Why favor composition over inheritance?**
A: It reduces coupling, avoids fragile base classes and rigid hierarchies, allows flexible combinations of behavior, and makes testing easier through dependency injection.

**Q: When is inheritance the right choice?**
A: For true, stable "is-a" relationships with shallow hierarchies, or when a framework requires extending a base class.

**Q: What is a mixin?**
A: A way to add a reusable set of methods to objects or classes without single-parent inheritance, for example `Object.assign(Target.prototype, mixin)` or subclass factories.

**Q: What is the fragile base class problem?**
A: Changes to a base class unexpectedly break subclasses that depend on its internal behavior.

## 7. Common Mistakes and Best Practices

- **Mistake:** creating inheritance hierarchies just to share utility methods.
- **Mistake:** deep hierarchies (more than 2–3 levels).
- **Mistake:** mixins that silently overwrite each other's methods.
- **Best practice:** ask "is it really an X?" before using `extends`.
- **Best practice:** inject collaborators instead of instantiating them inside classes.
- **Best practice:** keep behavior units small, focused, and independently testable.

## 8. Key Takeaways

- Inheritance = "is-a" and tight coupling; composition = "has-a"/"can-do" and loose coupling.
- Deep hierarchies are fragile and struggle with combinations of behavior.
- Compose with delegation, dependency injection, behavior factories, and mixins.
- Composition improves flexibility and testability.
- Keep inheritance for shallow, stable taxonomies like custom errors.

## References

- [MDN: Classes — extends and mix-ins](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/extends#mix-ins)
- [JavaScript.info: Mixins](https://javascript.info/mixins)
- [React: Thinking in React (composition)](https://react.dev/learn/thinking-in-react)
