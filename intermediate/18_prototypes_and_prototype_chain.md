# Question 18: Prototypes and the Prototype Chain

## 1. Interview Question

What is a prototype in JavaScript? How does the prototype chain work when you access a property, and how is it used for inheritance?

## 2. Short Interview Answer

Every JavaScript object has an internal link, `[[Prototype]]`, to another object (or `null`). That linked object is its **prototype**. When you read a property, JavaScript first looks on the object itself (an **own property**); if it is not found, it follows `[[Prototype]]` to the prototype, then to the prototype's prototype, and so on until the property is found or the chain ends at `null` (returning `undefined`). This sequence of links is the **prototype chain**, and it is how JavaScript implements inheritance: objects **delegate** to their prototypes instead of copying methods. For example, `[1, 2].map` is found on `Array.prototype`, and `toString` on `Object.prototype`. Writing a property normally creates or updates an **own** property and does not change the prototype. You can inspect and set prototypes with `Object.getPrototypeOf` and `Object.create`; classes use the same mechanism under the hood.

## 3. Detailed Explanation

### Own properties vs inherited properties

- **Own property:** stored directly on the object (`Object.hasOwn(obj, "x")` is `true`).
- **Inherited property:** found somewhere up the prototype chain (`"x" in obj` is `true`, `Object.hasOwn` is `false`).

### The lookup algorithm (reading `obj.prop`)

1. Does `obj` have an own property `prop`? → return it.
2. Otherwise, let `proto = Object.getPrototypeOf(obj)`.
3. If `proto` is `null` → return `undefined`.
4. Otherwise repeat step 1 with `proto`.

### Visual: an array's prototype chain

```mermaid
flowchart BT
    arr["arr = [10, 20]<br/>own: 0, 1, length"]
    AP["Array.prototype<br/>map, filter, push, ..."]
    OP["Object.prototype<br/>toString, hasOwnProperty, ..."]
    NULL(["null"])

    arr -- "[[Prototype]]" --> AP
    AP -- "[[Prototype]]" --> OP
    OP -- "[[Prototype]]" --> NULL

    Q1["arr.length → own property ✅"] -.-> arr
    Q2["arr.map → found on Array.prototype"] -.-> AP
    Q3["arr.toString → found on Object.prototype"] -.-> OP
    Q4["arr.fly → reaches null → undefined"] -.-> NULL

    classDef own fill:#bbf7d0,stroke:#15803d,color:#000
    classDef proto fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef root fill:#fde68a,stroke:#b45309,color:#000
    classDef end1 fill:#e5e7eb,stroke:#374151,color:#000
    classDef note fill:#f3f4f6,stroke:#6b7280,color:#000
    class arr own
    class AP proto
    class OP root
    class NULL end1
    class Q1,Q2,Q3,Q4 note
```

**Reading the diagram:** the lookup starts at the object (green) and climbs through `Array.prototype` (blue) and `Object.prototype` (yellow) until the property is found or the chain ends at `null`.

### Writes do not climb the chain (usually)

Assigning `obj.prop = value` creates or updates an **own** property on `obj`, even if `prop` exists on the prototype. This is called **shadowing** the inherited property. Exceptions: if the inherited property is a **setter**, the setter is called; if it is a **read-only** data property, the assignment fails (and throws in strict mode).

### Why prototypes?

- **Memory efficiency:** thousands of objects can share one copy of each method on their prototype.
- **Dynamic delegation:** adding a method to a prototype makes it available to all objects that inherit from it, even existing ones.

### Ways to set an object's prototype

| Method | Example |
|---|---|
| Object literal | `{}` → `Object.prototype` |
| `Object.create(proto)` | Explicit prototype (or `null` for none) |
| Constructor + `new` | `new Fn()` → `Fn.prototype` |
| `class` | `new MyClass()` → `MyClass.prototype` |
| `Object.setPrototypeOf(obj, proto)` | Changes an existing object's prototype (slow; avoid in hot code) |

## 4. Code Examples

### Example 1: Delegation with `Object.create`

```javascript
const animal = {
  eats: true,
  describe() {
    return `${this.name} eats: ${this.eats}`;
  },
};

const rabbit = Object.create(animal); // rabbit's prototype is animal
rabbit.name = "Rabbit";

console.log(rabbit.describe());                 // "Rabbit eats: true"
console.log(Object.hasOwn(rabbit, "eats"));     // false (inherited)
console.log("eats" in rabbit);                  // true
console.log(Object.getPrototypeOf(rabbit) === animal); // true
```

**Explanation:** `describe` and `eats` are not on `rabbit`; they are found on `animal` through the chain. Inside `describe`, `this` is `rabbit` (the object the method was called on), so `this.name` reads the own property.

### Example 2: Shadowing on write

```javascript
const defaults = { theme: "light", fontSize: 14 };
const userSettings = Object.create(defaults);

userSettings.theme = "dark"; // creates an OWN property

console.log(userSettings.theme);    // "dark" (own)
console.log(userSettings.fontSize); // 14 (inherited)
console.log(defaults.theme);        // "light" (prototype unchanged)

delete userSettings.theme;
console.log(userSettings.theme);    // "light" (inherited value visible again)
```

