# Question 09: Event Loop Internals

## 1. Interview Question

Describe the browser event loop as defined by the HTML specification: task sources and multiple task queues, the microtask checkpoint, the rendering steps, and how `requestAnimationFrame`, `requestIdleCallback`, and task prioritization fit in. How does this model explain real-world responsiveness problems?

## 2. Short Interview Answer

Per the HTML spec, each event loop has **multiple task queues** (one per **task source** or group: DOM manipulation, user interaction, networking, timers, history traversal, posted messages), and the browser **may choose which queue** to take the next task from, typically prioritizing **user input**. One iteration of the loop: (1) pick the oldest task from a chosen queue and run it to completion; (2) perform a **microtask checkpoint**, draining the microtask queue completely (promise reactions, `queueMicrotask`, `MutationObserver` callbacks), including microtasks queued during draining; (3) if it is time to render (roughly every 16.7 ms at 60 Hz, and only if something changed and the page is visible), run the **update-the-rendering steps**: resize/scroll events, media queries, animation updates, fullscreen, **`requestAnimationFrame` callbacks**, style recalculation, layout, `ResizeObserver`/`IntersectionObserver` work, and paint; (4) if there is idle time before the next frame deadline, run **`requestIdleCallback`** callbacks. Microtasks also run after each callback in rendering steps (for example, after each rAF callback). Because JavaScript, rendering, and input handling share the main thread, any **long task (over 50 ms)** delays input response and frames, which is what metrics like **INP** measure. The **Prioritized Task Scheduling API** (`scheduler.postTask`, `scheduler.yield`) lets developers assign priorities and yield cooperatively.

## 3. Detailed Explanation

### One event loop iteration

```mermaid
flowchart TD
    START(["Loop iteration"]) --> PICK["Choose a task queue<br/>(browser may prioritize input)"]
    PICK --> TASK["Run ONE task to completion<br/>(script, timer, event, message)"]
    TASK --> MT{"Microtask checkpoint:<br/>queue empty?"}
    MT -->|"no"| RUNMT["Run oldest microtask<br/>(may enqueue more)"]
    RUNMT --> MT
    MT -->|"yes"| RENDER{"Rendering opportunity?<br/>(~every frame, visible, changes)"}
    RENDER -->|"yes"| STEPS["Update the rendering:<br/>1. resize & scroll events<br/>2. media queries, animations<br/>3. requestAnimationFrame callbacks<br/>4. style → layout<br/>5. ResizeObserver / IntersectionObserver<br/>6. paint & composite"]
    RENDER -->|"no"| IDLE
    STEPS --> IDLE{"Idle time left<br/>before next frame?"}
    IDLE -->|"yes"| RIC["requestIdleCallback callbacks<br/>(with deadline)"]
    IDLE -->|"no"| START
    RIC --> START

    classDef task fill:#fecaca,stroke:#b91c1c,color:#000
    classDef micro fill:#bbf7d0,stroke:#15803d,color:#000
    classDef render fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef idle fill:#e9d5ff,stroke:#7e22ce,color:#000
    classDef check fill:#fde68a,stroke:#b45309,color:#000
    class PICK,TASK task
    class RUNMT micro
    class STEPS render
    class RIC idle
    class MT,RENDER,IDLE,START check
```

**Reading the diagram:** a single task (red) runs, then all microtasks (green), then possibly rendering (blue), then idle callbacks (purple). Rendering does not happen after every task: only when the browser has a rendering opportunity, usually aligned with the display's refresh rate.

### Task sources and queues

| Task source | Examples |
|---|---|
| User interaction | `click`, `keydown`, `input` |
| DOM manipulation | Some element events dispatched asynchronously |
| Networking | `fetch`/XHR callbacks, `load`/`error` of resources |
| Timers | `setTimeout`, `setInterval` |
| Posted message | `postMessage`, `MessageChannel` |
| History traversal | `popstate` |

