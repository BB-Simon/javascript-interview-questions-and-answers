# Question 20: Constructor Functions and the `new` Keyword

## 1. Interview Question

What is a constructor function, and what exactly happens step by step when you call a function with `new`? Can you implement a simplified version of `new`?

## 2. Short Interview Answer

A constructor function is a regular function intended to be called with `new` to create objects of a certain "type". By convention its name starts with a capital letter. When you call `new Fn(args)`, JavaScript: (1) **creates a new empty object**; (2) **links** its `[[Prototype]]` to `Fn.prototype`; (3) **calls `Fn`** with `this` bound to the new object, so the function can add properties; (4) **returns the new object**, unless the constructor explicitly returns **another object** (returning a primitive is ignored). Methods are placed on `Fn.prototype` so all instances share them. Calling a constructor **without** `new` is a classic bug: `this` becomes `undefined` (strict) or the global object (sloppy). ES2015 classes are a cleaner syntax for the same mechanism and throw if called without `new`.

## 3. Detailed Explanation

### The four steps of `new`

```mermaid
flowchart TD
    Start(["new User('Ada', 'admin')"]) --> S1["Step 1: Create an empty object<br/>obj = {}"]
    S1 --> S2["Step 2: Link prototype<br/>obj.[[Prototype]] = User.prototype"]
    S2 --> S3["Step 3: Run constructor with this = obj<br/>this.name = 'Ada'; this.role = 'admin'"]
    S3 --> S4{"Step 4: Did the constructor<br/>return an object?"}
    S4 -->|"No (or returned a primitive)"| R1["Result: obj"]
    S4 -->|"Yes"| R2["Result: the returned object<br/>(obj is discarded)"]

    classDef step fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef ok fill:#bbf7d0,stroke:#15803d,color:#000
    classDef warn fill:#fde68a,stroke:#b45309,color:#000
    class S1,S2,S3 step
    class R1 ok
    class R2 warn
```

### Resulting memory layout

```mermaid
flowchart LR
    subgraph Instances["Instances (own data)"]
        a["ada<br/>name: 'Ada'<br/>role: 'admin'"]
        b["bob<br/>name: 'Bob'<br/>role: 'viewer'"]
    end
    UP["User.prototype<br/>describe() (shared)<br/>constructor: User"]
    U["User (constructor function)"]

    a -- "[[Prototype]]" --> UP
    b -- "[[Prototype]]" --> UP
    U -- ".prototype" --> UP

    classDef inst fill:#bbf7d0,stroke:#15803d,color:#000
    classDef proto fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef ctor fill:#fde68a,stroke:#b45309,color:#000
    class a,b inst
    class UP proto
    class U ctor
```

**Reading the diagrams:** the first diagram shows the algorithm; the second shows the result: each instance (green) has its own data, and both share methods through `User.prototype` (blue).

### Rules about return values

| Constructor returns | `new` produces |
|---|---|
| Nothing / `undefined` | The new object |
| A primitive (`42`, `"x"`) | The new object (primitive ignored) |
| An object (including arrays/functions) | That returned object |

### `new.target`

Inside a function, `new.target` is the constructor when called with `new`, and `undefined` otherwise. You can use it to detect missing `new`.

## 4. Code Examples

### Example 1: A constructor with shared methods

```javascript
function User(name, role = "viewer") {
  this.name = name;
  this.role = role;
}

User.prototype.describe = function () {
  return `${this.name} (${this.role})`;
};

const ada = new User("Ada", "admin");
const bob = new User("Bob");

console.log(ada.describe());               // "Ada (admin)"
console.log(bob.describe());               // "Bob (viewer)"
console.log(ada.describe === bob.describe); // true: one shared function
console.log(ada instanceof User);          // true
```

**Explanation:** data is set on `this` (each instance gets its own), while `describe` lives once on `User.prototype`. `instanceof` checks whether `User.prototype` is in `ada`'s prototype chain.

### Example 2: Forgetting `new`

```javascript
"use strict";

function Account(owner) {
  this.owner = owner;
}

try {
  const account = Account("Ada"); // missing new
} catch (error) {
  console.log(error.message); // "Cannot set properties of undefined (setting 'owner')"
}
```

**Explanation:** without `new`, `Account` is a plain function call. In strict mode `this` is `undefined`, so assigning `this.owner` throws. In sloppy mode it would silently create a **global** `owner` variable and return `undefined`, which is worse.

**Protection with `new.target`:**

```javascript
function SafeAccount(owner) {
  if (!new.target) {
    return new SafeAccount(owner); // or: throw new TypeError("Use new")
  }
  this.owner = owner;
}

console.log(SafeAccount("Ada").owner);     // "Ada"
console.log(new SafeAccount("Bob").owner); // "Bob"
```

