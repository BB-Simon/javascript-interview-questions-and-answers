# Question 33: Private Fields and Encapsulation Internals

## 1. Interview Question

How do `#private` class fields and methods work, and how are they different from closures, `WeakMap`-based privacy, symbols, and TypeScript's `private`? Explain brand checks (`#x in obj`), the limitations of private fields with proxies and inheritance, and when each encapsulation technique is appropriate.

## 2. Short Interview Answer

`#private` fields and methods are **hard private**: they are not properties at all, but entries in a hidden, per-object **private name** table that only code **lexically inside the class body** can access. They are invisible to `Object.keys`, `Reflect.ownKeys`, `JSON.stringify`, `for...in`, and proxies, and accessing them from outside is a **SyntaxError** (at parse time). Each class declaration creates **unique private names**, so a subclass cannot access a parent's `#field`, and two classes with the same `#name` do not collide. Accessing `obj.#x` on an object that lacks it throws a **TypeError**, which enables **brand checks**: `#x in obj` (ES2022) tests whether an object was constructed by the class, a robust replacement for `instanceof` that can't be fooled by prototype manipulation. Limitations: **proxies** wrapping instances break private access (the proxy is a different object without the private slots), private fields are **not inherited across classes** (only via the parent's own methods), and they complicate mocking in tests. Alternatives: **closures** (privacy via scope, used by factory functions), **`WeakMap`** keyed by instances (the pre-ES2022 pattern, also used by transpilers), **symbols** (only soft privacy: discoverable via `Object.getOwnPropertySymbols`), **`_underscore` conventions** (no privacy), and **TypeScript `private`** (compile-time only; the property is public at runtime).

## 3. Detailed Explanation

### Privacy techniques compared

| Technique | Truly private at runtime | Visible via reflection | Per-instance cost | Subclass access | Notes |
|---|---|---|---|---|---|
| `#field` | ✅ | ❌ | Low | ❌ | Engine-enforced; brand checks |
| Closure (factory) | ✅ | ❌ | Methods per instance | — | No `this` issues |
| `WeakMap` per class | ✅ (if map is module-private) | ❌ | Map entry | Via shared module | Transpiler output for `#` |
| Symbol key | ❌ (soft) | `getOwnPropertySymbols` | Low | ✅ | Avoids accidental collisions |
| `_underscore` | ❌ | ✅ | Low | ✅ | Convention only |
| TS `private` | ❌ | ✅ | Low | ❌ (compile time) | Erased at runtime |

### How private names work

```mermaid
flowchart LR
    subgraph ClassBody["class Account { #balance; deposit() {...} }"]
        PN["Private name #balance<br/>(unique to this class declaration)"]
        M["methods: lexical access to #balance"]
    end
    subgraph Instance["account object"]
        PP["public properties:<br/>owner"]
        PS["private elements slot:<br/>#balance → 100"]
    end
    OUT["Outside code / Proxy / Reflect"] -.->|"cannot name #balance<br/>(SyntaxError) or see it"| PS
    M -->|"this.#balance"| PS

    classDef cls fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef inst fill:#bbf7d0,stroke:#15803d,color:#000
    classDef out fill:#fecaca,stroke:#b91c1c,color:#000
    class PN,M cls
    class PP,PS inst
    class OUT out
```

**Reading the diagram:** a private name is a lexical binding inside the class body. Objects created by the class carry private elements keyed by that name. Code outside the body cannot even refer to the name, so there is nothing to reflect on.

### Private member kinds

| Syntax | Kind |
|---|---|
| `#count = 0` | Private instance field |
| `#validate() {}` | Private method (on instances, not writable) |
| `get #total() {}` | Private accessor |
| `static #registry = new Map()` | Private static field |
| `static #create() {}` | Private static method |
| `#count in obj` | Brand check |

## 4. Code Examples

### Example 1: Hard privacy and invariants

```javascript
class Account {
  #balance = 0;
  #history = [];

  constructor(owner) {
    this.owner = owner;
  }

  deposit(amount) {
    this.#assertPositive(amount);
    this.#balance += amount;
    this.#history.push({ type: "deposit", amount });
    return this;
  }

  get balance() {
    return this.#balance;
  }

  get history() {
    return this.#history.map((entry) => ({ ...entry })); // copies: callers can't mutate internals
  }

  #assertPositive(amount) {
    if (!(amount > 0)) throw new RangeError("Amount must be positive");
  }
}

const account = new Account("Ada").deposit(50).deposit(25);
console.log(account.balance);                 // 75
console.log(Object.keys(account));            // ['owner']
console.log(JSON.stringify(account));         // {"owner":"Ada"}
console.log(Reflect.ownKeys(account));        // ['owner']
account.history.push({ type: "fake" });       // affects only the copy
console.log(account.history.length);          // 2
```

**Explanation:** the balance can only change through `deposit`, which validates input. Returning copies of internal arrays completes the encapsulation. Writing `account.#balance` outside the class is a SyntaxError at parse time.

### Example 2: Brand checks with `#x in obj`

```javascript
class Money {
  #cents;
  constructor(cents) {
    this.#cents = cents;
  }

  static isMoney(value) {
    return value !== null && typeof value === "object" && #cents in value;
  }

  add(other) {
    if (!Money.isMoney(other)) throw new TypeError("Expected Money");
    return new Money(this.#cents + other.#cents); // can read other instances' private fields
  }

  toString() {
    return `$${(this.#cents / 100).toFixed(2)}`;
  }
}

const fake = Object.create(Money.prototype);           // passes instanceof!
console.log(fake instanceof Money, Money.isMoney(fake)); // true false
console.log(String(new Money(150).add(new Money(275)))); // "$4.25"

try {
  new Money(1).add(fake);
} catch (error) {
  console.log(error.message); // "Expected Money"
}
```

**Explanation:** `instanceof` checks the prototype chain, which can be faked. A brand check verifies the object was actually initialized by the class constructor. Note that methods can access private fields of **other** instances of the same class.

### Example 3: Proxies and private fields

```javascript
class Temperature {
  #celsius = 20;
  get celsius() {
    return this.#celsius;
  }
}

const temp = new Temperature();
const logged = new Proxy(temp, {
  get(target, key, receiver) {
    return Reflect.get(target, key, receiver); // receiver = proxy → getter runs with this = proxy
  },
});

try {
  console.log(logged.celsius);
} catch (error) {
  console.log(error.constructor.name); // "TypeError" (cannot read private member from the proxy)
}

const fixed = new Proxy(temp, {
  get(target, key) {
    const value = Reflect.get(target, key, target); // use the real target as receiver
    return typeof value === "function" ? value.bind(target) : value;
  },
});
console.log(fixed.celsius); // 20
```

**Explanation:** private fields are not forwarded through proxies. Frameworks using proxies for reactivity (Vue, MobX) document this limitation; the workaround is to pass the target as the receiver and bind methods, at the cost of some proxy behavior.

### Example 4: Subclasses cannot access parent private fields

```javascript
class Shape {
  #id = Math.random().toString(36).slice(2, 8);
  get id() {
    return this.#id;
  }
}

class Circle extends Shape {
  // #id here would be a DIFFERENT private name, not the parent's
  describe() {
    return `circle ${this.id}`; // must use the parent's public/protected API
  }
}

const circle = new Circle();
console.log(circle.describe().startsWith("circle "), circle.id.length); // true 6
```

**Explanation:** there is no `protected` in JavaScript. Share data with subclasses through methods/accessors, a module-scoped symbol, or composition. TypeScript's `protected` is compile-time only.

### Example 5: The `WeakMap` pattern (what transpilers emit)

```javascript
const _balance = new WeakMap();

class LegacyAccount {
  constructor(initial) {
    _balance.set(this, initial);
  }
  deposit(amount) {
    _balance.set(this, _balance.get(this) + amount);
    return this;
  }
  get balance() {
    return _balance.get(this);
  }
}

console.log(new LegacyAccount(10).deposit(5).balance); // 15
// Anyone with access to the module-level _balance map could read/write it,
// so privacy depends on keeping the map unexported.
```

**Explanation:** before `#fields`, a module-private `WeakMap` provided real privacy without leaking memory (entries disappear with their instances). Babel and TypeScript still emit similar code when targeting older environments.

## 5. Real-World Use Cases

- **SDKs and libraries:** hiding credentials, internal state, and implementation details.
- **Domain models:** protecting invariants (balances, state machines).
- **Security-sensitive code:** preventing tampering by third-party scripts.
- **Brand checks:** robust type checks in libraries (the spec's own built-ins use internal slots similarly).

## 6. Common Interview Follow-Up Questions

**Q: Are `#private` fields really private?**
A: Yes. They are enforced by the engine and inaccessible to reflection or proxies.

**Q: How do you test private methods?**
A: Test through the public API; if a private method needs its own tests, it may deserve its own module.

**Q: What's the difference between TypeScript `private` and `#private`?**
A: TypeScript `private` is erased at runtime (the property is public); `#private` is enforced at runtime.

**Q: Why might a framework break with private fields?**
A: Proxy-based reactivity wraps instances, and private access through the proxy throws a TypeError.

## 7. Common Mistakes and Best Practices

- **Mistake:** relying on `_underscore` or TS `private` for runtime security.
- **Mistake:** exposing mutable internal objects through getters.
- **Mistake:** wrapping class instances with private fields in proxies without handling the receiver.
- **Best practice:** use `#private` for invariants, closures for factory-style objects.
- **Best practice:** use brand checks (`#x in obj`) instead of `instanceof` for robust type checks.

## 8. Key Takeaways

- `#private` members are engine-enforced, lexically scoped, and invisible to reflection.
- Private names are unique per class declaration; subclasses can't access parent privates.
- `#x in obj` provides reliable brand checks.
- Proxies don't forward private member access.
- Choose among `#private`, closures, `WeakMap`, symbols, and conventions based on needs.

## References

- [MDN: Private properties](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties)
- [MDN: in operator (private brand checks)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/in#using_the_in_operator_to_implement_branded_checks)
- [v8.dev: Public and private class fields](https://v8.dev/features/class-fields)
- [TC39: Ergonomic brand checks for private fields](https://github.com/tc39/proposal-private-fields-in-in)
- [TypeScript Handbook: Classes (private vs #private)](https://www.typescriptlang.org/docs/handbook/2/classes.html#caveats)
