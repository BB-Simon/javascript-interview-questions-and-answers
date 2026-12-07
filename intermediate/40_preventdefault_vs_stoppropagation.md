# Question 40: `preventDefault()` vs `stopPropagation()`

## 1. Interview Question

What is the difference between `event.preventDefault()`, `event.stopPropagation()`, and `event.stopImmediatePropagation()`? What does `return false` do in an event handler?

## 2. Short Interview Answer

They control two **independent** things. **`preventDefault()`** cancels the **browser's default action** for the event (following a link, submitting a form, checking a checkbox, scrolling on a wheel event), but the event **still propagates** to other listeners. **`stopPropagation()`** stops the event from **traveling further** through the DOM (to ancestors when bubbling, or to descendants when capturing), but the **default action still happens**, and other listeners on the **same element** still run. **`stopImmediatePropagation()`** stops propagation **and** prevents the remaining listeners on the same element from running. In `addEventListener` handlers, **`return false` does nothing**; it only prevents the default in inline `onclick="return false"` style handlers (and in jQuery, it did both `preventDefault` and `stopPropagation`). `preventDefault` has no effect on non-cancelable events or in listeners registered with `{ passive: true }`.

## 3. Detailed Explanation

### Comparison

| Method | Stops default action | Stops propagation to other elements | Stops other listeners on same element |
|---|---|---|---|
| `preventDefault()` | ✅ | ❌ | ❌ |
| `stopPropagation()` | ❌ | ✅ | ❌ |
| `stopImmediatePropagation()` | ❌ | ✅ | ✅ |
| `return false` (addEventListener) | ❌ | ❌ | ❌ |
| `return false` (inline `on*` attribute / property) | ✅ | ❌ | ❌ |

### Visual

```mermaid
flowchart LR
    E(["click on &lt;a href&gt;"]) --> H["Handlers on the link"]
    H --> PD{"preventDefault()?"}
    PD -->|"yes"| NoNav["No navigation"]
    PD -->|"no"| Nav["Browser navigates"]
    H --> SP{"stopPropagation()?"}
    SP -->|"yes"| Stop["Ancestors' handlers do NOT run"]
    SP -->|"no"| Bubble["Event bubbles to ancestors"]

    classDef ev fill:#fde68a,stroke:#b45309,color:#000
    classDef q fill:#e9d5ff,stroke:#7e22ce,color:#000
    classDef res fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class E,H ev
    class PD,SP q
    class NoNav,Nav,Stop,Bubble res
```

**Reading the diagram:** the two decisions are independent branches. You can stop one, the other, or both.

### Checking for prevention

`event.defaultPrevented` is `true` if any listener called `preventDefault()`. `event.cancelable` tells you whether the default can be prevented at all.

## 4. Code Examples

### Example 1: Handling a form submission in JavaScript

```javascript
// HTML: <form id="signup"><input name="email" required><button>Sign up</button></form>
const form = document.querySelector("#signup");

form.addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the full-page navigation/reload

  const data = Object.fromEntries(new FormData(form));
  const response = await fetch("/api/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  form.dataset.status = response.ok ? "success" : "error";
});
```

**Explanation:** `preventDefault()` cancels the native form submission so JavaScript can send the data. Listen for `submit` on the form (not `click` on the button) so pressing Enter is also handled. Call `preventDefault` before any `await`: after the first `await`, the event has already finished dispatching.

### Example 2: `stopPropagation` does not prevent the default

```javascript
// HTML: <div id="card"><a id="link" href="/details">Details</a></div>
const card = document.querySelector("#card");
const link = document.querySelector("#link");

card.addEventListener("click", () => console.log("card clicked (opens preview)"));

link.addEventListener("click", (event) => {
  event.stopPropagation();       // card handler will NOT run
  console.log("link clicked");   // browser still navigates to /details
});
```

**Explanation:** stopping propagation keeps the card's preview from opening, but the link still navigates. To stop navigation as well, add `event.preventDefault()`.

### Example 3: `stopImmediatePropagation`

```javascript
const button = document.createElement("button");
const calls = [];

button.addEventListener("click", (event) => {
  calls.push("guard");
  if (button.dataset.locked === "true") event.stopImmediatePropagation();
});
button.addEventListener("click", () => calls.push("main handler"));

button.dataset.locked = "true";
button.click();
console.log(calls); // ['guard']

button.dataset.locked = "false";
button.click();
console.log(calls); // ['guard', 'guard', 'main handler']
```

