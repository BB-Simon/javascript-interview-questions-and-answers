# Question 24: Static Methods, Getters, and Setters

## 1. Interview Question

What are static methods and properties in JavaScript classes, and when should you use them? What are getters and setters, and what are their common use cases and pitfalls?

## 2. Short Interview Answer

**Static** members belong to the **class itself**, not to instances: you call them as `ClassName.method()`. Use them for functionality related to the class but not to a specific instance: factory methods (`User.fromJSON()`), utility functions (`Math.max`, `Array.isArray`), constants, and registries or caches shared by all instances. Inside a static method, `this` is the class (or a subclass when inherited). **Getters** (`get prop()`) and **setters** (`set prop(value)`) are **accessor properties**: they look like normal properties when used (`obj.prop`, `obj.prop = x`) but run functions behind the scenes. Getters are used for **computed or derived values** and read-only views; setters for **validation, normalization, and triggering side effects** on assignment. Pitfalls: expensive or side-effectful getters, infinite recursion when a setter assigns to its own property name, and a getter without a setter being silently read-only in sloppy mode.

## 3. Detailed Explanation

### Static members

| Kind | Syntax | Access |
|---|---|---|
| Static method | `static create() {}` | `MyClass.create()` |
| Static field | `static count = 0;` | `MyClass.count` |
| Private static | `static #cache = new Map();` | Only inside the class body |
| Static block | `static { ... }` | Runs once at class definition |

Static members are **not** available on instances (`new MyClass().create` is `undefined`). They are inherited by subclasses through the constructor's prototype chain.

### Accessor properties

An object property is either:

- A **data property**: stores a value (`{ value, writable, enumerable, configurable }`).
- An **accessor property**: defined by functions (`{ get, set, enumerable, configurable }`).

You can define accessors in:

- Object literals: `{ get fullName() { ... } }`
- Classes: `get fullName() { ... }` (on the prototype)
- `Object.defineProperty(obj, "x", { get() {...}, set(v) {...} })`

### Getter/setter rules

- A getter takes no parameters; a setter takes exactly one.
- A getter without a setter makes the property read-only: assignments throw in strict mode and are ignored in sloppy mode.
- Accessors usually store the real value in a **different** place (a private field or a closure variable). Assigning `this.name = value` inside `set name()` calls the setter again → infinite recursion.

## 4. Code Examples

### Example 1: Static factory methods and constants

```javascript
class Money {
  static CURRENCIES = ["USD", "EUR", "GBP"];

  constructor(cents, currency) {
    if (!Money.CURRENCIES.includes(currency)) {
      throw new RangeError(`Unsupported currency: ${currency}`);
    }
    this.cents = cents;
    this.currency = currency;
  }

  static fromDecimal(amount, currency) {
    return new Money(Math.round(amount * 100), currency);
  }

  static zero(currency) {
    return new Money(0, currency);
  }

  add(other) {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }

  toString() {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}

const total = Money.fromDecimal(19.99, "USD").add(Money.fromDecimal(0.01, "USD"));
console.log(String(total));                 // "20.00 USD"
console.log(String(Money.zero("EUR")));     // "0.00 EUR"
console.log(typeof new Money(1, "USD").fromDecimal); // "undefined" (static, not on instances)
```

**Explanation:** `fromDecimal` and `zero` are **named constructors**: they describe how an instance is created more clearly than overloading the constructor. `CURRENCIES` is a class-level constant. Storing money as integer cents avoids floating-point errors.

### Example 2: Static registry with `this` in static methods

```javascript
class Plugin {
  static #registry = new Map();

  static register(name) {
    Plugin.#registry.set(name, this); // `this` = the class that called register
    return this;
  }

  static create(name, options) {
    const PluginClass = Plugin.#registry.get(name);
    if (!PluginClass) throw new Error(`Unknown plugin: ${name}`);
    return new PluginClass(options);
  }

  constructor(options = {}) {
    this.options = options;
  }
}

class MarkdownPlugin extends Plugin {}
class CsvPlugin extends Plugin {}

MarkdownPlugin.register("markdown");
CsvPlugin.register("csv");

const plugin = Plugin.create("csv", { delimiter: ";" });
console.log(plugin instanceof CsvPlugin); // true
console.log(plugin.options.delimiter);    // ";"
```

**Explanation:** `register` is inherited by subclasses. When called as `CsvPlugin.register(...)`, `this` is `CsvPlugin`, so the registry maps names to the correct classes. The registry is a private static field, so only the class can modify it.

### Example 3: Getters for derived values

