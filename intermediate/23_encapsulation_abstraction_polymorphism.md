# Question 23: Encapsulation, Abstraction, and Polymorphism in JavaScript

## 1. Interview Question

Explain encapsulation, abstraction, and polymorphism (three pillars of OOP, along with inheritance). How do you implement each in JavaScript, which is a prototype-based and dynamically typed language?

## 2. Short Interview Answer

**Encapsulation** means bundling data with the methods that operate on it and **hiding internal state**, so it can only change through a controlled interface. In JavaScript, use `#private` class fields/methods or closures (`_underscore` names are only a convention). **Abstraction** means exposing **what** an object does while hiding **how** it does it: a simple public API (`cart.checkout()`) over complex internals. JavaScript has no `abstract` or `interface` keywords, so abstraction is achieved through well-designed public methods, base classes that throw "not implemented" errors, or TypeScript interfaces. **Polymorphism** means **different objects can be used through the same interface**, each responding in its own way. In JavaScript this happens through method overriding in subclasses and, very commonly, through **duck typing**: any object with the expected methods works, regardless of its class.

## 3. Detailed Explanation

### The four OOP pillars in JavaScript

| Pillar | Meaning | JavaScript tools |
|---|---|---|
| Encapsulation | Hide state, control access | `#private` fields, closures, getters/setters, `Object.freeze` |
| Abstraction | Simple interface over complex internals | Public methods, modules exporting only the API, base classes, TypeScript interfaces |
| Inheritance | Reuse/specialize behavior | `extends`, prototypes |
| Polymorphism | Same interface, different behavior | Method overriding, duck typing, `Symbol` protocols (`Symbol.iterator`) |

### Polymorphism through duck typing

"If it walks like a duck and quacks like a duck, it's a duck." JavaScript does not check class types when calling methods; it only checks that the method exists. So any object with a `send(message)` method can be used as a notifier, whether it is an `EmailNotifier` class instance, a plain object, or a test double.

Built-in examples:

- Anything with `[Symbol.iterator]` works with `for...of` and spread.
- Anything with a `then` method is treated as a promise-like ("thenable") by `await`.
- Anything with `toJSON` controls its own `JSON.stringify` output.

### Abstraction without an `abstract` keyword

A common pattern is a base class that defines the interface and throws if a subclass forgets to implement a method, sometimes also preventing direct instantiation with `new.target`.

## 4. Code Examples

### Example 1: Encapsulation with private fields

```javascript
class Thermostat {
  #targetCelsius = 20;
  static MIN = 5;
  static MAX = 30;

  get target() {
    return this.#targetCelsius;
  }

  set target(value) {
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new TypeError("Temperature must be a number");
    }
    this.#targetCelsius = Math.min(Thermostat.MAX, Math.max(Thermostat.MIN, value));
  }
}

const thermostat = new Thermostat();
thermostat.target = 50;           // clamped by the setter
console.log(thermostat.target);   // 30
console.log(Object.keys(thermostat)); // [] (no exposed internal state)
```

**Explanation:** the internal temperature can only be changed through the setter, which validates and clamps the value. Outside code cannot put the object into an invalid state. This is the essence of encapsulation: **protecting invariants**.

### Example 2: Encapsulation with closures

```javascript
function createRateLimiter(maxRequests, windowMs) {
  const timestamps = []; // private

  return {
    tryRequest(now = Date.now()) {
      while (timestamps.length && now - timestamps[0] >= windowMs) {
        timestamps.shift();
      }
      if (timestamps.length >= maxRequests) return false;
      timestamps.push(now);
      return true;
    },
  };
}

const limiter = createRateLimiter(2, 1000);
console.log(limiter.tryRequest(0));    // true
console.log(limiter.tryRequest(100));  // true
console.log(limiter.tryRequest(200));  // false (limit reached)
console.log(limiter.tryRequest(1200)); // true (window moved)
```

**Explanation:** the timestamps array is unreachable from outside. Callers only see `tryRequest`. Passing `now` as a parameter (with a default) keeps the function testable.

### Example 3: Abstraction with a base class

```javascript
class PaymentProvider {
  constructor() {
    if (new.target === PaymentProvider) {
      throw new TypeError("PaymentProvider is abstract");
    }
  }

  async pay(amountCents) {
    this.#validate(amountCents);
    const receipt = await this.charge(amountCents); // implemented by subclasses
    return { ...receipt, provider: this.constructor.name };
  }

  charge() {
    throw new Error(`${this.constructor.name} must implement charge()`);
  }

  #validate(amountCents) {
    if (!Number.isInteger(amountCents) || amountCents <= 0) {
      throw new RangeError("Amount must be a positive integer (cents)");
    }
  }
}

class StripeProvider extends PaymentProvider {
  async charge(amountCents) {
    return { id: "ch_123", amountCents }; // would call the Stripe API here
  }
}

const provider = new StripeProvider();
provider.pay(1999).then((receipt) => console.log(receipt));
// { id: 'ch_123', amountCents: 1999, provider: 'StripeProvider' }
```