The spec only guarantees **FIFO order within one task source**. Across sources, browsers prioritize; for example, Chrome tends to process input before timers.

### Where microtask checkpoints happen

- After each task.
- After each callback invoked by the browser when the JavaScript stack becomes empty (for example, between two event listeners for the same click dispatched by the user, and after each rAF callback).
- Note: when you call `element.click()` from script, listeners run synchronously **within** your script, so microtasks wait until your script finishes. This is a classic interview trick.

### Long tasks and responsiveness

```mermaid
gantt
    title Click during a long task (main thread)
    dateFormat x
    axisFormat %L ms

    section Main thread
    Long task (200ms JSON processing) :crit, lt, 0, 200ms
    Input event handler                 :ih, after lt, 30ms
    Rendering (frame)                   :rd, after ih, 10ms

    section User
    User input at 20ms                  :milestone, 20, 0ms
```

**Reading the diagram:** the user clicks at 20 ms, but the handler cannot start until the long task finishes at 200 ms. The visual update appears at around 240 ms, which users perceive as lag. Breaking the long task into chunks would let input run sooner.

## 4. Code Examples

### Example 1: Microtasks between listeners (user click vs `element.click()`)

```javascript
// HTML: <button id="btn">Click</button>
const button = document.querySelector("#btn");
const log = [];

button.addEventListener("click", () => {
  Promise.resolve().then(() => log.push("microtask 1"));
  log.push("listener 1");
});
button.addEventListener("click", () => {
  Promise.resolve().then(() => log.push("microtask 2"));
  log.push("listener 2");
});

// Real user click:  listener 1, microtask 1, listener 2, microtask 2
// Programmatic:
button.click();
log.push("after click()");
queueMicrotask(() => console.log(log));
// ['listener 1', 'listener 2', 'after click()', 'microtask 1', 'microtask 2']
```

**Explanation:** when the browser dispatches a real click, the stack is empty between listeners, so a microtask checkpoint runs after each one. With `button.click()`, the listeners run synchronously inside your script, so the stack is never empty and microtasks wait until the script ends.

### Example 2: `requestAnimationFrame` timing

```javascript
const box = document.createElement("div");
document.body.append(box);

// ❌ Both style changes happen before the next frame: the browser only paints the final state
box.style.transform = "translateX(0)";
box.style.transition = "transform 300ms";
box.style.transform = "translateX(200px)"; // may not animate (no frame rendered in between)

// ✅ Let one frame render the start state, then change it
box.style.transition = "none";
box.style.transform = "translateX(0)";
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    box.style.transition = "transform 300ms";
    box.style.transform = "translateX(200px)"; // animates
  });
});
```

**Explanation:** rAF callbacks run just before style and layout of the **next** frame. A single rAF is still before the start state is rendered, so the classic trick uses two nested rAFs (or forces a style flush with `getComputedStyle`/`offsetWidth`).

### Example 3: Chunking a long task

```javascript
const yieldToMain = () =>
  globalThis.scheduler?.yield
    ? scheduler.yield()                                   // continues with priority
    : new Promise((resolve) => setTimeout(resolve, 0));   // fallback: new task

async function processLargeList(items, handleItem, budgetMs = 8) {
  let deadline = performance.now() + budgetMs;
  for (const item of items) {
    handleItem(item);
    if (performance.now() >= deadline) {
      await yieldToMain();                 // let input and rendering happen
      deadline = performance.now() + budgetMs;
    }
  }
}

const results = [];
processLargeList(Array.from({ length: 50_000 }, (_, i) => i), (n) => results.push(n * n))
  .then(() => console.log("processed:", results.length)); // "processed: 50000"
```

**Explanation:** processing in small time slices keeps each task short, so clicks and frames can be processed between slices. `scheduler.yield()` (Chromium) resumes the continuation ahead of other queued tasks; `setTimeout(0)` puts it at the back of the timer queue.