```javascript
class Cart {
  #items = [];

  add(item) {
    this.#items.push(item);
    return this;
  }

  get itemCount() {
    return this.#items.reduce((count, item) => count + item.qty, 0);
  }

  get total() {
    return this.#items.reduce((sum, item) => sum + item.price * item.qty, 0);
  }

  get isEmpty() {
    return this.#items.length === 0;
  }
}

const cart = new Cart().add({ price: 10, qty: 2 }).add({ price: 5, qty: 1 });
console.log(cart.itemCount, cart.total, cart.isEmpty); // 3 25 false
```

**Explanation:** `total` is always computed from the current items, so it can never get out of sync (unlike storing a separate `total` field that must be updated on every change). Callers read it like a property, without parentheses.

### Example 4: Setters for validation and normalization

```javascript
class UserProfile {
  #email = "";

  get email() {
    return this.#email;
  }

  set email(value) {
    const normalized = String(value).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      throw new TypeError(`Invalid email: ${value}`);
    }
    this.#email = normalized;
  }
}

const profile = new UserProfile();
profile.email = "  Ada@Example.COM ";
console.log(profile.email); // "ada@example.com"

try {
  profile.email = "not-an-email";
} catch (error) {
  console.log(error.message); // "Invalid email: not-an-email"
}
```

**Explanation:** the setter runs on every assignment, normalizing and validating the input. The value is stored in a private field, so the setter is the only way to change it. (The regular expression is intentionally simple; real email validation is usually looser or done by sending a confirmation email.)

### Example 5: The infinite recursion pitfall

```javascript
const broken = {
  set name(value) {
    this.name = value; // calls the setter again → infinite recursion
  },
};

try {
  broken.name = "Ada";
} catch (error) {
  console.log(error instanceof RangeError); // true ("Maximum call stack size exceeded")
}

const fixed = {
  _name: "",
  get name() { return this._name; },
  set name(value) { this._name = value.trim(); },
};
fixed.name = "  Ada ";
console.log(fixed.name); // "Ada"
```

**Explanation:** store the backing value under a different key (a private field in classes, or a closure variable). Here `_name` is used for simplicity in an object literal.

### Example 6: Defining accessors with `Object.defineProperty`

```javascript
function createTemperature(celsius) {
  const temp = {};
  Object.defineProperty(temp, "fahrenheit", {
    get: () => celsius * 9 / 5 + 32,
    set: (f) => { celsius = (f - 32) * 5 / 9; },
    enumerable: true,
  });
  Object.defineProperty(temp, "celsius", {
    get: () => celsius,
    enumerable: true,
  });
  return temp;
}

const t = createTemperature(100);
console.log(t.fahrenheit); // 212
t.fahrenheit = 32;
console.log(t.celsius);    // 0
```

**Explanation:** accessors can be added to any object. Here the backing value lives in the closure variable `celsius`. This is how some libraries (Vue 2's reactivity system, for example) intercepted property access before `Proxy` was widely available.

## 5. Real-World Use Cases

- **Static:** `Date.now()`, `Promise.all()`, `Object.keys()`, `Array.from()`; ORM methods like `User.findById()`; factories like `Money.fromDecimal()`.
- **Getters:** computed totals, `isValid`/`isEmpty` flags, read-only exposure of private state, lazy computations.
- **Setters:** input normalization, validation, change notifications in reactive systems.
- **Frameworks:** Lit and Web Components use setters to trigger re-rendering when properties change.

## 6. Common Interview Follow-Up Questions

**Q: Can you call a static method on an instance?**
A: Not directly. Use `instance.constructor.method()` or the class name.

**Q: What is `this` inside a static method?**
A: The class it was called on (which may be a subclass).

**Q: Do getters run every time they are accessed?**
A: Yes. For expensive computations, cache the result (lazy getter) or compute it once.

**Q: Do getters appear in `JSON.stringify`?**
A: Class getters live on the prototype and are not own properties, so they are not included. Own enumerable accessors (like those defined with `defineProperty` above) are included, with the getter's current value.

## 7. Common Mistakes and Best Practices

- **Mistake:** putting instance-specific logic in static methods (or vice versa).
- **Mistake:** expensive or side-effectful getters that surprise readers.
- **Mistake:** setter recursion by assigning to the same property.
- **Mistake:** getter without setter, then trying to assign (silent failure in sloppy mode).
- **Best practice:** use static factories for clear construction; getters for derived values; setters for validation.
- **Best practice:** keep accessors fast and free of surprising side effects.

## 8. Key Takeaways

- Static members belong to the class, are inherited by subclasses, and are not on instances.
- Use statics for factories, utilities, constants, and shared registries.
- Getters/setters are accessor properties that run functions on read/write.
- Use getters for derived values and setters for validation/normalization.
- Store backing values separately to avoid setter recursion.

## References

- [MDN: static](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/static)
- [MDN: get](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/get)
- [MDN: set](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/set)
- [JavaScript.info: Property getters and setters](https://javascript.info/property-accessors)
- [JavaScript.info: Static properties and methods](https://javascript.info/static-properties-methods)
