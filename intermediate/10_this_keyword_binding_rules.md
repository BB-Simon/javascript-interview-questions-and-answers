# Question 10: How `this` Works — The Binding Rules

## 1. Interview Question

How is the value of `this` determined in JavaScript? Explain the binding rules and their order of precedence, with examples of each.

## 2. Short Interview Answer

For regular functions, `this` is determined **at call time by how the function is called**, not where it is defined. There are four rules, in order of precedence: (1) **`new` binding**: when called with `new`, `this` is the newly created object; (2) **explicit binding**: `call`, `apply`, or `bind` set `this` to the object you pass (a bound function's `this` cannot be changed again, except by `new`); (3) **implicit binding**: when called as a method, `obj.method()`, `this` is the object before the dot; (4) **default binding**: a plain call `fn()` gives `undefined` in strict mode (and modules/classes) or the global object in sloppy mode. **Arrow functions** ignore all four rules: they have no own `this` and use the `this` of the surrounding scope (lexical `this`). Common bugs come from "losing" implicit binding when a method is passed as a callback.

## 3. Detailed Explanation

### Decision flow

```mermaid
flowchart TD
    Start(["Function is called"]) --> Arrow{"Is it an arrow function?"}
    Arrow -->|Yes| Lex["this = this of the enclosing scope<br/>(lexical; call/apply/bind/new cannot change it)"]
    Arrow -->|No| New{"Called with new?"}
    New -->|Yes| NewB["this = the newly created object"]
    New -->|No| Explicit{"Called via call / apply,<br/>or is it a bound function?"}
    Explicit -->|Yes| ExpB["this = the provided object"]
    Explicit -->|No| Implicit{"Called as obj.method()?"}
    Implicit -->|Yes| ImpB["this = obj (the object before the dot)"]
    Implicit -->|No| Default{"Strict mode?<br/>(modules and classes are strict)"}
    Default -->|Yes| DefS["this = undefined"]
    Default -->|No| DefG["this = globalThis (window in browsers)"]

    classDef arrow fill:#ddd6fe,stroke:#6d28d9,color:#000
    classDef newc fill:#fde68a,stroke:#b45309,color:#000
    classDef exp fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef imp fill:#bbf7d0,stroke:#15803d,color:#000
    classDef def fill:#fecaca,stroke:#b91c1c,color:#000
    class Lex arrow
    class NewB newc
    class ExpB exp
    class ImpB imp
    class DefS,DefG def
```

**Reading the diagram:** check the questions from top to bottom. The first "Yes" determines `this`. Colors match the rules: purple (lexical/arrow), yellow (`new`), blue (explicit), green (implicit), red (default).

### Rule summary

| Rule | Call pattern | `this` |
|---|---|---|
| Lexical (arrow) | `() => this` | Inherited from the enclosing scope |
| `new` | `new Fn()` | New object linked to `Fn.prototype` |
| Explicit | `fn.call(obj)`, `fn.apply(obj)`, `fn.bind(obj)()` | `obj` |
| Implicit | `obj.fn()` | `obj` |
| Default | `fn()` | `undefined` (strict) / `globalThis` (sloppy) |

### Special cases worth knowing

- **DOM event listeners:** with a regular function, `this` is the element the listener is attached to (`event.currentTarget`).
- **Callbacks** passed to `setTimeout`, array methods, or promise handlers are called without a receiver: default binding applies (array methods accept an optional `thisArg`).
- **Class bodies are strict**, so a detached class method has `this === undefined`.
- **Top-level `this`:** global object in classic browser scripts; `undefined` in ES modules; `module.exports` in CommonJS modules.
- **Explicit binding with primitives:** in sloppy mode, `null`/`undefined` become the global object and primitives are boxed; in strict mode, `this` is exactly what you pass.

## 4. Code Examples

### Example 1: Implicit binding and losing it

```javascript
"use strict";

const user = {
  name: "Ada",
  greet() {
    return `Hi, I am ${this?.name}`;
  },
};

console.log(user.greet()); // "Hi, I am Ada": implicit binding

const greet = user.greet;  // the function is copied, not the object
console.log(greet());      // "Hi, I am undefined": default binding (this is undefined)

const other = { name: "Grace", greet: user.greet };
console.log(other.greet()); // "Hi, I am Grace": this depends on the call, not the definition
```

**Explanation:** the same function returns different results depending on how it is called. `this?.name` uses optional chaining so the default-binding case returns `undefined` instead of throwing.

### Example 2: Callbacks lose `this`

```javascript
class Timer {
  constructor() {
    this.seconds = 0;
  }

  tick() {
    this.seconds += 1;
    return this.seconds;
  }
}

const timer = new Timer();

try {
  [1, 2].forEach(timer.tick); // tick is called without a receiver
} catch (error) {
  console.log(error.message); // "Cannot read properties of undefined (reading 'seconds')"
}

// Fixes:
[1, 2].forEach(() => timer.tick());     // arrow wrapper keeps implicit binding
[1, 2].forEach(timer.tick.bind(timer)); // explicit binding
[1, 2].forEach(timer.tick, timer);      // forEach's thisArg parameter

console.log(timer.seconds); // 6
```

**Explanation:** passing `timer.tick` gives `forEach` only the function. Class methods run in strict mode, so `this` is `undefined`. The three fixes each add 2 seconds, for a total of 6.

### Example 3: Explicit binding

```javascript
function introduce(greeting, punctuation) {
  return `${greeting}, I am ${this.name}${punctuation}`;
}

const ada = { name: "Ada" };

console.log(introduce.call(ada, "Hello", "!"));     // "Hello, I am Ada!"
console.log(introduce.apply(ada, ["Hey", "."]));    // "Hey, I am Ada."

const boundIntroduce = introduce.bind(ada, "Hi");
console.log(boundIntroduce("?"));                   // "Hi, I am Ada?"
console.log(boundIntroduce.call({ name: "Bob" }, "!")); // "Hi, I am Ada!": bind wins over call
```

**Explanation:** `call` and `apply` invoke immediately with a given `this` (arguments listed or as an array). `bind` returns a new function with `this` (and optionally leading arguments) fixed permanently; later `call` cannot override it.

### Example 4: `new` binding beats explicit binding

```javascript
function Product(name) {
  this.name = name;
}

const BoundProduct = Product.bind({ name: "ignored" });
const item = new BoundProduct("Lamp");

console.log(item.name);               // "Lamp"
console.log(item instanceof Product); // true
```

**Explanation:** when a bound function is called with `new`, the bound `this` is ignored and `this` is the newly created object. This shows the precedence: `new` > explicit.

### Example 5: Arrow functions use lexical `this`

```javascript
const team = {
  name: "Core",
  members: ["Ada", "Bob"],
  describeRegular() {
    return this.members.map(function (member) {
      return `${member} (${this?.name})`; // regular callback: own this (undefined in strict)
    });
  },
  describeArrow() {
    return this.members.map((member) => `${member} (${this.name})`); // lexical this
  },
};

console.log(team.describeArrow());   // ['Ada (Core)', 'Bob (Core)']
console.log(team.describeRegular()); // ['Ada (undefined)', 'Bob (undefined)'] in strict mode
```

**Explanation:** the arrow function inherits `this` from `describeArrow`, which was called as `team.describeArrow()`. The regular callback gets its own `this` through default binding. (In a sloppy-mode script, `this` would be the global object, and `this?.name` would read `globalThis.name`.)

### Example 6: Event listeners

```javascript
// HTML: <button id="buy">Buy</button>
const button = document.querySelector("#buy");

button.addEventListener("click", function () {
  console.log(this === button); // true: listener's this is the element
});

button.addEventListener("click", () => {
  console.log(this === button); // false: arrow uses outer this
});
```

**Explanation:** the browser calls regular-function listeners with `this` set to the element. Using `event.currentTarget` is clearer and works the same in both styles.

## 5. Real-World Use Cases

- **React class components (legacy):** handlers had to be bound in the constructor or written as arrow class fields to keep `this`.
- **Passing methods as callbacks:** `setTimeout(service.refresh.bind(service), 1000)`.
- **Library APIs:** jQuery and many DOM APIs set `this` to the element; some libraries call hooks with a context object.
- **Borrowing methods:** `Array.prototype.slice.call(arguments)` (legacy) or `Math.max.apply(null, numbers)`.
- **Node.js EventEmitter:** regular-function listeners receive the emitter as `this`.

## 6. Common Interview Follow-Up Questions

**Q: What is `this` inside a function called with `setTimeout(obj.method, 0)`?**
A: The method is called without a receiver, so default binding applies (`undefined` in strict mode). Browsers historically pass the `window` for sloppy-mode functions.

**Q: Can you rebind a bound function?**
A: No. A second `bind`, `call`, or `apply` cannot change its `this`; only `new` overrides it.

**Q: What is `this` at the top level of an ES module?**
A: `undefined`.

**Q: Which rule has the highest precedence?**
A: For regular functions: `new`, then explicit, then implicit, then default. Arrow functions bypass all of them.

## 7. Common Mistakes and Best Practices

- **Mistake:** passing methods as callbacks without binding.
- **Mistake:** using arrow functions as object methods that need the object.
- **Mistake:** assuming `this` refers to the function itself or to the lexical scope (for regular functions).
- **Best practice:** use arrow functions for callbacks inside methods.
- **Best practice:** bind once (in a constructor or with class fields) when a method is passed around repeatedly.
- **Best practice:** use `event.currentTarget` in DOM handlers.

## 8. Key Takeaways

- For regular functions, `this` depends on how the function is called.
- Precedence: `new` > explicit (`call`/`apply`/`bind`) > implicit (`obj.fn()`) > default.
- Default binding gives `undefined` in strict mode, `globalThis` in sloppy mode.
- Arrow functions use lexical `this` and ignore the other rules.
- Passing a method as a callback loses implicit binding.

## References

- [MDN: this](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this)
- [MDN: Function.prototype.bind()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind)
- [JavaScript.info: Object methods, "this"](https://javascript.info/object-methods)
- [JavaScript.info: Function binding](https://javascript.info/bind)
