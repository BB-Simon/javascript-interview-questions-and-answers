# Question 19: `__proto__` vs `prototype`

## 1. Interview Question

What is the difference between `__proto__` and `prototype` in JavaScript? How do they relate to each other when an object is created with a constructor?

## 2. Short Interview Answer

`prototype` is a **regular property that exists on functions** (constructor functions and classes, but not arrow functions or methods). It holds the object that will become the prototype of instances created with `new`. `__proto__` is an **accessor available on objects** (inherited from `Object.prototype`) that reads or writes the object's actual internal `[[Prototype]]` link. They connect like this: when you do `const user = new User()`, the engine sets `user.[[Prototype]]` to `User.prototype`, so `user.__proto__ === User.prototype` is `true`. In short: `prototype` belongs to the **constructor** and is a blueprint for instances; `__proto__` belongs to the **instance** and points to that blueprint. `__proto__` is a legacy feature; modern code uses `Object.getPrototypeOf(obj)` and `Object.setPrototypeOf(obj, proto)` (or `Object.create`).

## 3. Detailed Explanation

### Side-by-side

| | `Fn.prototype` | `obj.__proto__` |
|---|---|---|
| Exists on | Functions usable as constructors (and classes) | Objects (via `Object.prototype` getter/setter) |
| What it is | An ordinary object used as the prototype for instances of `Fn` | Accessor for the object's internal `[[Prototype]]` |
| Used by | The `new` operator | Property lookup (the prototype chain) |
| Modern alternative | (same) | `Object.getPrototypeOf` / `Object.setPrototypeOf` |
| Standard status | Core language | Legacy, kept for web compatibility (Annex B) |

### The relationships

```mermaid
flowchart LR
    User["function User(name)<br/>(constructor function)"]
    UP["User.prototype<br/>{ greet, constructor }"]
    ada["ada = new User('Ada')<br/>own: name"]
    OP["Object.prototype"]

    User -- ".prototype" --> UP
    UP -- ".constructor" --> User
    ada -- "[[Prototype]] (ada.__proto__)" --> UP
    UP -- "[[Prototype]]" --> OP
    User -- "[[Prototype]] (User.__proto__)" --> FP["Function.prototype<br/>call, apply, bind"]
    FP -- "[[Prototype]]" --> OP

    classDef ctor fill:#fde68a,stroke:#b45309,color:#000
    classDef proto fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef inst fill:#bbf7d0,stroke:#15803d,color:#000
    classDef base fill:#e5e7eb,stroke:#374151,color:#000
    class User ctor
    class UP,FP proto
    class ada inst
    class OP base
```

**Reading the diagram:**

- `User.prototype` (blue) is a property **of the function** (yellow).
- `ada.__proto__` (the `[[Prototype]]` link of the instance, green) points to `User.prototype`.
- The function `User` is itself an object, so it **also** has a `[[Prototype]]`: `Function.prototype`. That is why `User.call` exists. Note: `User.__proto__` is **not** `User.prototype`.

### The `constructor` property

Every function's default `prototype` object has a `constructor` property pointing back to the function. So `ada.constructor === User` works through inheritance (`ada` has no own `constructor`; it is found on `User.prototype`). Replacing `User.prototype` with a new object literal loses this link unless you restore it.

### Which functions have `prototype`?

| Function kind | Has `prototype`? | Can be used with `new`? |
|---|---|---|
| `function` declaration/expression | ✅ | ✅ |
| `class` | ✅ | ✅ (only with `new`) |
| Arrow function | ❌ | ❌ |
| Method shorthand (`{ m() {} }`) | ❌ | ❌ |
| `async function` | ❌ | ❌ |
| Generator `function*` | ✅ (for generator objects) | ❌ |

## 4. Code Examples

### Example 1: The core relationship

```javascript
function User(name) {
  this.name = name;
}
User.prototype.greet = function () {
  return `Hi, ${this.name}`;
};

const ada = new User("Ada");

console.log(Object.getPrototypeOf(ada) === User.prototype); // true
console.log(ada.__proto__ === User.prototype);              // true (legacy accessor)
console.log(ada.prototype);                                 // undefined: instances don't have it
console.log(User.prototype.constructor === User);           // true
console.log(ada.constructor === User);                      // true (inherited)
console.log(ada.greet());                                   // "Hi, Ada"
```

**Explanation:** instances do not have a `prototype` property; only the constructor function does. The instance's link is reachable through `Object.getPrototypeOf` (or `__proto__`).

### Example 2: A function's own `[[Prototype]]`

```javascript
function Product() {}

console.log(Object.getPrototypeOf(Product) === Function.prototype); // true
console.log(Object.getPrototypeOf(Product) === Product.prototype);  // false
console.log(typeof Product.call); // "function" (inherited from Function.prototype)
```

