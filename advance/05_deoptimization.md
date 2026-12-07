# Question 05: Deoptimization

## 1. Interview Question

What is deoptimization in a JavaScript engine? What triggers it, what does it cost, and how do you detect and avoid deoptimization loops in performance-critical code?

## 2. Short Interview Answer

Optimizing compilers like TurboFan generate machine code based on **speculative assumptions** drawn from past type feedback ("`x` is always a small integer", "`obj` always has hidden class M2", "this array has no holes"). Each assumption is protected by a **guard (check)**. When a guard fails, the engine performs a **deoptimization ("bailout")**: it stops executing the optimized code, **reconstructs the interpreter frame** (local variables, the current bytecode position) from the optimized frame, and **continues in the interpreter**. There are **eager** deopts (a check fails in the running code), **lazy** deopts (a dependency becomes invalid, for example a prototype is modified, and the code is marked for deoptimization when it next returns to it), and **soft** deopts (optimized code reaches a path that never had feedback). Occasional deopts are normal and cheap; the problem is **deopt loops**: optimize, deopt, reoptimize repeatedly, or code that ends up permanently in slower tiers. Common triggers are type changes, new object shapes, out-of-bounds or holey array access, `arguments` misuse, changing prototypes, and integer overflow into doubles. Detect them with **`node --trace-deopt`**, Chrome DevTools profiles, or tools like **Deopt Explorer** and **`v8-deopt-viewer`**.

## 3. Detailed Explanation

### Deoptimization flow

```mermaid
sequenceDiagram
    autonumber
    participant I as Ignition (bytecode)
    participant F as Feedback vector
    participant T as Optimized code (TurboFan)

    I->>F: run, record types (only Smis seen)
    F->>T: hot → compile: "assume Smi"
    T->>T: fast execution with guard "is Smi?"
    Note over T: a double / string arrives
    T-->>I: guard fails → DEOPT<br/>rebuild interpreter frame, resume at same bytecode
    I->>F: record new type (Smi + Double)
    F->>T: re-optimize later with generalized assumptions
    Note over I,T: repeated cycles = deopt loop (bad)
```

**Reading the diagram:** a failed guard sends execution back to the interpreter at the exact same logical point, so behavior stays correct; only speed changes. The new feedback lets the next optimization be more general.

### Deopt kinds

| Kind | When | Example |
|---|---|---|
| Eager | A guard fails while executing optimized code | `wrong map`, `not a Smi`, `out of bounds` |
| Lazy | A dependency elsewhere invalidates the code | A prototype method is replaced; a constant field changes |
| Soft | Optimized code hits a path with insufficient feedback | A branch never executed before optimization |

### Common reasons (as printed by `--trace-deopt`)

| Reason | Typical cause |
|---|---|
| `wrong map` | Object with a new hidden class reached the code |
| `not a Smi` / `not a heap number` | Type of a value changed |
| `overflow` | Small integer arithmetic exceeded the Smi range |
| `out of bounds` | Reading past the end of an array |
| `hole` | Reading a hole in a holey array |
| `Insufficient type feedback` | Soft deopt on an unexercised path |
| `wrong call target` | A different function reached a call site that was inlined |

### Costs

A single deopt costs microseconds: frame reconstruction plus slower interpreter execution until reoptimization. The real costs are lost optimization time, repeated cycles, and V8 giving up on optimizing a function after too many deopts.

## 4. Code Examples

### Example 1: Triggering a deopt with a type change

```javascript
// Run with: node --trace-deopt deopt-type.js
function scale(value, factor) {
  return value * factor;
}

for (let i = 0; i < 100_000; i++) scale(i, 2);     // optimized for small integers
console.log(scale(1.5, 2));                         // 3 (double: may deopt "not a Smi")
console.log(scale("4", 2));                         // 8 (string coerced: another deopt)
```

**Explanation:** the trace shows lines like `[bailout (kind: deopt-eager, reason: not a Smi)...]`. Results stay correct thanks to JavaScript semantics; only performance changes. Validate types at boundaries so hot functions see consistent inputs.

### Example 2: Out-of-bounds reads

```javascript
function sumWithBug(array) {
  let total = 0;
  for (let i = 0; i <= array.length; i++) { // ❌ off-by-one: reads array[length]
    total += array[i] ?? 0;
  }
  return total;
}

function sum(array) {
  let total = 0;
  for (let i = 0; i < array.length; i++) total += array[i]; // ✅
  return total;
}

const data = Array.from({ length: 1000 }, (_, i) => i);
console.log(sumWithBug(data), sum(data)); // 499500 499500
```

**Explanation:** reading past the end returns `undefined` in JavaScript, so the bug can be invisible functionally while causing out-of-bounds deopts (or slower generic code) in hot loops. Correct loop bounds help both correctness and speed.

### Example 3: Holey arrays

