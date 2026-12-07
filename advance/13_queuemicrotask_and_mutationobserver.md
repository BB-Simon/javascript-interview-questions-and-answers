# Question 13: `queueMicrotask` and `MutationObserver`

## 1. Interview Question

What does `queueMicrotask` do, how does it compare to `Promise.resolve().then()` and `process.nextTick`, and when should you use it? How does `MutationObserver` work, why are its callbacks delivered as microtasks, and what are its practical uses?

## 2. Short Interview Answer

**`queueMicrotask(callback)`** schedules a function on the **microtask queue** directly: it runs after the current synchronous code (and before the next task or rendering), in FIFO order with promise reactions. Compared with `Promise.resolve().then(cb)`, it **does not allocate a promise**, and **errors thrown in the callback are reported as uncaught exceptions** (via `window.onerror` / `process.on("uncaughtException")`) rather than becoming unhandled promise rejections. Use it to **defer work until the current operation completes but before anything else happens**: batching multiple synchronous changes into one update, guaranteeing consistently asynchronous APIs (avoiding "Zalgo"), or emitting events after the caller has had a chance to attach listeners. **`MutationObserver`** watches DOM changes (child list, attributes, character data, optionally the whole subtree) and delivers **batched `MutationRecord`s** to its callback in a **microtask**. This design is efficient (one callback for many synchronous mutations) and deterministic (changes are reported before the browser renders, so you can react before the user sees an intermediate state). It replaced the deprecated, synchronous, and slow Mutation Events.

## 3. Detailed Explanation

### Comparison of deferral mechanisms

| | `queueMicrotask` | `Promise.resolve().then` | `process.nextTick` (Node) | `setTimeout(fn, 0)` |
|---|---|---|---|---|
| Queue | Microtask | Microtask | nextTick queue (before promises) | Task (timer) |
| Allocation | None extra | Promise objects | Node internal | Timer object |
| Errors | Uncaught exception | Unhandled rejection | Uncaught exception | Uncaught exception |
| Yields to rendering/input | ❌ | ❌ | ❌ | ✅ |
| Available | Browsers, Node, Deno | Everywhere | Node only | Everywhere |

### MutationObserver lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant S as Script
    participant DOM
    participant MO as MutationObserver
    participant MQ as Microtask queue

    S->>MO: observe(target, { childList, attributes, subtree })
    S->>DOM: append child
    DOM->>MO: record #1 (queue delivery microtask once)
    MO->>MQ: schedule "notify observers"
    S->>DOM: set attribute
    DOM->>MO: record #2 (added to same batch)
    S->>DOM: remove child
    DOM->>MO: record #3
    Note over S: script finishes
    MQ->>MO: callback([record1, record2, record3])
    Note over MO: runs before rendering
```

**Reading the diagram:** the first mutation schedules a single delivery microtask; subsequent mutations in the same task are appended to the batch. The callback receives all records together after the script finishes but before the next render.

### Observer options

| Option | Watches |
|---|---|
| `childList: true` | Added/removed child nodes |
| `attributes: true` | Attribute changes (`attributeFilter` to limit, `attributeOldValue` for old values) |
| `characterData: true` | Text node content changes (`characterDataOldValue`) |
| `subtree: true` | Apply to all descendants |

Call `observer.disconnect()` to stop, and `observer.takeRecords()` to synchronously retrieve pending records (for example, before disconnecting).

## 4. Code Examples

### Example 1: Batching synchronous updates

```javascript
function createStore(initialState, render) {
  let state = initialState;
  let scheduled = false;

  return {
    setState(partial) {
      state = { ...state, ...partial };
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(() => {      // one render after all synchronous updates
          scheduled = false;
          render(state);
        });
      }
    },
  };
}

let renders = 0;
const store = createStore({ count: 0, name: "" }, (state) => {
  renders++;
  console.log("render", state);
});

store.setState({ count: 1 });
store.setState({ count: 2 });
store.setState({ name: "Ada" });
console.log("sync code done, renders so far:", renders);
```

**Expected output**

```text
sync code done, renders so far: 0
render { count: 2, name: 'Ada' }
```

**Explanation:** three updates produce one render with the final state. This is the core idea behind batched updates in UI frameworks (Vue's `nextTick` uses a microtask).

### Example 2: Consistently asynchronous APIs (avoiding Zalgo)

```javascript
const cache = new Map();

// ❌ Sometimes sync (cache hit), sometimes async (miss): unpredictable ordering
function getUserZalgo(id, callback) {
  if (cache.has(id)) return callback(cache.get(id));
  setTimeout(() => {
    cache.set(id, { id });
    callback(cache.get(id));
  }, 10);
}

// ✅ Always async
function getUser(id, callback) {
  if (cache.has(id)) {
    const user = cache.get(id);
    return queueMicrotask(() => callback(user));
  }
  setTimeout(() => {
    cache.set(id, { id });
    callback(cache.get(id));
  }, 10);
}

