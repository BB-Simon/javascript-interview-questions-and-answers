# Question 22: Inheritance with `extends` and `super`

## 1. Interview Question

How does class inheritance work in JavaScript with `extends` and `super`? Why must you call `super()` before using `this` in a subclass constructor, and how do you override and extend parent methods?

## 2. Short Interview Answer

`class Child extends Parent` sets up **two prototype links**: `Child.prototype` inherits from `Parent.prototype` (so instances get parent methods), and `Child` itself inherits from `Parent` (so static members are inherited). In a subclass constructor, you must call **`super(...args)`** before accessing `this`, because in derived classes the **parent constructor creates and initializes the object**; until `super()` returns, `this` does not exist and accessing it throws a `ReferenceError`. If a subclass has no constructor, a default one forwards all arguments to `super`. Subclasses can **override** methods by defining a method with the same name, and can **extend** the parent behavior by calling `super.method()` inside it. Inheritance should model a true "is-a" relationship; for sharing behavior across unrelated types, composition is usually better.

## 3. Detailed Explanation

### The two prototype chains created by `extends`

```mermaid
flowchart BT
    subgraph InstanceChain["Instance chain (methods)"]
        inst["admin instance<br/>own: name, permissions"]
        CP["Admin.prototype<br/>describe(), grant()"]
        PP["User.prototype<br/>describe(), login()"]
        OP["Object.prototype"]
        inst -- "[[Prototype]]" --> CP
        CP -- "[[Prototype]]" --> PP
        PP -- "[[Prototype]]" --> OP
    end

    subgraph StaticChain["Constructor chain (static members)"]
        C["Admin (class)<br/>static fromJSON()"]
        P["User (class)<br/>static create()"]
        FP["Function.prototype"]
        C -- "[[Prototype]]" --> P
        P -- "[[Prototype]]" --> FP
    end

    classDef inst fill:#bbf7d0,stroke:#15803d,color:#000
    classDef child fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef parent fill:#fde68a,stroke:#b45309,color:#000
    classDef base fill:#e5e7eb,stroke:#374151,color:#000
    class inst inst
    class CP,C child
    class PP,P parent
    class OP,FP base
```

**Reading the diagram:** method lookups on an `Admin` instance check the instance, then `Admin.prototype`, then `User.prototype`. Static lookups on `Admin` (like `Admin.create()`) check `Admin`, then `User`. That is why static methods are inherited too.

### Why `super()` must come first

In a **base** class, `new` creates the object before the constructor runs. In a **derived** class, the derived constructor does **not** create the object; it delegates creation to the parent via `super()`. This design allows subclassing built-ins like `Array` and `Error`, whose objects have special internal structure that only their own constructors can create. Consequences:

- Accessing `this` before `super()` → `ReferenceError: Must call super constructor in derived class before accessing 'this'`.
- Instance **fields** of the derived class are initialized right **after** `super()` returns.
- If you omit the constructor, JavaScript uses `constructor(...args) { super(...args); }`.

### `super` in methods

- `super.method(...)` calls the parent's version of a method with the current `this`.
- `super` is bound to the object where the method was **defined** (via an internal `[[HomeObject]]`), not dynamically, so it works correctly even with deep hierarchies.
- `super` also works in static methods (refers to the parent class) and in object literal methods.

## 4. Code Examples

### Example 1: Basic inheritance and overriding

```javascript
class User {
  constructor(name) {
    this.name = name;
  }

  describe() {
    return `${this.name} (user)`;
  }

  canEdit() {
    return false;
  }
}

class Admin extends User {
  constructor(name, permissions = []) {
    super(name);                 // must run before using `this`
    this.permissions = permissions;
  }

  describe() {
    return `${super.describe()} with admin rights`; // extend parent behavior
  }

  canEdit() {
    return true;                 // override completely
  }
}

const admin = new Admin("Ada", ["users:delete"]);
console.log(admin.describe());          // "Ada (user) with admin rights"
console.log(admin.canEdit());           // true
console.log(admin instanceof Admin);    // true
console.log(admin instanceof User);     // true
console.log(Object.getPrototypeOf(Admin.prototype) === User.prototype); // true
```

**Explanation:** `super(name)` runs `User`'s constructor, which sets `this.name`. `describe` extends the parent's result via `super.describe()`, while `canEdit` replaces the parent's behavior. `instanceof` is true for both classes because both prototypes are in the chain.

### Example 2: Forgetting `super()`

```javascript
class Animal {
  constructor(name) {
    this.name = name;
  }
}

class Dog extends Animal {
  constructor(name) {
    this.sound = "woof"; // ❌ before super()
    super(name);
  }
}

try {
  new Dog("Rex");
} catch (error) {
  console.log(error.name); // "ReferenceError"
}
```

