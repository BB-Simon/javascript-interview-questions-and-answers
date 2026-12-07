# Question 12: `call`, `apply`, and `bind`

## 1. Interview Question

What are `call`, `apply`, and `bind`? How do they differ, and when would you use each? Can you implement a simple `bind`?

## 2. Short Interview Answer

All three are methods on `Function.prototype` that let you **explicitly set `this`** for a regular function. `call(thisArg, arg1, arg2, ...)` **invokes the function immediately** with the given `this` and arguments listed individually. `apply(thisArg, [args])` also **invokes immediately**, but takes arguments as an **array** (or array-like). `bind(thisArg, ...args)` does **not** invoke; it **returns a new function** with `this` permanently set and optional leading arguments pre-filled (partial application). Use `call`/`apply` for one-time invocation with a specific `this` (for example, borrowing methods), and `bind` when you need to pass a function somewhere else, such as an event listener or timer, while keeping its `this`. They have no effect on the `this` of arrow functions.

## 3. Detailed Explanation

### Comparison

| | `call` | `apply` | `bind` |
|---|---|---|---|
| Invokes immediately | ✅ | ✅ | ❌ (returns a new function) |
| Argument format | Individual: `fn.call(obj, a, b)` | Array: `fn.apply(obj, [a, b])` | Individual, pre-filled: `fn.bind(obj, a)` |
| Returns | Function's result | Function's result | Bound function |
| `this` can be changed later | — | — | No (except with `new`) |

**Memory trick:** **A**pply takes an **A**rray; **C**all takes **C**ommas; **B**ind is for **B**ack-later.

### `apply` vs spread

Before ES2015, `apply` was the only way to pass an array as separate arguments: `Math.max.apply(null, numbers)`. Today, spread syntax does the same thing: `Math.max(...numbers)`. `apply` is still useful when you also need to set `this`.

### What `bind` returns

A **bound function** is an exotic function object that:

- Calls the original with the fixed `this` and prefilled arguments, followed by any new arguments.
- Ignores later attempts to change `this` with `call`/`apply`/`bind`.
- When called with `new`, ignores the bound `this` and constructs normally.
- Has a `name` like `"bound originalName"`.

## 4. Code Examples

### Example 1: All three side by side

```javascript
function formatPrice(currency, decimals) {
  return `${this.label}: ${currency}${this.amount.toFixed(decimals)}`;
}

const item = { label: "Book", amount: 12.5 };

console.log(formatPrice.call(item, "$", 2));     // "Book: $12.50"
console.log(formatPrice.apply(item, ["€", 1]));  // "Book: €12.5"

const formatInDollars = formatPrice.bind(item, "$");
console.log(formatInDollars(0));                 // "Book: $13"
console.log(formatInDollars.name);               // "bound formatPrice"
```

**Explanation:** `call` and `apply` run immediately. `bind` creates `formatInDollars` with `this = item` and the first argument (`"$"`) fixed; calling it supplies the remaining argument. `toFixed(0)` rounds 12.5 to `"13"`.

### Example 2: Borrowing methods

```javascript
function logArgs() {
  // arguments is array-like: it has no array methods
  const args = Array.prototype.slice.call(arguments, 1);
  return args;
}

console.log(logArgs("skip", "a", "b")); // ['a', 'b']

const hasOwn = Object.prototype.hasOwnProperty;
const dict = Object.create(null); // no prototype, so no hasOwnProperty method
dict.key = 1;
console.log(hasOwn.call(dict, "key")); // true

// Modern equivalents
const modernArgs = (...args) => args.slice(1);
console.log(modernArgs("skip", "a", "b")); // ['a', 'b']
console.log(Object.hasOwn(dict, "key"));    // true
```

**Explanation:** `call` lets you run a method from one type on an object of another type ("method borrowing"). Modern features (rest parameters, `Array.from`, `Object.hasOwn`) have replaced most of these uses, but you will see them in older code and libraries.

### Example 3: Keeping `this` for callbacks with `bind`

```javascript
class Notifier {
  constructor(prefix) {
    this.prefix = prefix;
    this.notify = this.notify.bind(this); // bind once in the constructor
  }

  notify(message) {
    return `${this.prefix} ${message}`;
  }
}

const notifier = new Notifier("[alert]");
const callback = notifier.notify; // detached

console.log(callback("Disk almost full")); // "[alert] Disk almost full"
```

