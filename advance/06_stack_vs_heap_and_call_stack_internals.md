# Question 06: Stack vs Heap and Call Stack Internals

## 1. Interview Question

How does a JavaScript engine use the stack and the heap? What is stored where, what does a stack frame contain, why do stack overflows happen, and how do closures and async functions fit into this model?

## 2. Short Interview Answer

The **call stack** is a fast, contiguous, LIFO memory region holding one **stack frame** per active function call: the return address, arguments, local variables and temporaries (or interpreter registers), and a pointer to the function's **context**. Frames are pushed on call and popped on return, so stack memory is reclaimed automatically and instantly. The **heap** is a large, garbage-collected region for **objects whose lifetime is not tied to a single call**: objects, arrays, functions, closures' captured variables (context objects), strings, and boxed numbers. As a simplification, "primitives on the stack, objects on the heap" is often taught, but in V8 the reality is more nuanced: small integers (**Smis**) are stored directly in tagged values, while doubles may be boxed as **HeapNumbers**, strings are heap objects, and variables captured by closures are moved into **heap-allocated context objects** so they outlive the frame. The stack has a **fixed size limit** (around 1 MB by default in V8 on 64-bit systems), so deep or unbounded recursion throws **`RangeError: Maximum call stack size exceeded`**. **Async functions** do not keep their frame on the stack while waiting: at `await`, their state is saved in a heap-allocated **generator-like object**, and the stack unwinds; the function resumes later in a new stack frame from a microtask.

## 3. Detailed Explanation

### Stack vs heap at a glance

| | Stack | Heap |
|---|---|---|
| Structure | LIFO frames | Unordered, managed by the GC |
| Allocation | Push/pop (very fast) | Bump pointer in young generation (fast) + GC cost |
| Lifetime | Until the function returns | Until unreachable |
| Size | Small, fixed (≈1 MB default in V8/Node) | Large (hundreds of MB to GBs) |
| Contents | Frames: return address, arguments, locals, temporaries | Objects, arrays, closures' contexts, strings, functions |
| Failure mode | Stack overflow (`RangeError`) | Out of memory (heap limit) |

### What a frame looks like (simplified)

```mermaid
flowchart TB
    subgraph Stack["Call stack (grows with each call)"]
        F3["frame: formatPrice()<br/>args: cents<br/>locals: dollars<br/>return address → render"]
        F2["frame: render()<br/>locals: order (pointer)<br/>context ptr"]
        F1["frame: main()"]
        F3 --- F2 --- F1
    end

    subgraph Heap["Heap (garbage collected)"]
        O["order object<br/>{ id, items }"]
        A["items array"]
        CTX["Context object<br/>captured: taxRate"]
        FN["Closure function object"]
    end

    F2 -->|"pointer"| O
    O --> A
    FN --> CTX
    F2 -->|"context ptr"| CTX

    classDef stack fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef heap fill:#bbf7d0,stroke:#15803d,color:#000
    classDef ctx fill:#fde68a,stroke:#b45309,color:#000
    class F1,F2,F3 stack
    class O,A,FN heap
    class CTX ctx
```

**Reading the diagram:** frames (blue) hold small values and **pointers** to heap objects (green). Variables captured by closures live in a heap **context object** (yellow), so they survive after the frame that created them is popped.

### Values: tagged pointers

V8 represents values as tagged words: a **Smi** (small integer, 31 or 32 bits) is encoded directly in the value; anything else is a pointer to a heap object (HeapNumber for doubles that are not Smis, strings, objects). This is why integer-heavy code avoids allocations, while double arithmetic can allocate (unless the optimizer unboxes it).

### Closures and contexts

When a function's local variable is captured by an inner function, the engine allocates it in a **context** on the heap instead of the frame. Variables that are not captured stay in the frame/registers. A context is kept alive as long as any closure referencing it is reachable, which is how closures can unintentionally retain memory.

### Async functions and generators

At `await` (or `yield`), the engine saves the function's registers and resume point into a heap-allocated generator object and returns. The stack frame disappears. Resumption creates a fresh frame. Consequences: no stack is consumed while waiting, async stack traces need special support (V8 reconstructs "async stack traces" from promise chains), and awaiting in a loop does not overflow the stack.

## 4. Code Examples

### Example 1: Stack overflow and its limit

```javascript
function depth(n) {
  try {
    return depth(n + 1);
  } catch {
    return n; // the RangeError is caught at the deepest level
  }
}

const maxDepth = depth(0);
console.log(maxDepth > 1000); // true (exact value depends on frame size and engine)

try {
  (function recurse() { recurse(); })();
} catch (error) {
  console.log(error instanceof RangeError, error.message);
  // true "Maximum call stack size exceeded"
}
```

**Explanation:** the maximum depth depends on how much space each frame uses, so functions with more locals overflow sooner. Node.js can change the size with `--stack-size`, but raising it is a workaround, not a fix.

### Example 2: Converting deep recursion to iteration

