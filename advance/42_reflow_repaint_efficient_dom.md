# Question 42: Reflow, Repaint, and Efficient DOM Manipulation

## 1. Interview Question

What are reflow (layout) and repaint, and what triggers them? Explain layout thrashing (forced synchronous layout), how to batch DOM reads and writes, which CSS properties can be animated cheaply on the compositor, and techniques for efficient DOM updates (fragments, `content-visibility`, virtualization, `requestAnimationFrame`).

## 2. Short Interview Answer

After JavaScript changes the DOM or styles, the browser must update the screen through a pipeline: **style** recalculation → **layout** (reflow: computing geometry) → **paint** (filling pixels into layers) → **composite** (combining layers on the GPU). **Reflow** is triggered by changes to geometry (size, position, fonts, content, adding/removing elements) and can affect large parts of the page; **repaint** is triggered by visual changes that don't affect layout (color, background, visibility); **composite-only** changes (`transform`, `opacity`) skip layout and paint entirely when the element is on its own layer. Browsers normally **batch** these updates until the next frame, but **reading** a layout property (`offsetHeight`, `getBoundingClientRect`, `scrollTop`, `getComputedStyle`) after a **write** forces the browser to perform layout **synchronously** to return an accurate value. Alternating reads and writes in a loop causes **layout thrashing**: many layouts per frame. Fixes: **batch all reads, then all writes**; schedule visual writes in **`requestAnimationFrame`**; animate **`transform`/`opacity`** rather than `top`/`width`; build large DOM changes off-document (**`DocumentFragment`**, `replaceChildren`, template cloning); use **CSS containment** (`contain`, `content-visibility: auto`) to limit work; and **virtualize** long lists so only visible rows exist in the DOM.

## 3. Detailed Explanation

### The rendering pipeline and which changes trigger which steps

```mermaid
flowchart LR
    JS["JavaScript<br/>(DOM/style changes)"] --> ST["Style<br/>recalc"]
    ST --> LA["Layout<br/>(reflow)"]
    LA --> PA["Paint"]
    PA --> CO["Composite<br/>(GPU)"]

    W1["width, height, top, margin,<br/>font-size, innerHTML"] -.->|"triggers"| LA
    W2["color, background,<br/>box-shadow, visibility"] -.->|"triggers"| PA
    W3["transform, opacity<br/>(own layer)"] -.->|"triggers only"| CO

    classDef step fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef expensive fill:#fecaca,stroke:#b91c1c,color:#000
    classDef medium fill:#fde68a,stroke:#b45309,color:#000
    classDef cheap fill:#bbf7d0,stroke:#15803d,color:#000
    class JS,ST,LA,PA,CO step
    class W1 expensive
    class W2 medium
    class W3 cheap
```

**Reading the diagram:** a change enters the pipeline at the earliest step it affects and runs all later steps. Layout changes (red) are the most expensive; paint-only changes (yellow) skip layout; `transform`/`opacity` (green) can skip both and run on the compositor thread, staying smooth even when the main thread is busy.

### Layout thrashing timeline

```mermaid
sequenceDiagram
    autonumber
    participant JS as JavaScript
    participant B as Browser layout engine
    Note over JS,B: ❌ Interleaved reads and writes
    JS->>B: write: el1.style.width = ...
    JS->>B: read: el2.offsetHeight
    B-->>JS: forced synchronous layout #1
    JS->>B: write: el2.style.width = ...
    JS->>B: read: el3.offsetHeight
    B-->>JS: forced synchronous layout #2
    Note over JS,B: ✅ Batched: read all, then write all
    JS->>B: read el1, el2, el3 (one layout at most)
    JS->>B: write el1, el2, el3
    B-->>B: single layout at next frame
```

**Reading the diagram:** each read after a write invalidates the cached layout and forces a recalculation. Grouping reads before writes reduces the number of layouts from N to one.

### Properties that force layout when read

| Category | Examples |
|---|---|
| Element geometry | `offsetTop/Left/Width/Height`, `clientWidth`, `getBoundingClientRect()` |
| Scroll | `scrollTop`, `scrollHeight`, `scrollIntoView()` |
| Computed style | `getComputedStyle(el).width` (layout-dependent values) |
| Window | `innerWidth`, `innerHeight` (in some cases) |
| Focus/selection | `el.focus()`, `getSelection()`-related APIs |

