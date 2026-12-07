# Question 44: Performance Profiling and Core Web Vitals

## 1. Interview Question

How do you find and fix JavaScript performance problems in production web applications? Explain Core Web Vitals (LCP, INP, CLS), long tasks, the difference between lab and field data, how to use the Performance API and DevTools profilers, and techniques for improving responsiveness (yielding, `scheduler.yield`, web workers).

## 2. Short Interview Answer

Performance work starts with **measurement, not guessing**. **Core Web Vitals** are Google's user-centric metrics: **LCP** (Largest Contentful Paint, loading: good ≤ 2.5 s), **INP** (Interaction to Next Paint, responsiveness: good ≤ 200 ms; it replaced FID in 2024), and **CLS** (Cumulative Layout Shift, visual stability: good ≤ 0.1), assessed at the **75th percentile** of real users. **Field data** (RUM: real user monitoring, Chrome UX Report, the `web-vitals` library) shows what users actually experience across devices and networks; **lab data** (Lighthouse, DevTools) is reproducible and good for debugging but doesn't reflect real conditions. JavaScript's biggest impact is on **INP**: any **long task** (> 50 ms on the main thread) delays input handling and rendering. Diagnose with the **DevTools Performance panel** (flame charts, long tasks, forced reflows), the **Long Animation Frames API**, and the **User Timing API** (`performance.mark`/`measure`) to instrument your code. Fix by doing less work (code splitting, memoization, virtualization), **breaking up long tasks** and **yielding** to the main thread (`scheduler.yield()`, `setTimeout`), giving **immediate visual feedback** before heavy work, **debouncing** input handlers, and moving CPU-heavy work to **web workers**. For Node.js, use `--cpu-prof`, `--inspect` with Chrome DevTools, and `perf_hooks`.

## 3. Detailed Explanation

### Core Web Vitals

| Metric | Measures | Good | Needs improvement | Poor | Common JS causes |
|---|---|---|---|---|---|
| **LCP** | Time until the largest content element renders | ≤ 2.5 s | ≤ 4 s | > 4 s | Render-blocking JS, client-side rendering of hero content, large bundles |
| **INP** | Latency from interaction to next paint (worst-ish of the session) | ≤ 200 ms | ≤ 500 ms | > 500 ms | Long tasks, heavy event handlers, large re-renders |
| **CLS** | Unexpected layout movement | ≤ 0.1 | ≤ 0.25 | > 0.25 | Injected content without reserved space, late-loading fonts/ads |

### Anatomy of an interaction (INP)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant M as Main thread
    participant R as Rendering
    U->>M: click
    Note over M: Input delay<br/>(a long task already running)
    M->>M: Processing time<br/>(event handlers, state updates)
    M->>R: Presentation delay<br/>(style, layout, paint)
    R-->>U: Next frame painted
    Note over U,R: INP = input delay + processing + presentation
```

**Reading the diagram:** INP measures from the input to the next paint. Each phase has different fixes: input delay comes from **other** long tasks running when the user clicks; processing time is your handlers; presentation delay is the rendering work your changes cause.

### Performance optimization workflow

```mermaid
flowchart LR
    F["Field data (RUM, CrUX):<br/>which pages/interactions are slow?"] --> L["Lab reproduction:<br/>DevTools with CPU throttling"]
    L --> P["Profile:<br/>flame chart, long tasks, reflows"]
    P --> H["Hypothesis + fix"]
    H --> V["Verify in lab"]
    V --> F2["Verify in field data"]
    F2 --> F

    classDef field fill:#bbf7d0,stroke:#15803d,color:#000
    classDef lab fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef fix fill:#fde68a,stroke:#b45309,color:#000
    class F,F2 field
    class L,P,V lab
    class H fix
```

**Reading the diagram:** start from what real users experience, reproduce in the lab, fix, and confirm the improvement shows up for real users again.

## 4. Code Examples

### Example 1: Instrumenting code with the User Timing API

```javascript
import { performance } from "node:perf_hooks"; // in browsers, `performance` is global