```javascript
// ❌ Recursion: overflows on deeply nested structures
function countNodesRecursive(node) {
  return 1 + node.children.reduce((sum, child) => sum + countNodesRecursive(child), 0);
}

// ✅ Explicit stack on the heap: depth limited only by memory
function countNodes(root) {
  let count = 0;
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    count++;
    stack.push(...node.children);
  }
  return count;
}

// Build a 100,000-level deep chain
let deep = { children: [] };
for (let i = 0; i < 100_000; i++) deep = { children: [deep] };

console.log(countNodes(deep)); // 100001
try {
  countNodesRecursive(deep);
} catch (error) {
  console.log(error.name); // "RangeError"
}
```

**Explanation:** an explicit array-based stack lives on the heap, which is far larger than the call stack. This is essential for parsers, tree walkers, and JSON processors that handle untrusted, deeply nested input.

### Example 3: Captured variables move to the heap

```javascript
function createCounter() {
  let count = 0;             // captured → allocated in a heap context
  const temp = "not captured"; // stays in the frame, freed on return
  console.log(temp.length);  // 12
  return () => ++count;
}

const counter = createCounter(); // the frame is gone, the context lives on
console.log(counter(), counter()); // 1 2
```

**Explanation:** `createCounter`'s frame is popped when it returns, but `count` survives in the context referenced by the closure. This is the physical mechanism behind closures.

### Example 4: `await` does not grow the stack

```javascript
async function countdown(n) {
  if (n === 0) return "done";
  await null;               // frame is saved to the heap, the stack unwinds
  return countdown(n - 1);
}

countdown(100_000).then(console.log); // "done" (no stack overflow)

function syncCountdown(n) {
  return n === 0 ? "done" : syncCountdown(n - 1);
}
try {
  syncCountdown(100_000);
} catch (error) {
  console.log("sync:", error.name); // "sync: RangeError"
}
```

**Explanation:** each `await` returns control to the event loop, so the async version never has more than a few frames on the stack. The cost is heap allocation and microtask scheduling per step, which is much slower than a loop; this example shows the memory model, not a recommended pattern.

### Example 5: Reading stack traces

```javascript
function level3() {
  throw new Error("Something broke");
}
function level2() { level3(); }
function level1() { level2(); }

try {
  level1();
} catch (error) {
  const frames = error.stack.split("\n").slice(1, 4).map((line) => line.trim().split(" ")[1]);
  console.log(frames); // ['level3', 'level2', 'level1']
}

Error.stackTraceLimit = 50; // V8: capture more frames (default is 10)
```

**Explanation:** the stack trace is a snapshot of the call stack at the moment the error was created, from innermost to outermost frame. V8 captures 10 frames by default; increase `Error.stackTraceLimit` when debugging deep call chains.

## 5. Real-World Use Cases

- **Parsing untrusted input:** iterative algorithms prevent stack overflow denial of service with deeply nested JSON or XML.
- **Debugging:** reading stack traces, including async stack traces in DevTools.
- **Memory leaks:** understanding that closures keep contexts (and everything they reference) on the heap.
- **Performance:** reducing allocations in hot loops (integers vs boxed doubles, avoiding temporary objects).

## 6. Common Interview Follow-Up Questions

**Q: Are primitives always on the stack?**
A: No. That is a simplification. In V8, small integers are stored inline, but strings, doubles (often), and captured variables live on the heap.

**Q: What causes "Maximum call stack size exceeded"?**
A: Too many nested function calls, usually unbounded or very deep recursion, or accidental recursion through getters/setters.

**Q: Does JavaScript have tail call optimization?**
A: ES2015 specified proper tail calls in strict mode, but only Safari's JavaScriptCore implements them; V8 and SpiderMonkey do not, so you cannot rely on them.

**Q: Where do async functions keep their state while waiting?**
A: In a heap-allocated generator-like object; their stack frame is removed until they resume.

## 7. Common Mistakes and Best Practices

- **Mistake:** unbounded recursion on user-controlled data.
- **Mistake:** increasing the stack size instead of fixing the algorithm.
- **Mistake:** assuming closures are "free": they keep captured contexts alive.
- **Best practice:** use iterative algorithms with explicit stacks for deep structures.
- **Best practice:** limit nesting depth when parsing untrusted input.

## 8. Key Takeaways

- The stack holds call frames; the heap holds objects and long-lived data.
- Captured variables move to heap context objects so closures work.
- The stack is small and fixed; deep recursion throws `RangeError`.
- Async functions save their state on the heap at `await`.
- Use iteration for deep structures; don't rely on tail call optimization.

## References

- [MDN: JavaScript execution model (stack, heap, queue)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [V8 blog: Pointer compression in V8](https://v8.dev/blog/pointer-compression)
- [V8 docs: Stack trace API](https://v8.dev/docs/stack-trace-api)
- [MDN: RangeError: too much recursion](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion)
- [V8 blog: Faster async functions and promises](https://v8.dev/blog/fast-async)
