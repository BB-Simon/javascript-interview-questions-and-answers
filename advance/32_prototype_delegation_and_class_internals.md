# Question 32: Prototype Delegation and Class Internals

## 1. Interview Question

What do JavaScript classes desugar to? Explain how property lookup and assignment work through the prototype chain (including shadowing and setters), what `[[HomeObject]]` is for `super`, how class fields differ from prototype methods, and how `extends` works with built-ins and `new.target`.

## 2. Short Interview Answer

JavaScript objects **delegate** missing property lookups to their **`[[Prototype]]`**, walking the chain until the property is found or `null` is reached. A `class` is mostly syntax over this model: the class is a **constructor function**; methods are **non-enumerable** properties on `Class.prototype`; **static** members live on the constructor; and `extends` sets **two** prototype links (`Child.prototype → Parent.prototype` and `Child → Parent`). But classes also add real semantics: they **cannot be called without `new`**, their bodies are **strict mode**, they have **TDZ** behavior (not hoisted like functions), methods have a **`[[HomeObject]]`** so `super` resolves statically, and derived constructors don't create `this` until `super()` runs, which is what makes subclassing **built-ins** like `Array`, `Error`, and `Map` work. **Class fields** are created as **own properties on each instance** via `[[DefineOwnProperty]]` (not on the prototype), so arrow-function fields allocate one function per instance. **Assignment** is asymmetric with lookup: `obj.x = 1` normally creates an own property that **shadows** the prototype's, **unless** the inherited property is a **setter** (the setter is called) or **non-writable** (assignment fails, throwing in strict mode).

## 3. Detailed Explanation

### What `class` creates

```mermaid
flowchart LR
    subgraph Constructors["Constructor chain (statics)"]
        Admin["Admin (function)<br/>static create()"] -->|"[[Prototype]]"| User["User (function)<br/>static count"]
        User -->|"[[Prototype]]"| FP["Function.prototype"]
    end
    subgraph Prototypes["Instance chain (methods)"]
        inst["admin instance<br/>own: name, role, #secret,<br/>field arrow fn"] -->|"[[Prototype]]"| AP["Admin.prototype<br/>describe() [[HomeObject]] = Admin.prototype"]
        AP -->|"[[Prototype]]"| UP["User.prototype<br/>describe(), get label"]
        UP -->|"[[Prototype]]"| OP["Object.prototype"]
    end
    Admin -.->|".prototype"| AP
    User -.->|".prototype"| UP

    classDef ctor fill:#fde68a,stroke:#b45309,color:#000
    classDef proto fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef inst fill:#bbf7d0,stroke:#15803d,color:#000
    classDef base fill:#e5e7eb,stroke:#374151,color:#000
    class Admin,User ctor
    class AP,UP proto
    class inst inst
    class FP,OP base
```

**Reading the diagram:** instances hold their own data (including class fields); methods live on prototypes; statics live on constructors, which form their own chain. `super.describe()` inside `Admin.prototype.describe` looks up `[[HomeObject]].[[Prototype]]`, which is `User.prototype`.

### Lookup vs assignment

| Situation when doing `obj.x = v` | Result |
|---|---|
| `x` is an own data property | Updated |
| `x` not found anywhere | Own property created |
| Inherited **writable** data property | Own property created (shadows the inherited one) |
| Inherited **non-writable** data property | Fails (TypeError in strict mode), no shadowing |
| Inherited **setter** | Setter called with `this = obj`, no own property created |

### Class fields vs methods

| | Prototype method | Class field |
|---|---|---|
| Location | `Class.prototype` (shared) | Each instance (own property) |
| Created | Once, at class definition | On every construction, after `super()` |
| Semantics | Defined on prototype | `[[DefineOwnProperty]]` (does not trigger inherited setters) |
| Arrow function | — | Bound `this`, but one function per instance |
| Overridable via `super` | Yes | No (fields are not on prototypes) |

## 4. Code Examples

### Example 1: Desugaring a class

```javascript
class Counter {
  static instances = 0;
  count = 0;

  constructor(step = 1) {
    this.step = step;
    Counter.instances++;
  }

  increment() {
    this.count += this.step;
    return this;
  }
}

// Roughly equivalent (ignoring strictness, TDZ, call-guard, and enumerability details)
function CounterFn(step = 1) {
  if (!new.target) throw new TypeError("Class constructor cannot be invoked without 'new'");
  this.count = 0;            // field initializer
  this.step = step;
  CounterFn.instances++;
}
CounterFn.instances = 0;
Object.defineProperty(CounterFn.prototype, "increment", {
  value: function increment() {
    this.count += this.step;
    return this;
  },
  writable: true,
  enumerable: false,         // class methods are non-enumerable
  configurable: true,
});

console.log(new Counter(2).increment().count, new CounterFn(2).increment().count); // 2 2
console.log(Object.keys(Counter.prototype), Object.keys(new Counter()));           // [] ['count', 'step']

try {
  Counter();
} catch (error) {
  console.log(error.message); // "Class constructor Counter cannot be invoked without 'new'"
}
```

**Explanation:** the shape is the same as constructor functions, but classes add protections (cannot be called without `new`, non-enumerable methods, strict mode).

### Example 2: Shadowing, setters, and non-writable inherited properties

