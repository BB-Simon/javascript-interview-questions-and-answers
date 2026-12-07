# Question 21: JavaScript Classes

## 1. Interview Question

How do classes work in JavaScript? Are they just "syntactic sugar" over prototypes? What features do classes add, such as fields, private members, and static blocks?

## 2. Short Interview Answer

A `class` (ES2015) is a cleaner syntax for creating constructor functions and prototype-based objects. `class User { constructor(name) { this.name = name; } greet() {} }` creates a function `User`, puts `greet` on `User.prototype`, and instances delegate to it, the same mechanism as constructor functions. But classes are **more than sugar**: class code is always in **strict mode**; a class **cannot be called without `new`**; methods are **non-enumerable**; class declarations are in the **TDZ** until defined (not usable before declaration like function declarations); and classes support features with no simple ES5 equivalent: **public fields**, truly **private `#fields` and `#methods`**, **static** members and **static initialization blocks**, accessors, and proper subclassing of built-ins with `extends`/`super`.

## 3. Detailed Explanation

### Anatomy of a modern class

```javascript
class Account {
  static #nextId = 1;            // private static field
  static bankName = "JS Bank";   // public static field

  id = Account.#nextId++;        // public instance field (initialized per instance)
  #balance = 0;                  // private instance field
  owner;                         // field declared without initializer (undefined)

  constructor(owner) {           // runs after field initializers (in base classes)
    this.owner = owner;
  }

  deposit(amount) {              // prototype method (shared)
    this.#validate(amount);
    this.#balance += amount;
    return this;
  }

  get balance() {                // getter (accessor on the prototype)
    return this.#balance;
  }

  #validate(amount) {            // private method
    if (amount <= 0) throw new RangeError("Amount must be positive");
  }

  static compare(a, b) {         // static method (on the class itself)
    return a.balance - b.balance;
  }

  static {                       // static initialization block (ES2022)
    // runs once when the class is evaluated
  }
}
```

### Where each member lives

| Member | Location |
|---|---|
| Methods, getters, setters | `Account.prototype` (shared) |
| Public instance fields | Each instance (own property) |
| Private `#fields` | Each instance, in a hidden internal slot (not a property) |
| Static methods/fields | The class (constructor function) itself |

### Class vs constructor function differences

| Feature | Constructor function | Class |
|---|---|---|
| Call without `new` | Allowed (bug-prone) | `TypeError` |
| Strict mode | Only if opted in | Always |
| Methods enumerable | Yes (if assigned) | No |
| Hoisting | Fully hoisted (declarations) | TDZ |
| Private members | Only via closures | `#private` syntax |
| Extending built-ins (`Array`, `Error`) | Awkward | Works with `extends` |

### Private fields (`#`)

- Accessible **only inside the class body**; attempting `obj.#x` outside is a `SyntaxError` (detected when the code is parsed).
- Not visible through `Object.keys`, `JSON.stringify`, or proxies; they are not properties at all.
- Use `#x in obj` to check whether an object has the private field (a "brand check").

## 4. Code Examples

### Example 1: A class is still a function with a prototype

```javascript
class User {
  constructor(name) {
    this.name = name;
  }
  greet() {
    return `Hi, ${this.name}`;
  }
}

const ada = new User("Ada");

console.log(typeof User);                                  // "function"
console.log(Object.getPrototypeOf(ada) === User.prototype); // true
console.log(Object.hasOwn(ada, "greet"));                  // false (on the prototype)
console.log(Object.keys(User.prototype));                  // [] (methods are non-enumerable)

try {
  User("Bob");
} catch (error) {
  console.log(error.message); // "Class constructor User cannot be invoked without 'new'"
}
```

**Explanation:** the structure is the same as a constructor function, but with safer defaults: methods are not enumerable (so `for...in` does not list them) and calling without `new` throws.

### Example 2: Private fields and methods enforce invariants

```javascript
class BankAccount {
  #balance = 0;

  deposit(amount) {
    this.#assertPositive(amount);
    this.#balance += amount;
    return this.#balance;
  }

  withdraw(amount) {
    this.#assertPositive(amount);
    if (amount > this.#balance) throw new Error("Insufficient funds");
    this.#balance -= amount;
    return this.#balance;
  }

  get balance() {
    return this.#balance;
  }

  #assertPositive(amount) {
    if (!(amount > 0)) throw new RangeError("Amount must be positive");
  }

  static isAccount(value) {
    return value !== null && typeof value === "object" && #balance in value;
  }
}

const account = new BankAccount();
account.deposit(100);
account.withdraw(30);

console.log(account.balance);       // 70
try {
  account.balance = 1_000_000;      // getter only, no setter
} catch (error) {
  console.log(error.name);          // "TypeError" (in strict mode / ES modules)
}
console.log(account.balance);       // 70
console.log(JSON.stringify(account)); // "{}" (private fields are not serialized)
console.log(BankAccount.isAccount(account)); // true
console.log(BankAccount.isAccount({}));      // false
```