```javascript
const packed = [1, 2, 3];       // PACKED_SMI_ELEMENTS
const holey = [1, , 3];         // HOLEY_SMI_ELEMENTS (has a hole)
const grown = [];
grown[5] = 1;                   // creates holes 0..4

const preallocated = new Array(3); // holey from the start
for (let i = 0; i < 3; i++) preallocated[i] = i;

const better = Array.from({ length: 3 }, (_, i) => i); // packed
console.log(packed.length, holey.length, grown.length, preallocated.length, better.length); // 3 3 6 3 3
```

**Explanation:** holey arrays require hole checks (and a prototype-chain lookup when a hole is read). Elements kinds only transition toward more general kinds and never back, so an array that was once holey stays holey. Build arrays with `push`, literals, or `Array.from`.

### Example 4: Lazy deoptimization by modifying prototypes

```javascript
class Vector {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
  length() {
    return Math.hypot(this.x, this.y);
  }
}

function totalLength(vectors) {
  let total = 0;
  for (const v of vectors) total += v.length(); // inlined after optimization
  return total;
}

const vectors = Array.from({ length: 1000 }, (_, i) => new Vector(i, i));
for (let i = 0; i < 200; i++) totalLength(vectors);

// ❌ Monkey-patching at runtime invalidates optimized code depending on the old method
Vector.prototype.length = function () {
  return Math.abs(this.x) + Math.abs(this.y);
};
console.log(totalLength([new Vector(3, 4)])); // 7
```

**Explanation:** the optimized `totalLength` inlined the original `length` method. Replacing it marks dependent code for lazy deoptimization. Avoid modifying prototypes after startup (polyfills should run before the app starts).

### Example 5: Detecting deopts in practice

```javascript
// Command-line options (Node.js / V8):
//   node --trace-opt --trace-deopt app.js        # print optimization and deopt events
//   node --cpu-prof app.js                       # write a .cpuprofile for DevTools
//
// Useful tools:
//   npx v8-deopt-viewer -i app.js                # HTML report of deopts per source line
//   Chrome DevTools → Performance panel          # find hot functions first
//
// Workflow:
// 1. Profile a realistic workload and find hot functions.
// 2. Trace deopts for those functions only.
// 3. Fix the cause (types, shapes, bounds) and measure again.
const workflow = ["profile", "trace", "fix", "measure"];
console.log(workflow.join(" → ")); // "profile → trace → fix → measure"
```

**Explanation:** do not chase every deopt line; many are harmless. Focus on functions that consume significant CPU time and deopt repeatedly.

## 5. Real-World Use Cases

- **Server hot paths:** JSON serialization, routing, validation loops that receive mixed input types.
- **Rendering libraries:** diffing algorithms sensitive to node shapes.
- **Numeric code:** physics engines and audio processing where integers overflow into doubles.
- **Regression analysis:** explaining sudden slowdowns after a seemingly harmless change.

## 6. Common Interview Follow-Up Questions

**Q: Does deoptimization change program behavior?**
A: No. It changes only which code (optimized or interpreted) executes; semantics are preserved.

**Q: What is a deopt loop?**
A: Repeated optimize → deopt cycles for the same function, wasting compile time and leaving code slow.

**Q: What is the difference between eager and lazy deoptimization?**
A: Eager happens immediately when a guard fails in running code; lazy happens when an external change invalidates code, which is discarded when execution returns to it.

**Q: How do you find deopts in Node.js?**
A: `--trace-deopt`, CPU profiles, and tools like `v8-deopt-viewer`.

## 7. Common Mistakes and Best Practices

- **Mistake:** monkey-patching built-ins or prototypes at runtime.
- **Mistake:** off-by-one loops and holey arrays in hot code.
- **Mistake:** mixing types in values passed to hot functions.
- **Best practice:** profile first; fix only deopts in hot functions.
- **Best practice:** normalize data at boundaries; keep shapes and types stable.

## 8. Key Takeaways

- Optimized code relies on speculative assumptions protected by guards.
- Deoptimization returns execution to the interpreter when an assumption fails.
- Eager, lazy, and soft deopts have different triggers.
- Occasional deopts are normal; repeated deopts in hot code are the problem.
- Use `--trace-deopt` and profilers to find and fix them.

## References

- [Benedikt Meurer: An introduction to speculative optimization in V8](https://ponyfoo.com/articles/an-introduction-to-speculative-optimization-in-v8)
- [V8 blog: Elements kinds in V8](https://v8.dev/blog/elements-kinds)
- [V8 docs: TurboFan](https://v8.dev/docs/turbofan)
- [v8-deopt-viewer (GitHub)](https://github.com/andrewiggins/v8-deopt-viewer)
- [Node.js: Flame graphs and profiling](https://nodejs.org/en/learn/diagnostics/flame-graphs)