function expensiveTransform(rows) {
  return rows.map((row) => ({ ...row, score: Math.sqrt(row.value) * 10 })).sort((a, b) => b.score - a.score);
}

const rows = Array.from({ length: 200_000 }, (_, i) => ({ id: i, value: (i * 7919) % 10_007 }));

performance.mark("transform:start");
const result = expensiveTransform(rows);
performance.mark("transform:end");
const measure = performance.measure("transform", "transform:start", "transform:end");

console.log(result.length);                         // 200000
console.log(typeof measure.duration === "number");  // true
console.log(measure.name);                          // "transform"
// In the browser these marks appear in the DevTools Performance panel "Timings" track.
```

**Explanation:** `mark`/`measure` give precise, named timings that show up in DevTools and can be collected with a `PerformanceObserver` and sent to analytics. They make it easy to answer "how long does this specific step take for real users?"

### Example 2: Collecting Core Web Vitals in the field

```javascript
import { onLCP, onINP, onCLS } from "web-vitals/attribution";

function sendToAnalytics(metric) {
  const body = JSON.stringify({
    name: metric.name,          // "LCP" | "INP" | "CLS"
    value: metric.value,
    rating: metric.rating,      // "good" | "needs-improvement" | "poor"
    id: metric.id,
    page: location.pathname,
    // attribution explains WHY: e.g. which element was LCP, which interaction was slow
    debug: metric.name === "INP" ? metric.attribution.interactionTarget : metric.attribution?.element,
  });
  navigator.sendBeacon?.("/analytics/vitals", body) || fetch("/analytics/vitals", { method: "POST", body, keepalive: true });
}

onLCP(sendToAnalytics);
onINP(sendToAnalytics);
onCLS(sendToAnalytics);
```

**Explanation:** the `web-vitals` library handles the many edge cases of measuring these metrics correctly. The attribution build reports **which** element or interaction caused a poor score, which is essential for prioritizing fixes. `sendBeacon` delivers data reliably even when the page is unloading.

### Example 3: Detecting long tasks and long animation frames

```javascript
// Browser-only: observe main-thread blocking in production
if ("PerformanceObserver" in window) {
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      // Long Animation Frames (Chrome 123+): includes script attribution
      const scripts = (entry.scripts ?? []).map((s) => `${s.sourceURL}:${s.sourceFunctionName} (${Math.round(s.duration)}ms)`);
      console.warn(`Long frame: ${Math.round(entry.duration)}ms`, scripts);
    }
  }).observe({ type: "long-animation-frame", buffered: true });

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      console.warn(`Long task: ${Math.round(entry.duration)}ms`); // > 50ms tasks
    }
  }).observe({ type: "longtask", buffered: true });
}
```

**Explanation:** long tasks are the main cause of poor INP. The Long Animation Frames (LoAF) API improves on `longtask` by attributing blocking time to specific scripts and functions, which helps find which third-party script or handler is responsible.

### Example 4: Breaking up long tasks by yielding

```javascript
const yieldToMain = () =>
  globalThis.scheduler?.yield
    ? globalThis.scheduler.yield()               // Chrome 129+: resumes with priority
    : new Promise((resolve) => setTimeout(resolve, 0));

async function processInChunks(items, processItem, { budgetMs = 8 } = {}) {
  const results = [];
  let deadline = performance.now() + budgetMs;
  for (const item of items) {
    results.push(processItem(item));
    if (performance.now() >= deadline) {
      await yieldToMain();                       // let input and rendering run
      deadline = performance.now() + budgetMs;
    }
  }
  return results;
}

let yields = 0;
const originalSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms) => (yields++, originalSetTimeout(fn, ms)); // count yields for the demo