**Explanation:** the object does not exist until `super()` returns, so `this` is unavailable. Fix: call `super(name)` first, then set `this.sound`.

### Example 3: Default constructor and inherited statics

```javascript
class Model {
  static tableName = "models";

  static create(data) {
    return new this(data); // `this` is the class the method was called on
  }

  constructor(data = {}) {
    Object.assign(this, data);
  }
}

class Product extends Model {
  static tableName = "products";
  // no constructor: defaults to constructor(...args) { super(...args); }
}

const product = Product.create({ name: "Lamp", price: 30 });
console.log(product instanceof Product); // true
console.log(product.name);               // "Lamp"
console.log(Product.tableName);          // "products" (overridden static)
```

**Explanation:** `Product.create` is inherited from `Model` through the constructor chain. Inside a static method, `this` is the class it was called on (`Product`), so `new this(data)` creates a `Product`. This pattern is common in ORMs.

### Example 4: Field initialization order in derived classes

```javascript
class Base {
  constructor() {
    this.log = ["Base constructor"];
    this.init();
  }
  init() {
    this.log.push("Base init");
  }
}

class Derived extends Base {
  greeting = "hello"; // initialized AFTER super() returns

  init() {
    this.log.push(`Derived init: greeting is ${this.greeting}`);
  }
}

console.log(new Derived().log);
// ['Base constructor', 'Derived init: greeting is undefined']
```

**Explanation:** the base constructor calls `this.init()`, which dispatches to the **overridden** `Derived.init` (polymorphism). But `Derived`'s field `greeting` is not initialized until `super()` finishes, so it is still `undefined`. Lesson: avoid calling overridable methods from constructors.

### Example 5: Overriding with validation, calling the parent

```javascript
class Logger {
  log(message) {
    return `[LOG] ${message}`;
  }
}

class TimestampLogger extends Logger {
  log(message) {
    const stamped = `${new Date(0).toISOString()} ${message}`;
    return super.log(stamped);
  }
}

class SanitizingLogger extends TimestampLogger {
  log(message) {
    return super.log(message.replace(/password=\S+/g, "password=***"));
  }
}

console.log(new SanitizingLogger().log("login password=hunter2"));
// "[LOG] 1970-01-01T00:00:00.000Z login password=***"
```

**Explanation:** each level calls `super.log`, forming a chain: sanitize → timestamp → prefix. `new Date(0)` is used so the output is predictable. This shows how `super` reaches the immediate parent's version, even across several levels.

## 5. Real-World Use Cases

- **Error hierarchies:** `class NotFoundError extends HttpError extends Error`.
- **Framework base classes:** `class MyComponent extends HTMLElement` (Web Components), `class Model extends Sequelize.Model`.
- **Stream classes in Node.js:** `class Uppercase extends Transform { _transform(chunk, enc, cb) { ... } }`.
- **Template method pattern:** a base class defines an algorithm and subclasses override specific steps.

## 6. Common Interview Follow-Up Questions

**Q: Why can't you use `this` before `super()`?**
A: In derived classes the parent constructor creates the object. `this` is uninitialized until `super()` returns.

**Q: Are static methods inherited?**
A: Yes. `extends` sets the child class's `[[Prototype]]` to the parent class.

**Q: What does `super.method()` do?**
A: Calls the parent class's implementation of `method` with the current `this`.

**Q: Can you extend a constructor function or `null`?**
A: You can extend any constructor (including old-style functions). `extends null` is possible but rarely useful.

**Q: Does JavaScript support multiple inheritance?**
A: No. A class has one parent. Use mixins or composition to combine behaviors.

## 7. Common Mistakes and Best Practices

- **Mistake:** accessing `this` before `super()`.
- **Mistake:** calling overridable methods in constructors (subclass fields are not ready yet).
- **Mistake:** deep inheritance hierarchies that are fragile and hard to change ("fragile base class" problem).
- **Mistake:** inheriting just to reuse code when there is no real "is-a" relationship.
- **Best practice:** keep hierarchies shallow (1–2 levels) and prefer composition for shared behavior.

## 8. Key Takeaways

- `extends` links both instance prototypes and constructors (statics are inherited).
- Derived constructors must call `super()` before using `this`.
- Derived fields initialize after `super()` returns.
- Override methods by redefining; extend them with `super.method()`.
- Use inheritance for true "is-a" relationships; otherwise prefer composition.

## References

- [MDN: extends](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/extends)
- [MDN: super](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/super)
- [JavaScript.info: Class inheritance](https://javascript.info/class-inheritance)
- [JavaScript.info: Static properties and methods](https://javascript.info/static-properties-methods)