```javascript
"use strict";
const base = {
  greeting: "hello",
  set nickname(value) {
    this._nickname = value.trim();
  },
};
Object.defineProperty(base, "id", { value: 1, writable: false });

const child = Object.create(base);

child.greeting = "hi";                          // shadows
console.log(child.greeting, base.greeting);     // "hi" "hello"

child.nickname = "  ada  ";                     // calls inherited setter
console.log(Object.hasOwn(child, "nickname"), child._nickname); // false "ada"

try {
  child.id = 2;                                 // inherited non-writable → fails
} catch (error) {
  console.log(error.name);                      // "TypeError"
}

Object.defineProperty(child, "id", { value: 2 }); // defineProperty bypasses assignment rules
console.log(child.id, base.id);                 // 2 1
```

**Explanation:** assignment follows the prototype chain to check for setters and read-only properties, while `Object.defineProperty` always defines an own property. This distinction explains several class field behaviors.

### Example 3: Class fields use define semantics

```javascript
class Base {
  set value(v) {
    console.log("Base setter called with", v);
  }
}

class WithField extends Base {
  value = 42; // [[DefineOwnProperty]]: does NOT call Base's setter
}

class WithAssignment extends Base {
  constructor() {
    super();
    this.value = 42; // assignment: calls the inherited setter
  }
}

const a = new WithField();       // (no setter log)
const b = new WithAssignment();  // "Base setter called with 42"
console.log(Object.hasOwn(a, "value"), Object.hasOwn(b, "value")); // true false
```

**Explanation:** class fields define own properties directly, shadowing accessors from parent classes. This was a notable difference from TypeScript's legacy `useDefineForClassFields: false` behavior and can surprise developers migrating code.

### Example 4: `super` and `[[HomeObject]]`

```javascript
const animal = {
  speak() {
    return "generic sound";
  },
};

const dog = {
  __proto__: animal,
  speak() {
    return `${super.speak()} → woof`; // super resolved via [[HomeObject]] = dog
  },
};

const borrowed = { __proto__: { speak: () => "other parent" }, speak: dog.speak };
console.log(dog.speak());      // "generic sound → woof"
console.log(borrowed.speak()); // "generic sound → woof" (super is fixed to dog's prototype)
```

**Explanation:** `super` does not depend on `this`; it is bound to the object where the method was defined. Copying a method to another object does not change its `super`. This prevents the infinite recursion that a `this`-based `super` would cause in deep hierarchies.

### Example 5: Subclassing built-ins and `new.target`

```javascript
class Stack extends Array {
  peek() {
    return this.at(-1);
  }
  static get [Symbol.species]() {
    return Array; // map/filter return plain Arrays, not Stacks
  }
}

const stack = Stack.from([1, 2, 3]);
console.log(stack.peek(), stack.length, Array.isArray(stack)); // 3 3 true
console.log(stack.map((x) => x * 2) instanceof Stack);        // false (species = Array)

class AbstractRepository {
  constructor() {
    if (new.target === AbstractRepository) {
      throw new TypeError("AbstractRepository cannot be instantiated directly");
    }
  }
}
class UserRepository extends AbstractRepository {}
console.log(new UserRepository() instanceof AbstractRepository); // true
```

**Explanation:** because `Array`'s constructor creates the exotic array object (with magic `length`) during `super()`, subclasses get real arrays. `Symbol.species` controls what derived methods return. `new.target` refers to the constructor `new` was called on, useful for abstract classes.

## 5. Real-World Use Cases

- **Debugging framework behavior:** understanding why class field arrow functions differ from prototype methods (memory, `super`).
- **Custom errors and collections:** subclassing `Error`, `Map`, `EventTarget`, `HTMLElement`.
- **Library design:** using accessors on prototypes for validation and lazy computation.
- **Migrations:** TypeScript `useDefineForClassFields` and decorator interactions.

## 6. Common Interview Follow-Up Questions

**Q: Are JavaScript classes "just syntax sugar"?**
A: Mostly over prototypes, but with distinct semantics: `new`-only calls, strict mode, TDZ, `[[HomeObject]]`, private fields, and derived constructor behavior.

**Q: Why might arrow function class fields be a performance concern?**
A: Each instance gets its own function object instead of sharing one on the prototype.

**Q: What happens when you assign to a property that exists only as a getter on the prototype?**
A: Without a setter, assignment fails (TypeError in strict mode).

**Q: What is `Symbol.species` used for?**
A: It lets subclasses control the constructor used by methods that create derived objects (`map`, `filter`, `then`).

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting class fields to trigger parent setters.
- **Mistake:** using arrow fields for every method in classes with many instances.
- **Mistake:** modifying built-in prototypes.
- **Best practice:** use prototype methods by default; arrow fields only when binding is needed.
- **Best practice:** use `Object.hasOwn` and understand shadowing when debugging.

## 8. Key Takeaways

- Lookups delegate along `[[Prototype]]`; assignments usually create own properties.
- Inherited setters and non-writable properties change assignment behavior.
- Classes desugar to constructors and prototypes plus extra semantics.
- Class fields are own properties defined after `super()` returns.
- `super` uses `[[HomeObject]]`; derived classes enable built-in subclassing.

## References

- [MDN: Inheritance and the prototype chain](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain)
- [MDN: Public class fields](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields)
- [MDN: Symbol.species](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/species)
- [JavaScript.info: Class inheritance ([[HomeObject]])](https://javascript.info/class-inheritance#super-internals-homeobject)
- [ECMAScript spec: OrdinarySet](https://tc39.es/ecma262/#sec-ordinaryset)