const data = Array.from({ length: 300_000 }, (_, i) => i);
const out = await processInChunks(data, (n) => Math.sqrt(n) * Math.sin(n), { budgetMs: 2 });
globalThis.setTimeout = originalSetTimeout;
console.log(out.length, yields > 0); // 300000 true
```

**Explanation:** instead of one long task, the work runs in slices of a few milliseconds, letting the browser handle clicks and paint between slices. `scheduler.yield()` is preferable when available because the continuation is prioritized over other queued tasks.

### Example 5: Improving INP in an event handler

```javascript
// ❌ Everything synchronous: the click feedback waits for all the work
// button.addEventListener("click", () => {
//   const report = buildHugeReport(data);   // 400ms
//   renderReport(report);                   // 150ms
//   analytics.track("report_built");        // 30ms
// });

// ✅ Paint feedback first, defer non-urgent work, move CPU work off the main thread
function attachReportHandler(button, output, data) {
  const worker = new Worker(new URL("./report-worker.js", import.meta.url), { type: "module" });

  button.addEventListener("click", async () => {
    button.disabled = true;
    output.textContent = "Building report…";           // visible on the next frame

    await new Promise(requestAnimationFrame);           // let the feedback paint
    const report = await new Promise((resolve) => {
      worker.onmessage = (event) => resolve(event.data);
      worker.postMessage(data);                         // heavy work in a worker
    });

    output.textContent = `Rows: ${report.rows}, total: ${report.total}`;
    button.disabled = false;
    setTimeout(() => analytics.track("report_built"), 0); // non-urgent work after paint
  });
}
const analytics = { track: () => {} };
```

**Explanation:** INP stops measuring at the next paint, so showing feedback quickly and moving heavy work off the critical path directly improves the metric, and the user experience. Workers keep CPU-bound computation off the main thread entirely.

## 5. Real-World Use Cases

- **E-commerce:** improving LCP of product images and INP of "add to cart".
- **Dashboards:** profiling and chunking expensive data transformations.
- **SPAs:** finding slow re-renders with React Profiler alongside DevTools.
- **Third-party scripts:** using LoAF attribution to identify blocking tags.
- **Node.js services:** `node --cpu-prof`, flame graphs (0x, clinic.js) for slow endpoints.

## 6. Common Interview Follow-Up Questions

**Q: Why is INP harder to optimize than FID was?**
A: FID measured only the input delay of the first interaction; INP covers the full latency (including processing and rendering) of all interactions.

**Q: What's the difference between lab and field data?**
A: Lab data is synthetic and reproducible; field data comes from real users with real devices and networks, and is what Core Web Vitals assessments use.

**Q: What is a long task?**
A: Any main-thread task over 50 ms, during which the browser can't respond to input.

**Q: How do you profile Node.js performance?**
A: `--cpu-prof` or `--inspect` with Chrome DevTools, `perf_hooks`, and flame graph tools like clinic.js or 0x.

## 7. Common Mistakes and Best Practices

- **Mistake:** optimizing based on a fast developer laptop instead of field data.
- **Mistake:** micro-optimizing code that isn't on the critical path.
- **Mistake:** relying only on Lighthouse scores.
- **Best practice:** use CPU throttling in DevTools to approximate mid-range devices.
- **Best practice:** set performance budgets and monitor vitals continuously (RUM).
- **Best practice:** give immediate feedback, then do heavy work.

## 8. Key Takeaways

- Measure first: field data shows what users experience; lab data helps debug.
- Core Web Vitals: LCP (loading), INP (responsiveness), CLS (stability).
- Long tasks are the main JavaScript cause of poor INP.
- Break up work and yield; move heavy computation to workers.
- Instrument with User Timing and monitor continuously.

## References

- [web.dev: Web Vitals](https://web.dev/articles/vitals)
- [web.dev: Interaction to Next Paint (INP)](https://web.dev/articles/inp)
- [web.dev: Optimize long tasks](https://web.dev/articles/optimize-long-tasks)
- [GitHub: GoogleChrome/web-vitals](https://github.com/GoogleChrome/web-vitals)
- [Chrome for Developers: Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames)
- [Node.js: Performance measurement APIs](https://nodejs.org/api/perf_hooks.html)