**Explanation:** a function has two different relationships: `Product.prototype` (blueprint for instances) and `Product`'s own `[[Prototype]]` (`Function.prototype`, where `call`/`apply`/`bind` live). Confusing these two is the most common mistake in this topic.

### Example 3: Replacing `prototype` loses `constructor`

```javascript
function Order() {}

Order.prototype = {
  total() { return 0; },
};

const order = new Order();
console.log(order.constructor === Order);  // false
console.log(order.constructor === Object); // true (found on Object.prototype)

// Fix: restore the constructor link (non-enumerable, like the original)
Object.defineProperty(Order.prototype, "constructor", {
  value: Order,
  enumerable: false,
  writable: true,
  configurable: true,
});
console.log(new Order().constructor === Order); // true
```

**Explanation:** assigning a new object literal to `prototype` replaces the default object that had `constructor`. Code that relies on `obj.constructor` (for example, cloning helpers) then breaks. Adding methods with `Order.prototype.total = ...` instead of replacing the object avoids the problem.

### Example 4: Modern APIs instead of `__proto__`

```javascript
const base = { kind: "base" };

const child = Object.create(base);            // set prototype at creation (preferred)
console.log(Object.getPrototypeOf(child) === base); // true

const other = {};
Object.setPrototypeOf(other, base);          // change later (slow; avoid in hot paths)
console.log(other.kind); // "base"

const viaLiteral = { __proto__: base, own: 1 }; // literal syntax: standardized and fine
console.log(viaLiteral.kind); // "base"
```

**Explanation:** `Object.create` is the cleanest way to set a prototype. `Object.setPrototypeOf` works but de-optimizes objects in engines. The `__proto__` **key in an object literal** is standard syntax and acceptable; using the `obj.__proto__` **accessor** is legacy.

### Example 5: Why `__proto__` as a key is dangerous with user data

```javascript
const userInput = JSON.parse('{"__proto__": {"isAdmin": true}}');
const target = {};

for (const [key, value] of Object.entries(userInput)) {
  target[key] = value; // assigning to "__proto__" invokes the accessor!
}

console.log(target.isAdmin);                  // true (inherited from the injected prototype)
console.log(Object.hasOwn(target, "isAdmin")); // false
```

**Explanation:** `JSON.parse` creates an **own** property named `"__proto__"`. Copying it with a normal assignment triggers the `__proto__` setter, which changes `target`'s prototype. If the copying merges recursively into a shared object such as `Object.prototype`, every object in the program is affected. This is **prototype pollution** (covered in detail at the advanced level). Defenses: reject `__proto__`, `constructor`, and `prototype` keys, use `Object.create(null)` or `Map`, or validate input with a schema.

## 5. Real-World Use Cases

- **Understanding classes:** `class A {}` creates a function `A` with `A.prototype` holding the methods.
- **Debugging:** DevTools shows `[[Prototype]]` for instances and `prototype` for functions.
- **Library code:** mixins add methods to `SomeClass.prototype`.
- **Security reviews:** spotting unsafe merges that can be abused through `__proto__`.

## 6. Common Interview Follow-Up Questions

**Q: Is `ada.__proto__ === User.prototype`?**
A: Yes, for `const ada = new User()`.

**Q: Is `User.__proto__ === User.prototype`?**
A: No. `User.__proto__` is `Function.prototype`.

**Q: Do arrow functions have a `prototype` property?**
A: No, which is one reason they cannot be used with `new`.

**Q: Why prefer `Object.getPrototypeOf` over `__proto__`?**
A: `__proto__` is a legacy accessor that does not exist on objects created with `Object.create(null)`, can be overridden, and is a source of security issues.

## 7. Common Mistakes and Best Practices

- **Mistake:** confusing a function's `prototype` with its own `[[Prototype]]`.
- **Mistake:** replacing `prototype` with an object literal and losing `constructor`.
- **Mistake:** using `obj.__proto__` in application code.
- **Mistake:** merging untrusted objects without filtering `__proto__`.
- **Best practice:** use `Object.create`, `Object.getPrototypeOf`, and classes.

## 8. Key Takeaways

- `prototype`: property of constructor functions/classes; the blueprint for instances.
- `__proto__`: legacy accessor for an object's actual `[[Prototype]]`.
- `new Fn()` sets the instance's `[[Prototype]]` to `Fn.prototype`.
- Functions themselves inherit from `Function.prototype`.
- Prefer `Object.getPrototypeOf`/`Object.create`; beware `__proto__` keys in untrusted data.

## References

- [MDN: Object.prototype.__proto__](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/proto)
- [MDN: Function: prototype](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/prototype)
- [JavaScript.info: F.prototype](https://javascript.info/function-prototype)
- [JavaScript.info: Prototype methods, objects without __proto__](https://javascript.info/prototype-methods)