## 4. Code Examples

### Example 1: Layout thrashing and the fix

```javascript
// ❌ Thrashing: read (offsetWidth) after write in every iteration
function equalizeWidthsSlow(boxes, container) {
  for (const box of boxes) {
    box.style.width = `${container.offsetWidth / 2}px`; // read forces layout after previous write
  }
}

// ✅ Read once, then write
function equalizeWidthsFast(boxes, container) {
  const half = container.offsetWidth / 2; // one read
  for (const box of boxes) box.style.width = `${half}px`; // writes only
}

// ✅ When each element needs its own measurement: read phase, then write phase
function growToContent(items) {
  const heights = items.map((item) => item.scrollHeight); // all reads
  items.forEach((item, i) => {
    item.style.height = `${heights[i]}px`;                 // all writes
  });
}
```

**Explanation:** in the slow version, each iteration's write invalidates layout, and the next iteration's read forces it to recompute. With 1,000 boxes that can mean 1,000 layouts in one frame. The fast version performs a single layout. DevTools' Performance panel flags this as "Forced reflow".

### Example 2: Building large lists efficiently

```javascript
// ❌ Appending to the live DOM one item at a time (many style/layout invalidations,
//    and innerHTML += re-parses the whole list every time)
function renderSlow(list, items) {
  for (const item of items) list.innerHTML += `<li>${item.name}</li>`; // also an XSS risk
}

// ✅ Build off-document, insert once
function renderFast(list, items) {
  const fragment = document.createDocumentFragment();
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = item.name; // safe from XSS
    fragment.append(li);
  }
  list.replaceChildren(fragment); // single DOM mutation
}

// ✅ Template cloning for complex rows
const rowTemplate = document.createElement("template");
rowTemplate.innerHTML = `<li class="row"><strong class="name"></strong> <span class="email"></span></li>`;
function renderRows(list, users) {
  const fragment = document.createDocumentFragment();
  for (const user of users) {
    const row = rowTemplate.content.firstElementChild.cloneNode(true);
    row.querySelector(".name").textContent = user.name;
    row.querySelector(".email").textContent = user.email;
    fragment.append(row);
  }
  list.replaceChildren(fragment);
}
```

**Explanation:** a `DocumentFragment` is not part of the rendered document, so building it causes no layout. `innerHTML +=` in a loop is quadratic and destroys existing nodes (and their listeners and state).

### Example 3: Animate compositor-friendly properties with `requestAnimationFrame`

```javascript
// ❌ Animating `left` triggers layout + paint every frame
// el.style.left = `${x}px`;

// ✅ Animate transform; schedule writes once per frame
function slideTo(element, targetX, durationMs = 300) {
  const start = performance.now();
  return new Promise((resolve) => {
    function frame(now) {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - progress) ** 3; // ease-out cubic
      element.style.transform = `translateX(${targetX * eased}px)`;
      if (progress < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

// Even better for simple cases: let the browser run it off the main thread
function slideWithWaapi(element, targetX) {
  return element.animate(
    [{ transform: "translateX(0)" }, { transform: `translateX(${targetX}px)` }],
    { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
  ).finished;
}
```

**Explanation:** `requestAnimationFrame` aligns updates with the display refresh. `transform` and `opacity` animations can be composited on the GPU. CSS transitions and the Web Animations API (`element.animate`) let the browser optimize further. Use `will-change: transform` sparingly to promote elements that will animate.

### Example 4: Batching reads and writes across components

```javascript
// A tiny read/write scheduler (the idea behind the fastdom library)
const reads = [];
const writes = [];
let scheduled = false;

function flush() {
  scheduled = false;
  reads.splice(0).forEach((task) => task());  // all reads first
  writes.splice(0).forEach((task) => task()); // then all writes
}
function schedule() {
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(flush);
  }
}

export const measure = (task) => (reads.push(task), schedule());
export const mutate = (task) => (writes.push(task), schedule());

// Usage: independent components no longer interleave reads and writes
function stickyHeader(header) {
  measure(() => {
    const shouldStick = window.scrollY > header.offsetTop;
    mutate(() => header.classList.toggle("is-sticky", shouldStick));
  });
}
```