Classes do this automatically: calling a class without `new` throws `TypeError: Class constructor X cannot be invoked without 'new'`.

### Example 3: Return value rules

```javascript
function ReturnsPrimitive() {
  this.value = 1;
  return 42; // ignored
}

function ReturnsObject() {
  this.value = 1;
  return { custom: true }; // replaces the new object
}

console.log(new ReturnsPrimitive());  // ReturnsPrimitive { value: 1 }
console.log(new ReturnsObject());     // { custom: true }
console.log(new ReturnsObject() instanceof ReturnsObject); // false
```

**Explanation:** returning an object from a constructor discards the object `new` created. This is occasionally used for caching or singletons, but it is confusing and breaks `instanceof`, so avoid it.

### Example 4: Implementing `new` yourself

```javascript
function myNew(Constructor, ...args) {
  // Step 1 + 2: create an object linked to Constructor.prototype
  const obj = Object.create(Constructor.prototype);
  // Step 3: run the constructor with this = obj
  const result = Constructor.apply(obj, args);
  // Step 4: return the result if it is an object, otherwise obj
  const isObject = result !== null && (typeof result === "object" || typeof result === "function");
  return isObject ? result : obj;
}

function Point(x, y) {
  this.x = x;
  this.y = y;
}
Point.prototype.length = function () {
  return Math.hypot(this.x, this.y);
};

const p = myNew(Point, 3, 4);
console.log(p.length());        // 5
console.log(p instanceof Point); // true
```

**Explanation:** this mirrors the four steps. It is a popular interview exercise. (The real `new` also supports `new.target`, class constructors, and derived classes, which this simplified version does not.)

### Example 5: Do not put methods inside the constructor

```javascript
function Wasteful(name) {
  this.name = name;
  this.greet = function () { // a NEW function for every instance
    return `Hi ${this.name}`;
  };
}

const w1 = new Wasteful("A");
const w2 = new Wasteful("B");
console.log(w1.greet === w2.greet); // false
```

**Explanation:** defining methods inside the constructor creates a separate function per instance, wasting memory. Put methods on the prototype (or use a class). The exception is when a method needs private variables from the constructor's closure.

### Example 6: The modern equivalent with `class`

```javascript
class Product {
  constructor(name, price) {
    this.name = name;
    this.price = price;
  }

  withTax(rate) {
    return this.price * (1 + rate);
  }
}

const book = new Product("Book", 10);
console.log(book.withTax(0.2));                                  // 12
console.log(Object.getPrototypeOf(book) === Product.prototype);  // true
console.log(typeof Product);                                     // "function"
```

**Explanation:** the class syntax produces the same structure: a constructor function and methods on `Product.prototype`. Classes add safety (must use `new`, strict mode, non-enumerable methods).

## 5. Real-World Use Cases

- **Built-ins:** `new Date()`, `new Map()`, `new Error("msg")`, `new URL(url)`, `new AbortController()`.
- **Legacy codebases and libraries:** pre-ES2015 code uses constructor functions with prototypes.
- **Understanding classes:** knowing what `new` does explains `instanceof`, method sharing, and `this` in constructors.
- **Factories vs constructors:** many APIs offer factory functions (`createStore()`) instead of `new` to avoid `this` issues.

## 6. Common Interview Follow-Up Questions

**Q: What are the steps of `new`?**
A: Create an object, link it to `Fn.prototype`, call `Fn` with `this` set to the object, and return the object unless an object was explicitly returned.

**Q: What happens if a constructor returns a primitive?**
A: It is ignored; the new object is returned.

**Q: Can arrow functions be constructors?**
A: No. They have no `prototype` and no own `this`; `new` throws a `TypeError`.

**Q: What is `new.target`?**
A: A meta-property that references the constructor invoked with `new` (or `undefined` for normal calls).

## 7. Common Mistakes and Best Practices

- **Mistake:** calling constructors without `new`.
- **Mistake:** defining methods inside the constructor.
- **Mistake:** returning objects from constructors, breaking `instanceof`.
- **Mistake:** storing shared mutable data (arrays) on the prototype.
- **Best practice:** use `class` syntax in modern code.
- **Best practice:** capitalize constructor names (a convention, not a requirement).

## 8. Key Takeaways

- `new` creates an object, links its prototype, runs the constructor with `this`, and returns it.
- Returning an object from a constructor overrides the result; primitives are ignored.
- Methods belong on `Fn.prototype` for sharing.
- Forgetting `new` is a classic bug; classes prevent it.
- Classes are syntax over the same constructor/prototype mechanism.

## References

- [MDN: new operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/new)
- [MDN: new.target](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/new.target)
- [JavaScript.info: Constructor, operator "new"](https://javascript.info/constructor-new)
- [JavaScript.info: F.prototype](https://javascript.info/function-prototype)