cache.set(1, { id: 1 });
const order = [];
getUser(1, () => order.push("callback"));
order.push("after call");
queueMicrotask(() => console.log(order)); // ['after call', 'callback']
```

**Explanation:** callers can rely on code after the call running before the callback, whether or not the value was cached. Promise-based APIs give this guarantee automatically.

### Example 3: Error behavior differences

```javascript
// Node.js
process.on("uncaughtException", (error) => console.log("uncaught:", error.message));
process.on("unhandledRejection", (reason) => console.log("unhandled rejection:", reason.message));

queueMicrotask(() => {
  throw new Error("from queueMicrotask");
});
Promise.resolve().then(() => {
  throw new Error("from then");
});
```

**Expected output**

```text
uncaught: from queueMicrotask
unhandled rejection: from then
```

**Explanation:** errors in `queueMicrotask` behave like errors in other callbacks (uncaught exceptions), which are usually easier to notice. Errors in `then` callbacks become rejections of the returned promise.

### Example 4: Watching DOM changes with `MutationObserver`

```javascript
// Browser
const list = document.createElement("ul");
document.body.append(list);

const observer = new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "childList") {
      console.log(`added ${record.addedNodes.length}, removed ${record.removedNodes.length}`);
    } else if (record.type === "attributes") {
      console.log(`attribute ${record.attributeName} changed from ${record.oldValue}`);
    }
  }
});

observer.observe(list, { childList: true, attributes: true, attributeOldValue: true, subtree: true });

list.append(document.createElement("li"), document.createElement("li"));
list.dataset.state = "loaded";
list.dataset.state = "ready";
// Logged after the script, in one callback:
// added 2, removed 0
// attribute data-state changed from null
// attribute data-state changed from loaded
```

**Explanation:** `append` with two nodes creates one childList record; each attribute change creates its own record. All are delivered together in one microtask.

### Example 5: Practical use: auto-initializing widgets

```javascript
// Initialize any element with [data-tooltip] added anywhere, at any time
function initTooltip(element) {
  if (element.dataset.tooltipReady) return;
  element.dataset.tooltipReady = "true";
  element.setAttribute("aria-describedby", `tip-${crypto.randomUUID()}`);
}

document.querySelectorAll("[data-tooltip]").forEach(initTooltip);

const tooltipObserver = new MutationObserver((records) => {
  for (const { addedNodes } of records) {
    for (const node of addedNodes) {
      if (!(node instanceof Element)) continue;
      if (node.matches("[data-tooltip]")) initTooltip(node);
      node.querySelectorAll("[data-tooltip]").forEach(initTooltip);
    }
  }
});
tooltipObserver.observe(document.body, { childList: true, subtree: true });
```

**Explanation:** this pattern lets vanilla JavaScript widgets work with content inserted by other code (CMS editors, third-party scripts). Keep callbacks fast and narrow the observed subtree: observing the whole document with `subtree` on a busy page can be costly. Beware of infinite loops: modifying observed attributes inside the callback triggers new records.

## 5. Real-World Use Cases

- **`queueMicrotask`:** batching state updates, emitting events after construction, polyfills for `setImmediate`-like behavior, ensuring async callbacks.
- **`MutationObserver`:** third-party widget initialization, accessibility checks, analytics on dynamic content, detecting injected ads/scripts, editor implementations, testing libraries waiting for DOM changes (Testing Library's `waitFor` uses it).

## 6. Common Interview Follow-Up Questions

**Q: Why prefer `queueMicrotask` over `Promise.resolve().then()`?**
A: It expresses intent, avoids promise allocation, and reports errors as normal exceptions.

**Q: Can `queueMicrotask` be used to keep the UI responsive?**
A: No. Microtasks run before rendering; use tasks (`setTimeout`, `scheduler.yield`) to yield.

**Q: Why are `MutationObserver` callbacks asynchronous?**
A: To batch many mutations efficiently and avoid the performance and reentrancy problems of synchronous Mutation Events.

**Q: How do you avoid infinite loops in a `MutationObserver`?**
A: Filter records, use `attributeFilter`, mark processed nodes, or disconnect while making your own changes.

## 7. Common Mistakes and Best Practices

- **Mistake:** recursive `queueMicrotask` chains that starve rendering.
- **Mistake:** observing the entire document with all options enabled.
- **Mistake:** mutating observed attributes inside the callback without guards.
- **Best practice:** use microtasks for batching, tasks for yielding.
- **Best practice:** narrow observer scope and disconnect when no longer needed.

## 8. Key Takeaways

- `queueMicrotask` schedules a microtask without promises; errors are uncaught exceptions.
- Microtasks run before the next task and before rendering.
- Use microtask batching to coalesce synchronous updates.
- `MutationObserver` batches DOM change records into one microtask callback.
- Keep observers scoped and guard against self-triggered loops.

## References

- [MDN: queueMicrotask()](https://developer.mozilla.org/en-US/docs/Web/API/Window/queueMicrotask)
- [MDN: Using microtasks in JavaScript with queueMicrotask()](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide)
- [MDN: MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver)
- [DOM Standard: Mutation observers](https://dom.spec.whatwg.org/#mutation-observers)
- [Node.js: queueMicrotask vs process.nextTick](https://nodejs.org/api/process.html#when-to-use-queuemicrotask-vs-processnexttick)