### Example 4: Idle work with `requestIdleCallback`

```javascript
const analyticsQueue = [];

function sendAnalyticsWhenIdle(deadline) {
  while (deadline.timeRemaining() > 2 && analyticsQueue.length > 0) {
    const event = analyticsQueue.shift();
    navigator.sendBeacon?.("/analytics", JSON.stringify(event));
  }
  if (analyticsQueue.length > 0) {
    requestIdleCallback(sendAnalyticsWhenIdle, { timeout: 2000 });
  }
}

analyticsQueue.push({ type: "page_view", path: location.pathname });
requestIdleCallback(sendAnalyticsWhenIdle, { timeout: 2000 });
```

**Explanation:** idle callbacks run only when the main thread has spare time before the next frame, with `timeRemaining()` (up to 50 ms). The `timeout` option guarantees eventual execution. Do not do DOM changes in idle callbacks, since they can trigger layout at an unexpected time.

### Example 5: Prioritized tasks

```javascript
if ("scheduler" in globalThis && "postTask" in scheduler) {
  scheduler.postTask(() => console.log("background: prefetch data"), { priority: "background" });
  scheduler.postTask(() => console.log("user-visible: render list"), { priority: "user-visible" });
  scheduler.postTask(() => console.log("user-blocking: respond to input"), { priority: "user-blocking" });
}
// Typical order:
// user-blocking: respond to input
// user-visible: render list
// background: prefetch data
```

**Explanation:** the Prioritized Task Scheduling API (Chromium-based browsers; check support) lets applications express intent instead of relying on timer ordering. Tasks can be cancelled with `TaskController` and re-prioritized dynamically.

## 5. Real-World Use Cases

- **Improving INP:** splitting long tasks, deferring non-urgent work, yielding after critical UI updates.
- **Animation:** using rAF for visual updates, aligned with the frame cycle.
- **Framework schedulers:** React's scheduler uses `MessageChannel` tasks and time slicing to keep rendering interruptible.
- **Analytics and prefetching:** deferring to idle time.

## 6. Common Interview Follow-Up Questions

**Q: Does the browser render after every task?**
A: No. Only at rendering opportunities (about once per display frame) and only when needed.

**Q: Where does `requestAnimationFrame` run relative to microtasks and tasks?**
A: In the rendering steps, after a task and its microtasks, before style/layout/paint; microtasks run after each rAF callback.

**Q: Why might a `setTimeout(fn, 0)` run after a click handler even if scheduled earlier?**
A: Tasks from different sources can be prioritized; browsers often favor input events.

**Q: What is a long task?**
A: A task over 50 ms on the main thread; it can delay input handling and frames.

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting style changes in the same task to animate.
- **Mistake:** doing heavy work in rAF callbacks (it delays the frame).
- **Mistake:** assuming a global FIFO order across task types.
- **Best practice:** keep tasks short; yield with `scheduler.yield()` or `setTimeout`.
- **Best practice:** use rAF for visual updates and `requestIdleCallback` for non-urgent work.

## 8. Key Takeaways

- The HTML event loop has multiple task queues; browsers may prioritize between them.
- After each task: a full microtask checkpoint; then possibly rendering.
- Rendering steps include rAF callbacks, style, layout, observers, and paint.
- Idle callbacks run in spare time before the next frame.
- Long tasks block input and rendering; split them and yield.

## References

- [HTML Standard: Event loop processing model](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model)
- [Jake Archibald: In The Loop (JSConf talk)](https://www.youtube.com/watch?v=cCOL7MC4Pl0)
- [web.dev: Optimize long tasks](https://web.dev/articles/optimize-long-tasks)
- [MDN: Prioritized Task Scheduling API](https://developer.mozilla.org/en-US/docs/Web/API/Prioritized_Task_Scheduling_API)
- [MDN: Window.requestIdleCallback()](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback)
