# Question 38: Event Propagation: Bubbling and Capturing

## 1. Interview Question

How do DOM events propagate? Explain the capturing, target, and bubbling phases, how to listen in each phase, and the difference between `event.target` and `event.currentTarget`.

## 2. Short Interview Answer

When an event happens on an element, it travels through the DOM in **three phases**: (1) **capturing**, from `window` down through ancestors to the target's parent; (2) **target**, at the element where the event occurred; (3) **bubbling**, from the target back up through its ancestors to `window`. By default, `addEventListener` registers listeners for the **bubbling** phase; pass `{ capture: true }` (or `true`) to listen during capturing. **`event.target`** is the element where the event originated (for example, the `<span>` inside a button that was clicked), while **`event.currentTarget`** is the element whose listener is currently running. Most events bubble, but some do not, such as `focus`, `blur`, `mouseenter`, `mouseleave`, `load`, and `scroll` on elements (use `focusin`/`focusout` for bubbling focus events). Propagation is what makes **event delegation** possible, and it can be stopped with `stopPropagation()`.

## 3. Detailed Explanation

### The three phases

```mermaid
flowchart TB
    W["window"] -->|"1 capture"| D["document"]
    D -->|"1 capture"| B["body"]
    B -->|"1 capture"| U["ul#list"]
    U -->|"2 target phase"| L["li (clicked = event.target)"]
    L -.->|"3 bubble"| U2["ul#list"]
    U2 -.->|"3 bubble"| B2["body"]
    B2 -.->|"3 bubble"| D2["document"]
    D2 -.->|"3 bubble"| W2["window"]

    classDef cap fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef tgt fill:#fde68a,stroke:#b45309,color:#000
    classDef bub fill:#bbf7d0,stroke:#15803d,color:#000
    class W,D,B,U cap
    class L tgt
    class U2,B2,D2,W2 bub
```

**Reading the diagram:** the event first travels down (blue, capture listeners run), reaches the target (yellow), then travels back up (green, bubble listeners run). The same ancestor elements are visited twice: once in each direction.

### `addEventListener` options

| Option | Meaning |
|---|---|
| `capture: true` | Run during the capture phase |
| `once: true` | Remove automatically after the first call |
| `passive: true` | Promise not to call `preventDefault` (improves scroll performance) |
| `signal` | Remove the listener when an `AbortSignal` aborts |

### Useful event properties

| Property | Meaning |
|---|---|
| `event.target` | Element where the event originated |
| `event.currentTarget` | Element whose listener is running (`this` in a normal function listener) |
| `event.eventPhase` | 1 = capturing, 2 = at target, 3 = bubbling |
| `event.bubbles` | Whether this event type bubbles |
| `event.composedPath()` | Array of nodes the event travels through |

### Non-bubbling events

`focus`, `blur`, `mouseenter`, `mouseleave`, `load`, `unload`, and element `scroll` do not bubble. They can still be caught in the **capture** phase on an ancestor, or replaced by bubbling equivalents (`focusin`, `focusout`, `mouseover`, `mouseout`).

## 4. Code Examples

### Example 1: Observing the order of listeners

```javascript
// HTML: <div id="outer"><button id="inner"><span>Click</span></button></div>
const outer = document.querySelector("#outer");
const inner = document.querySelector("#inner");
const log = [];

outer.addEventListener("click", () => log.push("outer capture"), { capture: true });
outer.addEventListener("click", () => log.push("outer bubble"));
inner.addEventListener("click", () => log.push("inner bubble"));
inner.addEventListener("click", () => log.push("inner capture"), { capture: true });

inner.querySelector("span").click();
console.log(log);
// ['outer capture', 'inner capture', 'inner bubble', 'outer bubble']
```

**Explanation:** the click starts on the `<span>`. Capture listeners run top-down (outer, then inner), then bubble listeners run bottom-up (inner, then outer). Since the `<span>` is the actual target, `inner`'s listeners run during the capture and bubble phases as an ancestor.

### Example 2: `target` vs `currentTarget`

```javascript
// HTML: <button id="save"><svg class="icon"></svg> Save</button>
const button = document.querySelector("#save");

button.addEventListener("click", (event) => {
  console.log(event.target.tagName);        // "svg" if the icon was clicked
  console.log(event.currentTarget.id);      // "save" (always the button)
});
```

