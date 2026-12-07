# Question 43: `Object.assign`

## 1. Interview Question

What does `Object.assign` do? How is it different from object spread syntax, and what are its pitfalls?

## 2. Short Interview Answer

`Object.assign(target, ...sources)` copies all **own enumerable** properties (string and symbol keys) from one or more source objects into the **target** object, then **returns the target**. Later sources overwrite earlier ones for the same key. It **mutates** the target, so to create a new object you pass an empty object first: `Object.assign({}, defaults, options)`. Like spread, it makes only a **shallow** copy. The main differences from spread (`{ ...a, ...b }`) are that `Object.assign` can modify an existing object and it **invokes setters** on the target, while spread always creates a new object and defines properties directly. In modern code, spread is usually preferred for creating new objects.

## 3. Detailed Explanation

### How it works

1. Takes a `target` and any number of `sources`.
2. For each source, from left to right, copies each own enumerable property into the target using normal assignment (`target[key] = source[key]`).
3. Returns the target (the same object, not a copy).
4. `null` and `undefined` sources are skipped without error.

### `Object.assign` vs spread

| | `Object.assign(target, src)` | `{ ...src }` |
|---|---|---|
| Creates a new object | Only if target is `{}` | Always |
| Can mutate an existing object | Yes | No |
| Invokes setters on target | Yes (uses assignment) | No (defines properties) |
| Copies symbols | Yes | Yes |
| Depth | Shallow | Shallow |
| Copies getters | Calls the getter and copies its **value** | Same |

### What is not copied

- Inherited properties (from the prototype).
- Non-enumerable properties.
- Getters are executed, and only the resulting value is copied (the getter itself is not copied).

## 4. Code Examples

### Example 1: Merging with defaults

```javascript
const defaults = { theme: "light", pageSize: 20, showTips: true };
const userOptions = { pageSize: 50 };

const settings = Object.assign({}, defaults, userOptions);

console.log(settings); // { theme: 'light', pageSize: 50, showTips: true }
console.log(defaults); // { theme: 'light', pageSize: 20, showTips: true } (unchanged)
```

**Explanation:** passing `{}` as the target ensures a new object is created. `userOptions` comes last, so its `pageSize` overrides the default. The equivalent spread version is `{ ...defaults, ...userOptions }`.

### Example 2: Accidental mutation

```javascript
const defaults = { retries: 3, timeout: 1000 };

const configA = Object.assign(defaults, { timeout: 5000 }); // ❌ target is defaults!

console.log(configA === defaults); // true (same object)
console.log(defaults.timeout);     // 5000: defaults were changed for everyone
```

**Explanation:** the first argument is the **target** and gets modified. Every other part of the program that uses `defaults` now sees `timeout: 5000`. This bug is common when developers forget the empty object.

### Example 3: Shallow copy only

```javascript
const original = { name: "Ada", prefs: { theme: "dark" } };
const copy = Object.assign({}, original);

copy.prefs.theme = "light";
console.log(original.prefs.theme); // "light": nested object is shared
```

**Explanation:** `prefs` is copied as a reference. Use `structuredClone` for a deep copy, or copy nested objects explicitly.

### Example 4: Intentionally mutating an existing object

```javascript
class Point {
  constructor(options) {
    Object.assign(this, { x: 0, y: 0 }, options);
  }
}

const p = new Point({ y: 5 });
console.log(p);                  // Point { x: 0, y: 5 }
console.log(p instanceof Point); // true
```

**Explanation:** here mutation is intended: `Object.assign(this, ...)` copies default and provided values onto the new instance. Spread cannot do this because it always creates a new plain object. (Be careful: this copies **any** property passed in, so validate options if they come from untrusted input.)

### Example 5: Setters are triggered

```javascript
const target = {
  set email(value) {
    this._email = value.toLowerCase();
  },
};

Object.assign(target, { email: "ADA@EXAMPLE.COM" });
console.log(target._email); // "ada@example.com"

const spreadCopy = { ...target, email: "BOB@EXAMPLE.COM" };
console.log(Object.getOwnPropertyDescriptor(spreadCopy, "email").value); // "BOB@EXAMPLE.COM"
```

**Explanation:** `Object.assign` uses normal assignment, so the target's setter runs and normalizes the email. Spread creates a new object and **defines** a plain `email` data property, so no setter runs. Note that spreading `target` itself does not copy the setter (spread only copies own enumerable values; accessor-only properties without getters produce `undefined`).

## 5. Real-World Use Cases

- **Legacy code and libraries:** many pre-ES2018 codebases use `Object.assign` for merging options.
- **Class constructors:** `Object.assign(this, defaults, options)` to initialize many fields.
- **Mixins:** copying methods into a class prototype: `Object.assign(MyClass.prototype, eventEmitterMethods)`.
- **Configuration merging:** combining environment-specific settings with defaults.

## 6. Common Interview Follow-Up Questions

**Q: Does `Object.assign` deep copy?**
A: No, it is shallow.

**Q: What does `Object.assign` return?**
A: The target object itself.

**Q: What happens with `Object.assign({}, null, { a: 1 })`?**
A: `null` and `undefined` sources are ignored; the result is `{ a: 1 }`.

**Q: Should I use spread or `Object.assign`?**
A: Use spread for creating new objects (clearer, never mutates). Use `Object.assign` when you intentionally want to mutate an existing object, such as `this` in a constructor.

## 7. Common Mistakes and Best Practices

- **Mistake:** forgetting the empty `{}` target and mutating shared objects.
- **Mistake:** assuming nested objects are copied.
- **Mistake:** merging untrusted objects directly into important objects (can overwrite important properties).
- **Best practice:** prefer `{ ...a, ...b }` for new objects.
- **Best practice:** use `structuredClone` or explicit nested copies for deep data.

## 8. Key Takeaways

- `Object.assign(target, ...sources)` copies own enumerable properties into `target` and returns it.
- It mutates the target; use `{}` as the first argument to create a new object.
- It is shallow, and later sources win.
- It triggers setters; spread does not.
- Spread is usually preferred in modern code for creating new objects.

## References

- [MDN: Object.assign()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/assign)
- [MDN: Spread syntax: Spread in object literals](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax#spread_in_object_literals)
- [JavaScript.info: Object references and copying](https://javascript.info/object-copy)
