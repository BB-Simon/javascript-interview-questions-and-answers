# Question 01: Execution Context (Global and Function)

## 1. Interview Question

What is an execution context in JavaScript? Explain the global execution context, the function execution context, and the two phases (creation and execution) that each context goes through.

## 2. Short Interview Answer

An execution context is the **environment in which a piece of JavaScript code is evaluated**. It tracks which variables and functions are available, what `this` refers to, and the link to the outer scope. There are three kinds: the **global** execution context (created once when a script starts), a **function** execution context (created every time a function is **called**), and the `eval` context (rarely used). Each context goes through a **creation phase**, where the engine sets up its environments, registers declarations (hoisting: functions are fully stored, `var` becomes `undefined`, `let`/`const`/`class` stay uninitialized), and determines `this`; and then an **execution phase**, where code runs line by line and values are assigned. Contexts are managed with the **call stack**: calling a function pushes a new context, and returning pops it.

## 3. Detailed Explanation

### What an execution context contains

In the ECMAScript specification, an execution context holds several components. The most important for interviews are:

| Component | What it stores |
|---|---|
| **LexicalEnvironment** | Bindings created by `let`, `const`, `class`, and function declarations in blocks, plus a reference to the **outer environment** |
| **VariableEnvironment** | Bindings created by `var` (and function declarations at function/global level) |
| **`this` binding** | The value of `this` for this context (stored in the function or global environment record) |
| **Outer reference** | A link to the environment where the code was **written** (forms the scope chain) |

You can think of an **environment record** as a table mapping names to values, and the **outer reference** as a pointer to the parent table.

### Global execution context

Created once, before any of your script runs:

- Creates the **global object** (`window` in browsers, `globalThis` everywhere).
- Sets `this` at the top level of a classic script to the global object (in ES modules, top-level `this` is `undefined`).
- Registers top-level declarations:
  - `var` declarations and function declarations become **properties of the global object** (in classic scripts).
  - `let`, `const`, and `class` are stored in a separate **declarative record**, so they are global but **not** properties of `window`.

### Function execution context

Created **every time a function is called** (not when it is defined):

- Creates a new environment for parameters and local variables.
- Binds `arguments` (for non-arrow functions).
- Determines `this` based on how the function was called (arrow functions skip this and use the outer `this`).
- Sets the outer reference to the environment where the function was **defined** (lexical scoping), not where it was called.

### The two phases

```mermaid
flowchart TB
    subgraph Creation["1. Creation phase (before any line runs)"]
        direction TB
        C1["Create environment record(s)"]
        C2["Set outer reference<br/>(where the code was written)"]
        C3["Determine this binding"]
        C4["Hoist declarations:<br/>function decl → full function<br/>var → undefined<br/>let / const / class → uninitialized (TDZ)"]
        C1 --> C2 --> C3 --> C4
    end

    subgraph Execution["2. Execution phase"]
        direction TB
        E1["Run code line by line"]
        E2["Assign values to variables<br/>(let/const leave the TDZ here)"]
        E3["Function call? → create a NEW<br/>function execution context and push it"]
        E1 --> E2 --> E3
    end

    Creation --> Execution
    E3 -.->|"function returns: context popped"| E1

    classDef create fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef exec fill:#bbf7d0,stroke:#15803d,color:#000
    class C1,C2,C3,C4 create
    class E1,E2,E3 exec
```

### Contexts and the call stack

```mermaid
sequenceDiagram
    autonumber
    participant Stack as Call Stack
    Note over Stack: [Global EC] created, creation phase then execution
    Stack->>Stack: call outer() → push [outer EC]
    Note over Stack: [Global EC, outer EC]
    Stack->>Stack: outer calls inner() → push [inner EC]
    Note over Stack: [Global EC, outer EC, inner EC]
    Stack->>Stack: inner returns → pop [inner EC]
    Stack->>Stack: outer returns → pop [outer EC]
    Note over Stack: [Global EC] remains until the program ends
```

Only the context on **top** of the stack is running. When a function returns, its context is popped. Its variables can be garbage collected, **unless a closure still references them** (see the closures question).

## 4. Code Examples

### Example 1: Tracing both phases

```javascript
console.log(greeting);   // undefined
console.log(typeof sayHi); // "function"

var greeting = "Hello";
const name = "Ada";

function sayHi(person) {
  const message = `${greeting}, ${person}!`;
  return message;
}

console.log(sayHi(name)); // "Hello, Ada!"
```

**Global creation phase**

