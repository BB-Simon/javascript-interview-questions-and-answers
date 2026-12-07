# Question 38: Creating Objects and Accessing Properties

## 1. Interview Question

What are the different ways to create objects in JavaScript? What is the difference between dot notation and bracket notation, and how do you check whether a property exists?

## 2. Short Interview Answer

The most common way to create an object is an **object literal**: `const user = { name: "Ada", age: 36 };`. Other ways include `new Object()`, `Object.create(proto)`, constructor functions with `new`, and `class` instances. Properties are accessed with **dot notation** (`user.name`) when the key is a valid identifier known in advance, or **bracket notation** (`user["first-name"]`, `user[key]`) when the key has special characters or is stored in a variable. Property keys are strings or symbols; other values used as keys are converted to strings. To check existence, use `Object.hasOwn(obj, key)` for own properties or the `in` operator, which also checks inherited properties. Comparing to `undefined` is unreliable because a property can exist with the value `undefined`.

## 3. Detailed Explanation

### Ways to create objects

| Method | Example | Use case |
|---|---|---|
| Object literal | `{ name: "Ada" }` | Most common, everyday objects |
| `Object.create(proto)` | `Object.create(null)` | Specific prototype, or a "pure" dictionary with no prototype |
| Constructor function | `new User("Ada")` | Pre-ES2015 pattern for creating many similar objects |
| `class` | `new User("Ada")` | Modern syntax for many similar objects with methods |
| Factory function | `createUser("Ada")` | Function that returns a new object literal |
| `new Object()` | `new Object()` | Rarely used; literals are preferred |

### Property keys

- Keys are **strings** or **symbols**.
- Numbers used as keys are converted to strings: `obj[1]` and `obj["1"]` are the same property.
- Keys that are not valid identifiers (contain spaces, dashes, or start with a digit) must be quoted in literals and accessed with brackets.

### Dot vs bracket notation

| | Dot `obj.key` | Bracket `obj[expression]` |
|---|---|---|
| Key must be a valid identifier | Yes | No |
| Key can come from a variable | No | Yes |
| Key can be computed | No | Yes (`obj["item" + id]`) |
| Readability | Better | Use when needed |

### Checking whether a property exists

| Check | Own properties | Inherited properties | Works when value is `undefined` |
|---|---|---|---|
| `obj.key !== undefined` | ✅ | ✅ | ❌ |
| `"key" in obj` | ✅ | ✅ | ✅ |
| `Object.hasOwn(obj, "key")` (ES2022) | ✅ | ❌ | ✅ |
| `obj.hasOwnProperty("key")` | ✅ | ❌ | ✅ (but fails on `Object.create(null)` objects) |

### Adding, updating, and deleting

- Add or update: `obj.key = value` or `obj[key] = value`.
- Delete: `delete obj.key` (returns `true`; mutates the object). For immutable patterns, use object rest to omit keys instead.

## 4. Code Examples

### Example 1: Object literal basics

```javascript
const product = {
  id: 101,
  name: "Keyboard",
  "list-price": 49.99,        // key with a dash must be quoted
  tags: ["electronics", "office"],
  dimensions: { width: 45, height: 3 },
};

console.log(product.name);              // "Keyboard"
console.log(product["list-price"]);     // 49.99
console.log(product.dimensions.width);  // 45
console.log(product.tags[0]);           // "electronics"
console.log(product.color);             // undefined (missing property)
```

**Explanation:** objects group related data. Values can be any type, including arrays and nested objects. Missing properties return `undefined` rather than throwing an error.

### Example 2: Dynamic keys with bracket notation

```javascript
const scores = { math: 90, history: 75 };

function getScore(subject) {
  return scores[subject];  // the key comes from a variable
}

console.log(getScore("math"));    // 90
console.log(scores.subject);      // undefined: looks for a key literally named "subject"

const field = "email";
const formData = { [field]: "ada@example.com" }; // computed property name
console.log(formData); // { email: 'ada@example.com' }
```

**Explanation**