**Explanation:** reading data from `event.target` is a common bug: if the user clicks the icon, `target` is the `<svg>`, not the button. Use `currentTarget` for the element you attached the listener to, or `event.target.closest("button")` in delegation.

### Example 3: Common mistake: removing a listener with a different function

```javascript
const handler = () => console.log("clicked");
const box = document.createElement("div");

box.addEventListener("click", handler, { capture: true });
box.removeEventListener("click", handler);                  // ❌ does nothing: capture flag differs
box.removeEventListener("click", handler, { capture: true }); // ✅ removed

box.addEventListener("click", () => console.log("anonymous"));
// ❌ cannot be removed later: no reference to the function
```

**Explanation:** removal requires the same function reference **and** the same `capture` value. Anonymous functions cannot be removed.

### Example 4: Best practice: cleanup with `AbortController`

```javascript
function attachTooltip(element) {
  const controller = new AbortController();
  const { signal } = controller;

  element.addEventListener("mouseenter", () => element.classList.add("show-tip"), { signal });
  element.addEventListener("mouseleave", () => element.classList.remove("show-tip"), { signal });
  window.addEventListener("scroll", () => element.classList.remove("show-tip"), { signal, passive: true });

  return () => controller.abort(); // removes all three listeners at once
}

// const detach = attachTooltip(document.querySelector("#help"));
// detach(); // when the component is destroyed
```

**Explanation:** one `abort()` removes every listener registered with that signal, even anonymous ones. This prevents memory leaks in single-page applications.

### Example 5: Catching non-bubbling events

```javascript
const form = document.createElement("form");
form.innerHTML = `<input name="email"><input name="name">`;
document.body.append(form);

// focus does not bubble, but focusin does
form.addEventListener("focusin", (event) => {
  event.target.classList.add("active");
});
form.addEventListener("focusout", (event) => {
  event.target.classList.remove("active");
});

form.elements.email.focus();
console.log(form.elements.email.classList.contains("active")); // true (in a focused document)
```

**Explanation:** one listener on the form handles focus for every input because `focusin`/`focusout` bubble. Alternatively, `form.addEventListener("focus", fn, { capture: true })` also works.

## 5. Real-World Use Cases

- **Event delegation:** one listener on a list handles clicks on all items.
- **Capture-phase handlers:** analytics or "click outside to close" logic that must run before inner handlers.
- **Modals and dropdowns:** detecting clicks outside an element with `!element.contains(event.target)`.
- **Form UX:** highlighting the active field with `focusin`.

## 6. Common Interview Follow-Up Questions

**Q: What is the default phase for `addEventListener`?**
A: Bubbling.

**Q: Do all events bubble?**
A: No. `focus`, `blur`, `mouseenter`, `mouseleave`, and some others do not. Check `event.bubbles`.

**Q: What is `this` inside an event listener?**
A: In a regular function listener, `this` is `event.currentTarget`. In an arrow function, it is inherited from the surrounding scope.

**Q: Do custom events bubble?**
A: Only if created with `new CustomEvent("name", { bubbles: true })`.

## 7. Common Mistakes and Best Practices

- **Mistake:** using `event.target` when `currentTarget` was intended.
- **Mistake:** mismatched `capture` flags in `removeEventListener`.
- **Mistake:** expecting `focus` or `mouseenter` to bubble.
- **Best practice:** use `AbortController` signals for listener cleanup.
- **Best practice:** use `{ passive: true }` for scroll and touch listeners that never call `preventDefault`.

## 8. Key Takeaways

- Events travel down (capture), hit the target, then travel up (bubble).
- Listeners default to bubbling; `{ capture: true }` listens on the way down.
- `target` = origin; `currentTarget` = element whose listener runs.
- Some events do not bubble; use `focusin`/`focusout` or capture.
- Propagation enables event delegation.

## References

- [MDN: Event bubbling](https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Building_blocks/Event_bubbling)
- [MDN: EventTarget.addEventListener()](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)
- [MDN: Event.currentTarget](https://developer.mozilla.org/en-US/docs/Web/API/Event/currentTarget)
- [JavaScript.info: Bubbling and capturing](https://javascript.info/bubbling-and-capturing)