**Explanation:** assignment does not modify the prototype; it shadows it with an own property. Deleting the own property reveals the inherited one again.

### Example 3: Shared methods save memory

```javascript
function createUserWithOwnMethod(name) {
  return { name, greet() { return `Hi, ${this.name}`; } };
}

const userMethods = {
  greet() { return `Hi, ${this.name}`; },
};
function createUserWithPrototype(name) {
  const user = Object.create(userMethods);
  user.name = name;
  return user;
}

const a1 = createUserWithOwnMethod("Ada");
const a2 = createUserWithOwnMethod("Bob");
const b1 = createUserWithPrototype("Ada");
const b2 = createUserWithPrototype("Bob");

console.log(a1.greet === a2.greet); // false: each object has its own function
console.log(b1.greet === b2.greet); // true: one shared function on the prototype
```

**Explanation:** the prototype approach stores one `greet` function for all users. With many objects, this saves memory. Classes do this automatically for methods.

### Example 4: Inspecting chains of built-ins

```javascript
const date = new Date();
const fn = () => {};

console.log(Object.getPrototypeOf(date) === Date.prototype);         // true
console.log(Object.getPrototypeOf(Date.prototype) === Object.prototype); // true
console.log(Object.getPrototypeOf(fn) === Function.prototype);       // true
console.log(Object.getPrototypeOf(Object.prototype));                 // null
console.log([] instanceof Object);                                    // true
```

**Explanation:** all ordinary objects eventually inherit from `Object.prototype`, whose prototype is `null`. `instanceof` works by walking the chain and comparing each prototype with the constructor's `prototype` property.

### Example 5: Objects without a prototype

```javascript
const dictionary = Object.create(null);
dictionary.toString = "just a key";
dictionary.apple = "fruit";

console.log(dictionary.toString);         // "just a key" (no inherited method to collide with)
console.log("hasOwnProperty" in dictionary); // false
console.log(Object.keys(dictionary));     // ['toString', 'apple']
```

**Explanation:** `Object.create(null)` creates an object with no prototype. It is a "pure" dictionary: keys like `toString` or `__proto__` cannot collide with inherited properties. This is a useful defense against prototype pollution (advanced topic). A `Map` is often an even better choice.

### Example 6: Modifying built-in prototypes (don't)

```javascript
// ❌ Avoid: "monkey patching" built-ins
// Array.prototype.last = function () { return this[this.length - 1]; };

// ✅ Prefer standalone helpers (or built-ins like at)
const last = (array) => array.at(-1);
console.log(last([1, 2, 3])); // 3
```

**Explanation:** adding methods to built-in prototypes affects **every** array in the program, including third-party libraries, and can conflict with future language features (this has happened in practice: proposed `Array.prototype.flatten` was renamed `flat` because a popular library had patched `flatten`).

## 5. Real-World Use Cases

- **Classes and frameworks:** all class-based code (React class components, NestJS services, Mongoose models) relies on prototype chains.
- **Polyfills:** adding missing standard methods to prototypes in old environments (the one acceptable case of patching, and only for standard methods).
- **Debugging:** DevTools shows `[[Prototype]]` when inspecting objects, helping you understand where methods come from.
- **Safe dictionaries:** `Object.create(null)` or `Map` for user-provided keys.
- **Performance:** shared prototype methods reduce memory when creating many objects.

## 6. Common Interview Follow-Up Questions

**Q: What is at the end of every prototype chain?**
A: `null`. `Object.prototype`'s prototype is `null`.

**Q: What happens when you assign to a property that exists only on the prototype?**
A: A new own property is created on the object (shadowing), unless the inherited property is a setter or read-only.

**Q: How does `instanceof` work?**
A: It checks whether `Constructor.prototype` appears anywhere in the object's prototype chain.

**Q: Why is `Object.setPrototypeOf` discouraged?**
A: Changing an object's prototype after creation invalidates engine optimizations (hidden classes and inline caches) and can slow down all code touching that object.

## 7. Common Mistakes and Best Practices

- **Mistake:** modifying built-in prototypes.
- **Mistake:** using `for...in` without realizing it iterates inherited enumerable properties.
- **Mistake:** storing mutable data (like arrays) on a shared prototype: all instances share and mutate the same array.
- **Best practice:** put methods on prototypes (or classes) and per-instance data on the instance.
- **Best practice:** use `Object.getPrototypeOf`/`Object.create` instead of `__proto__`.

## 8. Key Takeaways

- Every object has a `[[Prototype]]` link (or `null`).
- Property reads walk the prototype chain until found or `null`.
- Writes create own properties (shadowing), except for setters/read-only properties.
- Prototypes enable shared methods and inheritance by delegation.
- All ordinary objects end at `Object.prototype` → `null`.

## References

- [MDN: Inheritance and the prototype chain](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain)
- [MDN: Object.create()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/create)
- [JavaScript.info: Prototypal inheritance](https://javascript.info/prototype-inheritance)
- [JavaScript.info: Native prototypes](https://javascript.info/native-prototypes)
