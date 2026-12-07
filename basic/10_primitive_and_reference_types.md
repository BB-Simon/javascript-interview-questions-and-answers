# Question 10: Primitive and Reference Types

## 1. Interview Question

What are primitive types and reference types in JavaScript? How do they behave differently when you copy or compare them?

## 2. Short Interview Answer

JavaScript has seven **primitive** types: `string`, `number`, `bigint`, `boolean`, `undefined`, `symbol`, and `null`. Primitives are **immutable** and are compared **by value**: two equal strings are `===` equal. Everything else is an **object** (a reference type): plain objects, arrays, functions, dates, maps, and so on. A variable holding an object holds a **reference** (like an address) to that object. Copying the variable copies the reference, so both variables point to the same object, and changing it through one variable is visible through the other. Objects are compared **by reference**: two different objects with identical contents are not `===` equal.

## 3. Detailed Explanation

### The eight data types

| Type | Example | Category |
|---|---|---|
| `string` | `"hello"` | Primitive |
| `number` | `42`, `3.14`, `NaN`, `Infinity` | Primitive |
| `bigint` | `9007199254740993n` | Primitive |
| `boolean` | `true`, `false` | Primitive |
| `undefined` | `undefined` | Primitive |
| `symbol` | `Symbol("id")` | Primitive |
| `null` | `null` | Primitive |
| `object` | `{}`, `[]`, `function () {}`, `new Date()` | Reference |

Arrays and functions are special kinds of objects.

### Mental model: values vs references

Think of variables as **labels**:

- A primitive variable is a label attached directly to a value. Copying it gives you an independent copy of the value.
- An object variable is a label holding the **address** of an object stored elsewhere (in the heap). Copying the variable copies the address, not the object.

```mermaid
flowchart LR
    subgraph Primitives["Primitives: copied by value"]
        a["let a = 10"] --> va(["10"])
        b["let b = a"] --> vb(["10 (independent copy)"])
    end

    subgraph References["Objects: variables hold references"]
        u1["const user1"] --> obj[("{ name: 'Ada' }<br/>object in the heap")]
        u2["const user2 = user1"] --> obj
    end

    classDef prim fill:#bbf7d0,stroke:#15803d,color:#000
    classDef ref fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef heap fill:#fde68a,stroke:#b45309,color:#000
    class va,vb prim
    class u1,u2 ref
    class obj heap
```

**Reading the diagram:** `a` and `b` each have their own `10` (green). `user1` and `user2` (blue) both point to the **same** object (yellow). Changing `user2.name` changes what `user1` sees.

### Immutability of primitives

Primitives cannot be changed. String methods like `toUpperCase()` **return a new string**; they never modify the original.

```javascript
const word = "hello";
const upper = word.toUpperCase();
console.log(word);  // "hello" (unchanged)
console.log(upper); // "HELLO"
```

### Passing to functions

JavaScript always passes arguments **by value**. For objects, the value being passed is the **reference**. So:

- A function can **mutate** an object passed to it (both refer to the same object).
- A function **cannot replace** the caller's object by reassigning its parameter.

This is sometimes called "pass by sharing".

## 4. Code Examples

### Example 1: Copying primitives vs objects

```javascript
let a = 10;
let b = a;   // copy the value 10
b = 20;
console.log(a); // 10
console.log(b); // 20

const user1 = { name: "Ada" };
const user2 = user1;   // copy the reference
user2.name = "Grace";
console.log(user1.name); // "Grace"
console.log(user1 === user2); // true
```

**Explanation**

- `b = a` copies the number. Changing `b` does not affect `a`.
- `user2 = user1` copies the reference. There is still only **one** object, so changing it through `user2` is visible through `user1`.

**Common mistake:** expecting `user2 = user1` to create a copy. To copy an object, use spread (`{ ...user1 }`) or `structuredClone(user1)` (covered in the copying question).

### Example 2: Comparing values

```javascript
console.log("abc" === "abc");         // true  (primitives compare by value)
console.log({ id: 1 } === { id: 1 }); // false (two different objects)
console.log([1, 2] === [1, 2]);       // false (two different arrays)

const listA = [1, 2];
const listB = listA;
console.log(listA === listB);         // true  (same reference)
```

**Explanation:** `===` on objects checks whether both sides refer to **the same object in memory**, not whether their contents match. To compare contents, compare fields explicitly or use a deep-equality helper (for example, `util.isDeepStrictEqual` in Node.js).

### Example 3: Functions and object arguments

```javascript
function renameUser(user) {
  user.name = "Renamed";        // mutates the shared object
}

function replaceUser(user) {
  user = { name: "Replaced" };  // only changes the local parameter
}

const person = { name: "Ada" };

renameUser(person);
console.log(person.name); // "Renamed"

replaceUser(person);
console.log(person.name); // "Renamed" (unchanged by replaceUser)
```

**Explanation**

- `renameUser` receives a copy of the reference and uses it to modify the shared object.
- `replaceUser` reassigns its local `user` parameter to a new object. The caller's `person` variable still points to the original object.

**Best practice:** avoid mutating arguments. Return a new object instead:

```javascript
const renamed = (user, name) => ({ ...user, name });

const original = { name: "Ada", role: "admin" };
const updated = renamed(original, "Grace");

console.log(original.name); // "Ada"
console.log(updated);       // { name: 'Grace', role: 'admin' }
```

## 5. Real-World Use Cases

- **React state:** React compares state by reference. Mutating an object in place (`state.items.push(x)`) does not create a new reference, so React may not re-render. You must create a new object or array.
- **Redux and other state managers:** rely on immutable updates and reference equality for fast change detection.
- **API handlers in Node.js:** mutating a shared configuration object passed into a handler can leak changes between requests.
- **Caching and memoization:** caches keyed by object reference only hit when the exact same object is passed.

## 6. Common Interview Follow-Up Questions

**Q: Is JavaScript pass-by-value or pass-by-reference?**
A: Always pass-by-value. For objects, the value passed is a reference, so functions can mutate the object but cannot reassign the caller's variable.

**Q: Why does `typeof null` return `"object"`?**
A: It is a historical bug from the first JavaScript implementation, kept for backward compatibility. `null` is a primitive.

**Q: How do you compare two objects by content?**
A: Compare the relevant properties, or use a deep equality function. `JSON.stringify` comparison works only in simple cases because property order and unsupported values (like `undefined` or functions) affect the result.

**Q: Are strings objects?**
A: No, strings are primitives. When you call a method like `"abc".toUpperCase()`, JavaScript temporarily wraps the primitive in a `String` object to access the method.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming assignment copies an object.
- **Mistake:** comparing arrays or objects with `===` to check contents.
- **Mistake:** mutating function arguments unexpectedly.
- **Best practice:** treat objects as immutable where practical; create updated copies with spread syntax.
- **Best practice:** use `structuredClone` when you need a deep copy.

## 8. Key Takeaways

- Seven primitives (string, number, bigint, boolean, undefined, symbol, null) plus objects.
- Primitives are immutable and compared by value.
- Objects are accessed through references and compared by reference.
- Copying an object variable copies the reference, not the object.
- Functions can mutate objects passed to them but cannot reassign the caller's variable.

## References

- [MDN: JavaScript data types and data structures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Data_structures)
- [MDN: Primitive (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Primitive)
- [JavaScript.info: Data types](https://javascript.info/types)
- [JavaScript.info: Object references and copying](https://javascript.info/object-copy)