**Explanation:** binding in the constructor creates an instance property that shadows the prototype method with a bound version, so passing `notifier.notify` anywhere keeps `this`. This was the standard pattern in React class components.

### Example 4: Bound functions cannot be rebound

```javascript
function whoAmI() {
  return this.name;
}

const asAda = whoAmI.bind({ name: "Ada" });
const tryRebind = asAda.bind({ name: "Bob" });

console.log(asAda());                       // "Ada"
console.log(tryRebind());                   // "Ada"
console.log(asAda.call({ name: "Cy" }));    // "Ada"
```

**Explanation:** the first `bind` wins permanently. This is a frequent interview question.

### Example 5: `apply` with a dynamic `this` and argument list

```javascript
const logger = {
  prefix: "[app]",
  log(...parts) {
    console.log(this.prefix, ...parts);
  },
};

function withTiming(fn) {
  return function (...args) {
    const start = performance.now();
    const result = fn.apply(this, args); // forward both this and arguments
    console.log(`took ${(performance.now() - start).toFixed(2)} ms`);
    return result;
  };
}

logger.log = withTiming(logger.log);
logger.log("Server started"); // "[app] Server started", then "took X ms"
```

**Explanation:** a wrapper (decorator) must forward **both** `this` and the arguments to the original function. `fn.apply(this, args)` (or `fn.call(this, ...args)`) does exactly that. Because the returned wrapper is a regular function, its `this` is `logger` when called as `logger.log(...)`.

### Example 6: Implementing a simplified `bind`

```javascript
function myBind(fn, boundThis, ...boundArgs) {
  return function bound(...callArgs) {
    return fn.apply(boundThis, [...boundArgs, ...callArgs]);
  };
}

function greet(greeting, punctuation) {
  return `${greeting}, ${this.name}${punctuation}`;
}

const greetAda = myBind(greet, { name: "Ada" }, "Hello");
console.log(greetAda("!")); // "Hello, Ada!"
```

**Explanation:** the returned closure remembers `fn`, `boundThis`, and `boundArgs`, and combines prefilled and new arguments with `apply`. The real `bind` additionally handles `new` (ignoring `boundThis`), sets the `name` and `length` properties, and works as a method on `Function.prototype`.

## 5. Real-World Use Cases

- **Event listeners and timers:** `setTimeout(this.save.bind(this), 1000)`.
- **Decorators/wrappers:** logging, timing, retry, and memoization wrappers that forward `this` and arguments with `apply`.
- **Partial application:** `const logError = log.bind(null, "ERROR");`.
- **Legacy code:** `Array.prototype.slice.call(arguments)` and `Math.max.apply(null, arr)`.
- **Libraries:** frameworks invoking user callbacks with a specific context.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between `call` and `apply`?**
A: Only the argument format: individual arguments for `call`, an array for `apply`.

**Q: What happens if you `bind` an arrow function?**
A: You get a new function, but `this` stays lexical; only prefilled arguments take effect.

**Q: What happens when you call a bound function with `new`?**
A: The bound `this` is ignored and a new object is created; prefilled arguments are still used.

**Q: What does `fn.call(null)` set `this` to?**
A: `null` in strict mode; the global object in sloppy mode.

## 7. Common Mistakes and Best Practices

- **Mistake:** calling `bind` inside a render function or loop on every call, creating new functions each time (can break memoization).
- **Mistake:** expecting `bind`/`call` to affect arrow functions.
- **Mistake:** forgetting to forward `this` in wrapper functions.
- **Best practice:** use spread instead of `apply` when `this` does not matter.
- **Best practice:** bind once (constructor or arrow class field) for handlers used repeatedly.

## 8. Key Takeaways

- `call` and `apply` invoke immediately with an explicit `this`; `bind` returns a new bound function.
- `call` takes listed arguments; `apply` takes an array.
- Bound functions cannot be rebound, but `new` overrides the bound `this`.
- `bind` also supports partial application.
- Wrappers should forward `this` and arguments with `apply` or `call`.

## References

- [MDN: Function.prototype.call()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/call)
- [MDN: Function.prototype.apply()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/apply)
- [MDN: Function.prototype.bind()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind)
- [JavaScript.info: Decorators and forwarding, call/apply](https://javascript.info/call-apply-decorators)