**Explanation:** `#balance` cannot be read or changed from outside, so the balance can only change through validated methods. The getter exposes a read-only view. `#balance in value` is a brand check that safely tests whether an object was created by this class. Note: the assignment `account.balance = ...` throws a `TypeError` in strict mode (for example, in ES modules) because there is a getter but no setter. In a sloppy-mode CommonJS script it is silently ignored and nothing is logged by the `catch`. Either way, the balance stays 70.

### Example 3: Fields vs constructor assignments and initialization order

```javascript
class Widget {
  log = [];                   // runs first (before constructor body)
  label = this.computeLabel(); // fields can call methods

  constructor(name) {
    this.name = name;
    this.log.push("constructor");
  }

  computeLabel() {
    this.log.push("field initializer");
    return "widget";
  }
}

const w = new Widget("Main");
console.log(w.log);   // ['field initializer', 'constructor']
console.log(w.label); // "widget"
```

**Explanation:** in a base class, instance fields are initialized in order **before** the constructor body runs. (In derived classes, fields are initialized right after `super()` returns.) Fields declared in order can depend on earlier fields.

### Example 4: Static members and static blocks

```javascript
class Temperature {
  static #conversions = new Map();
  static ABSOLUTE_ZERO_C = -273.15;

  static {
    Temperature.#conversions.set("C->F", (c) => c * 9 / 5 + 32);
    Temperature.#conversions.set("F->C", (f) => (f - 32) * 5 / 9);
  }

  static convert(value, direction) {
    const fn = Temperature.#conversions.get(direction);
    if (!fn) throw new Error(`Unsupported conversion: ${direction}`);
    return fn(value);
  }
}

console.log(Temperature.convert(100, "C->F")); // 212
console.log(Temperature.ABSOLUTE_ZERO_C);       // -273.15
```

**Explanation:** static members belong to the class itself, not instances. The static block runs once, when the class definition is evaluated, which is useful for complex setup of static data.

### Example 5: Extending built-ins

```javascript
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }

  get isClientError() {
    return this.status >= 400 && this.status < 500;
  }
}

const error = new HttpError(404, "Not Found");
console.log(error instanceof Error);  // true
console.log(error.isClientError);     // true
console.log(error.stack.split("\n")[0]); // "HttpError: Not Found"
```

**Explanation:** extending `Error` gives you `message` and `stack` while adding custom fields. Subclassing built-ins like `Error`, `Array`, and `Map` works correctly only with class syntax.

## 5. Real-World Use Cases

- **Domain models:** `Order`, `Invoice`, `User` with methods enforcing business rules.
- **Custom errors:** `ValidationError`, `HttpError` hierarchies.
- **Frameworks:** NestJS services and controllers, Angular components, Lit web components, TypeORM entities.
- **SDKs:** `new Stripe(apiKey)`, `new S3Client(config)` encapsulating configuration and methods.
- **Encapsulation:** private fields for tokens, connection handles, and internal caches.

## 6. Common Interview Follow-Up Questions

**Q: Are classes just syntactic sugar?**
A: Mostly they use the same prototype mechanism, but they add semantics you cannot easily replicate: mandatory `new`, strict mode, non-enumerable methods, TDZ behavior, private `#` members, and proper built-in subclassing.

**Q: Are class declarations hoisted?**
A: They are hoisted but remain in the TDZ, so using them before the declaration throws a `ReferenceError`.

**Q: What is the difference between a method and an arrow function field?**
A: Methods live once on the prototype and have dynamic `this`; arrow fields are created per instance and capture the instance as `this`.

**Q: How are `#private` fields different from the `_private` convention?**
A: `_private` is only a naming convention; the property is still public. `#private` is enforced by the language.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting `new` (classes throw, which is good).
- **Mistake:** passing methods as callbacks and losing `this`.
- **Mistake:** using deep class hierarchies where composition is simpler.
- **Mistake:** relying on `_underscore` naming for privacy.
- **Best practice:** use `#private` fields for real encapsulation.
- **Best practice:** keep classes small and focused; prefer composition for shared behavior.

## 8. Key Takeaways

- Classes create constructor functions with methods on the prototype.
- They add strict mode, mandatory `new`, non-enumerable methods, and TDZ behavior.
- Fields, private `#members`, getters/setters, static members, and static blocks are class features.
- Private fields are enforced by the language and invisible to the outside.
- Use `extends Error` for custom errors.

## References

- [MDN: Classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes)
- [MDN: Private properties](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties)
- [MDN: Static initialization blocks](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Static_initialization_blocks)
- [JavaScript.info: Class basic syntax](https://javascript.info/class)
- [JavaScript.info: Private and protected properties and methods](https://javascript.info/private-protected-properties-methods)