| Name | Stored value after creation |
|---|---|
| `greeting` (`var`) | `undefined` |
| `name` (`const`) | uninitialized (TDZ) |
| `sayHi` (function declaration) | the complete function |

**Global execution phase**

1. `console.log(greeting)` → `undefined`, because the assignment has not run yet.
2. `typeof sayHi` → `"function"`, because the function was stored during creation.
3. `greeting = "Hello"`, then `name = "Ada"`.
4. `sayHi(name)` → a **new function execution context** is created:
   - Creation: `person` = `"Ada"`, `message` uninitialized, `this` = `undefined` (strict) or global object (sloppy), outer reference = global environment.
   - Execution: `message` is computed using `greeting` (found by following the outer reference to the global environment) and returned.
5. The function context is popped; `"Hello, Ada!"` is logged.

### Example 2: Each call creates a new context

```javascript
function counter() {
  let count = 0;
  count += 1;
  return count;
}

console.log(counter()); // 1
console.log(counter()); // 1
console.log(counter()); // 1
```

**Explanation:** every call creates a **fresh** function execution context with a new `count` starting at `0`. Local variables do not persist between calls. (To keep state between calls, you need a closure or an outer variable.)

### Example 3: Outer reference is lexical, not dynamic

```javascript
const level = "global";

function readLevel() {
  return level; // which `level`?
}

function caller() {
  const level = "caller";
  return readLevel();
}

console.log(caller()); // "global"
```

**Explanation:** `readLevel` was **defined** in the global scope, so its context's outer reference points to the global environment, regardless of the fact that it was **called** from `caller`. JavaScript uses **lexical scoping**: scope is decided by where code is written.

### Example 4: Global `var` vs `let` in browsers

```javascript
// In a classic browser <script> (not a module):
var oldStyle = "on window";
let newStyle = "not on window";

console.log(window.oldStyle); // "on window"
console.log(window.newStyle); // undefined
```

**Explanation:** global `var` and function declarations become properties of the global object; `let`/`const` live in a separate declarative environment record. This is one reason `var` causes global namespace pollution. In ES modules, neither creates a global property because module code has its own scope.

## 5. Real-World Use Cases

- **Debugging stack traces:** each frame in a stack trace corresponds to an execution context; understanding them helps trace bugs through nested calls.
- **Understanding "undefined" bugs:** reading `var` variables before assignment returns `undefined` because of the creation phase.
- **Performance and recursion:** each call creates a new context; very deep recursion exhausts the call stack.
- **Closures in frameworks:** React hooks and event handlers rely on function contexts capturing variables from the context in which they were created.
- **Module isolation:** ES modules each get their own module environment, preventing global leaks in large applications.

## 6. Common Interview Follow-Up Questions

**Q: When is a function execution context created: when the function is defined or when it is called?**
A: When it is called. Each call creates a new context.

**Q: What is the difference between the LexicalEnvironment and the VariableEnvironment?**
A: In the specification, `var` bindings are stored in the VariableEnvironment, while `let`/`const`/`class` (and block-level bindings) are stored in the LexicalEnvironment, which can change as blocks are entered and exited. In practice, both participate in name lookup.

**Q: How many global execution contexts are there?**
A: One per realm/script environment (for example, one per browser tab or iframe, one per Node.js process main thread). Workers have their own.

**Q: What happens to a context's variables after the function returns?**
A: The context is popped from the stack. Its variables become eligible for garbage collection unless something (like a closure) still references them.

## 7. Common Mistakes and Best Practices

- **Mistake:** thinking scope is determined by where a function is called (it is determined by where it is written).
- **Mistake:** relying on hoisting to use variables before declaration.
- **Mistake:** expecting local variables to persist across function calls.
- **Best practice:** declare variables at the top of their scope with `const`/`let` to make the creation phase obvious to readers.
- **Best practice:** use ES modules to avoid polluting the global context.

## 8. Key Takeaways

- An execution context is the environment where code runs: variables, `this`, and an outer scope link.
- The global context is created once; a function context is created on every call.
- Each context has a creation phase (hoisting, `this`, outer reference) and an execution phase.
- The call stack manages contexts: push on call, pop on return.
- The outer reference is lexical: it points to where the function was defined.

## References

- [ECMAScript: Execution Contexts](https://tc39.es/ecma262/#sec-execution-contexts)
- [ECMAScript: Environment Records](https://tc39.es/ecma262/#sec-environment-records)
- [MDN: JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [MDN: Call stack (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Call_stack)