**Explanation:** when many independent widgets each read and write, their combined work can thrash even if each one is written correctly. A shared scheduler orders all reads before all writes within a frame. (Writes queued from inside a read run in the same flush, because the write queue is drained after the reads.)

### Example 5: CSS containment and virtualization

```javascript
// CSS (shown as a string for completeness):
const css = `
  .card { contain: layout paint; }                 /* changes inside don't affect outside layout */
  .feed-item {
    content-visibility: auto;                       /* skip rendering off-screen items */
    contain-intrinsic-size: auto 320px;             /* placeholder size to keep scrollbars stable */
  }
`;

// Minimal list virtualization: only render rows in (or near) the viewport
function virtualize({ container, rowHeight, total, renderRow, overscan = 5 }) {
  const spacer = document.createElement("div");
  spacer.style.height = `${total * rowHeight}px`;
  spacer.style.position = "relative";
  container.replaceChildren(spacer);

  function update() {
    const first = Math.max(0, Math.floor(container.scrollTop / rowHeight) - overscan);
    const visibleCount = Math.ceil(container.clientHeight / rowHeight) + overscan * 2;
    const last = Math.min(total, first + visibleCount);
    const fragment = document.createDocumentFragment();
    for (let i = first; i < last; i++) {
      const row = renderRow(i);
      row.style.position = "absolute";
      row.style.transform = `translateY(${i * rowHeight}px)`;
      fragment.append(row);
    }
    spacer.replaceChildren(fragment);
  }

  container.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
  update();
}
```

**Explanation:** `content-visibility: auto` lets the browser skip layout and paint for off-screen content with a single CSS rule. For very long lists (10,000+ rows), virtualization keeps the DOM small; production libraries (TanStack Virtual, react-window) also handle variable heights, recycling, and accessibility.

## 5. Real-World Use Cases

- **Infinite feeds and data grids:** virtualization and `content-visibility`.
- **Animations and transitions:** `transform`/`opacity`, WAAPI, CSS transitions.
- **Responsive components:** `ResizeObserver` instead of polling `offsetWidth`.
- **Sticky headers, tooltips, popovers:** batched measurements, often in rAF.
- **Frameworks:** React/Vue batch DOM writes; understanding thrashing still matters in effects (`useLayoutEffect` reading layout).

## 6. Common Interview Follow-Up Questions

**Q: What's the difference between reflow and repaint?**
A: Reflow recalculates geometry (and usually leads to repaint); repaint redraws pixels without geometry changes.

**Q: Why are `transform` and `opacity` cheap?**
A: They can be applied by the compositor to an existing layer without layout or paint.

**Q: What is forced synchronous layout?**
A: Reading a layout-dependent property after a DOM write forces the browser to compute layout immediately instead of at the next frame.

**Q: How do you find layout thrashing?**
A: Chrome DevTools Performance panel: purple "Layout" blocks with "Forced reflow" warnings and the JavaScript call stack that triggered them.

## 7. Common Mistakes and Best Practices

- **Mistake:** interleaving DOM reads and writes in loops.
- **Mistake:** animating `top`/`left`/`width`/`height`.
- **Mistake:** `innerHTML +=` in loops.
- **Mistake:** overusing `will-change` (each layer costs GPU memory).
- **Best practice:** read first, write later; write inside `requestAnimationFrame`.
- **Best practice:** use observers (`ResizeObserver`, `IntersectionObserver`) instead of polling layout.

## 8. Key Takeaways

- Rendering runs style → layout → paint → composite; changes enter at different steps.
- Reading layout after writing forces synchronous layout; repeated, it thrashes.
- Batch reads before writes and schedule writes with `requestAnimationFrame`.
- Animate `transform` and `opacity` for smooth, compositor-driven motion.
- Use fragments, containment, `content-visibility`, and virtualization for large DOMs.

## References

- [web.dev: Avoid large, complex layouts and layout thrashing](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing)
- [web.dev: Rendering performance](https://web.dev/articles/rendering-performance)
- [web.dev: content-visibility](https://web.dev/articles/content-visibility)
- [Paul Irish: What forces layout/reflow](https://gist.github.com/paulirish/5d52fb081b3570c81e3a)
- [MDN: CSS containment](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment)