- `scores[subject]` evaluates the variable `subject` and uses its value as the key.
- `scores.subject` looks for a property literally named `"subject"`. Confusing the two is a very common beginner bug.
- `{ [field]: value }` is a **computed property name** (ES2015), which uses a variable's value as the key while creating the object.

### Example 3: Checking existence correctly

```javascript
const settings = { theme: undefined, fontSize: 14 };

console.log(settings.theme !== undefined);        // false (but the key exists!)
console.log("theme" in settings);                 // true
console.log(Object.hasOwn(settings, "theme"));    // true
console.log(Object.hasOwn(settings, "toString")); // false (inherited)
console.log("toString" in settings);              // true (found on the prototype)
```

**Explanation:** a property can exist with the value `undefined`, so comparing to `undefined` cannot tell "missing" from "set to undefined". `in` finds inherited properties like `toString` (from `Object.prototype`), while `Object.hasOwn` only checks the object itself.

### Example 4: Keys are converted to strings

```javascript
const lookup = {};
lookup[1] = "number key";
lookup["1"] = "string key";

console.log(lookup); // { '1': 'string key' } (same property!)

const objKey = { id: 1 };
lookup[objKey] = "object key";
console.log(Object.keys(lookup)); // ['1', '[object Object]']
```

**Explanation:** `1` becomes `"1"`, so the second assignment overwrites the first. An object key becomes `"[object Object]"`, so **all** objects used as keys would collide. Use a `Map` when you need non-string keys (covered at the intermediate level).

### Example 5: Factory function vs class

```javascript
function createUser(name, role = "viewer") {
  return { name, role, createdAt: new Date() };
}

class User {
  constructor(name, role = "viewer") {
    this.name = name;
    this.role = role;
  }
}

const a = createUser("Ada", "admin");
const b = new User("Bob");

console.log(a.role);            // "admin"
console.log(b.role);            // "viewer"
console.log(b instanceof User); // true
```

**Explanation:** both create objects with the same shape. Factory functions return plain object literals (`{ name, role }` uses **shorthand property** syntax: `name` means `name: name`). Classes add a shared prototype and `instanceof` checks. Classes and prototypes are covered at the intermediate level.

## 5. Real-World Use Cases

- **API payloads:** JSON request and response bodies are objects.
- **Configuration:** `const config = { port: 3000, db: { host: "localhost" } };`
- **Lookup tables:** `{ [user.id]: user }` for fast access by ID.
- **Form handling:** `setForm({ ...form, [event.target.name]: event.target.value })` with computed keys.
- **Feature flags:** `if (Object.hasOwn(flags, "newCheckout")) { ... }`.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between `in` and `Object.hasOwn`?**
A: `in` checks own and inherited properties; `Object.hasOwn` checks only own properties.

**Q: Why is `Object.hasOwn` preferred over `obj.hasOwnProperty`?**
A: It works for objects without a prototype (`Object.create(null)`) and cannot be broken by an object that overrides `hasOwnProperty`.

**Q: Can object keys be numbers?**
A: They are converted to strings. Only strings and symbols are real property keys.

**Q: When should you use a `Map` instead of an object?**
A: When keys are not strings, when you add and remove keys frequently, or when you need insertion-ordered iteration and an easy `size`.

## 7. Common Mistakes and Best Practices

- **Mistake:** `obj.key` when `key` is a variable (use `obj[key]`).
- **Mistake:** checking existence with `!== undefined`.
- **Mistake:** using objects as keys in other objects.
- **Best practice:** use object literals and shorthand syntax.
- **Best practice:** use `Object.hasOwn` for own-property checks.

## 8. Key Takeaways

- Object literals are the standard way to create objects.
- Use dot notation for fixed keys and bracket notation for dynamic or special keys.
- Keys are strings or symbols; other key types are converted to strings.
- Use `in` or `Object.hasOwn` to check existence, not comparisons with `undefined`.
- Use `Map` for non-string keys.

## References

- [MDN: Working with objects](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Working_with_objects)
- [MDN: Object.hasOwn()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/hasOwn)
- [MDN: Property accessors](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Property_accessors)
- [JavaScript.info: Objects](https://javascript.info/object)