**Explanation:** listeners on the same element run in registration order. `stopImmediatePropagation` in the first one skips the rest, which is useful for guards, but it creates hidden coupling between listeners.

### Example 4: The `return false` trap

```javascript
const link = document.createElement("a");
link.href = "#section";

link.addEventListener("click", () => {
  return false; // ❌ ignored: does NOT prevent navigation
});

link.addEventListener("click", (event) => {
  event.preventDefault(); // ✅ correct
});

link.onclick = () => false; // works only for on* properties/attributes (legacy style)
```

**Explanation:** `return false` is only meaningful for `onclick`-style handlers. Habits from jQuery, where it did both actions, cause bugs in vanilla code.

### Example 5: Why `stopPropagation` can break other code

```javascript
// A dropdown closes when the user clicks anywhere on the page:
document.addEventListener("click", (event) => {
  const dropdown = document.querySelector(".dropdown.open");
  if (dropdown && !dropdown.contains(event.target)) dropdown.classList.remove("open");
});

// Somewhere else, a widget calls stopPropagation:
// widget.addEventListener("click", (e) => e.stopPropagation());
// → clicking the widget never reaches document, so the dropdown stays open,
//   and analytics listeners on document never see those clicks either.
```

**Explanation:** stopping propagation affects code you did not write (delegated handlers, analytics, "click outside" logic). Prefer checking `event.target` or `event.defaultPrevented` in the outer handler instead of stopping propagation.

### Example 6: Passive listeners cannot prevent default

```javascript
window.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault(); // ignored: browser logs a warning
  },
  { passive: true }
);
```

**Explanation:** passive listeners tell the browser it can start scrolling without waiting for JavaScript. If you truly need to block scrolling (custom zoom), register with `{ passive: false }` and accept the performance cost.

## 5. Real-World Use Cases

- **`preventDefault`:** SPA link routing, custom form submission, custom keyboard shortcuts, drag-and-drop (`dragover`), custom context menus.
- **`stopPropagation`:** nested clickable elements (a button inside a clickable card), modals where inside clicks should not trigger the backdrop handler.
- **`stopImmediatePropagation`:** guards that disable other handlers (rarely needed).

## 6. Common Interview Follow-Up Questions

**Q: Does `preventDefault` stop bubbling?**
A: No.

**Q: Does `stopPropagation` stop other listeners on the same element?**
A: No. Use `stopImmediatePropagation` for that.

**Q: How can a parent know a child prevented the default?**
A: Check `event.defaultPrevented`.

**Q: Can every event be prevented?**
A: No. Only cancelable events (`event.cancelable === true`).

## 7. Common Mistakes and Best Practices

- **Mistake:** using `return false` in `addEventListener` handlers.
- **Mistake:** overusing `stopPropagation`, breaking delegation and analytics.
- **Mistake:** calling `preventDefault` after an `await`.
- **Mistake:** calling `preventDefault` in passive listeners.
- **Best practice:** use `preventDefault` for default actions; avoid `stopPropagation` unless necessary.
- **Best practice:** listen for `submit`, not button clicks, when handling forms.

## 8. Key Takeaways

- `preventDefault` stops the browser's action; propagation continues.
- `stopPropagation` stops propagation; the default action still happens.
- `stopImmediatePropagation` also skips remaining listeners on the same element.
- `return false` does nothing in `addEventListener` handlers.
- Stopping propagation can silently break other code.

## References

- [MDN: Event.preventDefault()](https://developer.mozilla.org/en-US/docs/Web/API/Event/preventDefault)
- [MDN: Event.stopPropagation()](https://developer.mozilla.org/en-US/docs/Web/API/Event/stopPropagation)
- [MDN: Event.stopImmediatePropagation()](https://developer.mozilla.org/en-US/docs/Web/API/Event/stopImmediatePropagation)
- [CSS-Tricks: The Dangers of Stopping Event Propagation](https://css-tricks.com/dangers-stopping-event-propagation/)
- [JavaScript.info: Browser default actions](https://javascript.info/default-browser-action)