**Explanation:** callers use `pay()` and never deal with validation or provider-specific API details. The base class defines the contract (`charge`), and `new.target` prevents creating the abstract class directly. This is also the **template method** pattern: `pay` defines the algorithm and subclasses fill in a step.

### Example 4: Polymorphism through overriding

```javascript
class Shape {
  area() {
    throw new Error("Not implemented");
  }
  describe() {
    return `${this.constructor.name} with area ${this.area().toFixed(2)}`;
  }
}

class Circle extends Shape {
  constructor(radius) { super(); this.radius = radius; }
  area() { return Math.PI * this.radius ** 2; }
}

class Rectangle extends Shape {
  constructor(width, height) { super(); this.width = width; this.height = height; }
  area() { return this.width * this.height; }
}

const shapes = [new Circle(1), new Rectangle(2, 3)];
for (const shape of shapes) {
  console.log(shape.describe());
}
// "Circle with area 3.14"
// "Rectangle with area 6.00"
```

**Explanation:** `describe` calls `this.area()`, and each subclass supplies its own implementation. The loop treats all shapes the same way; adding a new shape requires no changes to the loop or to `describe`.

### Example 5: Polymorphism through duck typing

```javascript
const emailNotifier = {
  send: (user, message) => `Email to ${user.email}: ${message}`,
};

class SmsNotifier {
  send(user, message) {
    return `SMS to ${user.phone}: ${message}`;
  }
}

const slackNotifier = {
  send(user, message) {
    return `Slack DM to @${user.handle}: ${message}`;
  },
};

function notifyAll(notifiers, user, message) {
  return notifiers.map((notifier) => notifier.send(user, message));
}

const user = { email: "ada@example.com", phone: "+100", handle: "ada" };
console.log(notifyAll([emailNotifier, new SmsNotifier(), slackNotifier], user, "Deploy done"));
```

**Expected output**

```text
[
  'Email to ada@example.com: Deploy done',
  'SMS to +100: Deploy done',
  'Slack DM to @ada: Deploy done'
]
```

**Explanation:** the three notifiers share no class or prototype. `notifyAll` only requires a `send` method. This flexibility is why JavaScript code often favors small interfaces over class hierarchies. TypeScript can describe such interfaces statically (`interface Notifier { send(user: User, message: string): string }`).

## 5. Real-World Use Cases

- **Encapsulation:** SDK clients hiding tokens and retry logic; domain models enforcing business rules.
- **Abstraction:** repository layers (`userRepository.findById`) hiding SQL or ORM details; storage adapters (S3 vs local disk).
- **Polymorphism:** strategy objects (payment providers, notifiers, caching backends), plugin systems, Express middleware (all share `(req, res, next)`).
- **Testing:** duck typing lets you pass simple fake objects instead of real services.

## 6. Common Interview Follow-Up Questions

**Q: How do you make a property truly private in JavaScript?**
A: Use `#private` class fields or closures. Underscore prefixes are conventions only.

**Q: Does JavaScript have interfaces or abstract classes?**
A: Not natively. Use duck typing, base classes that throw for unimplemented methods, or TypeScript interfaces and abstract classes (compile-time only).

**Q: What is the difference between encapsulation and abstraction?**
A: Encapsulation hides and protects internal **state**; abstraction hides **complexity** behind a simpler interface. They work together.

**Q: What is method overloading, and does JavaScript support it?**
A: Defining multiple methods with the same name but different parameters. JavaScript does not support it; handle variations inside one method based on arguments.

## 7. Common Mistakes and Best Practices

- **Mistake:** exposing internal mutable objects via getters (return copies or frozen views).
- **Mistake:** relying on `_private` naming for security.
- **Mistake:** checking `instanceof` everywhere instead of relying on behavior (breaks duck typing and mocks).
- **Best practice:** design small, focused public interfaces.
- **Best practice:** validate inputs at the public boundary to protect invariants.

## 8. Key Takeaways

- Encapsulation: hide state with `#private` or closures; change it only through methods.
- Abstraction: expose simple interfaces and hide implementation details.
- Polymorphism: same interface, different behavior, via overriding or duck typing.
- JavaScript lacks `interface`/`abstract`; use conventions, base classes, or TypeScript.
- Prefer behavior-based (duck-typed) contracts for flexible, testable code.

## References

- [MDN: Object-oriented programming](https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Objects/Object-oriented_programming)
- [MDN: Private properties](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties)
- [JavaScript.info: Private and protected properties and methods](https://javascript.info/private-protected-properties-methods)
- [TypeScript Handbook: Object Types (interfaces)](https://www.typescriptlang.org/docs/handbook/2/objects.html)
