# Question 50: Events and Event Listeners

## 1. Interview Question

How do events work in the browser? How do you add and remove event listeners, what is the event object, and why is `addEventListener` preferred over inline handlers like `onclick`?

## 2. Short Interview Answer

Events are signals that something happened: a click, a key press, a form submission, a page load, and so on. You respond to them by registering a **listener** (a callback function) with `element.addEventListener(type, handler, options)`. When the event fires, the browser calls the handler with an **event object** containing details such as `type`, `target` (the element where the event started), `currentTarget` (the element the listener is attached to), `key` for keyboard events, and methods like `preventDefault()`. `addEventListener` is preferred because it supports multiple listeners for the same event, options such as `once` and `passive`, and keeps JavaScript separate from HTML. To remove a listener with `removeEventListener`, you must pass the **same function reference**, or use an `AbortController` signal.

## 3. Detailed Explanation

### Common event types

| Category | Events |
|---|---|
| Mouse/pointer | `click`, `dblclick`, `pointerdown`, `pointerup`, `pointermove`, `mouseenter` |
| Keyboard | `keydown`, `keyup` |
| Form | `submit`, `input`, `change`, `focus`, `blur` |
| Document/window | `DOMContentLoaded`, `load`, `resize`, `scroll` |

### Ways to attach handlers

| Method | Multiple handlers? | Options? | Recommended? |
|---|---|---|---|
| Inline HTML: `<button onclick="save()">` | No | No | ❌ Mixes HTML and JS; needs global functions; blocked by strict Content Security Policies |
| DOM property: `button.onclick = save` | No (replaces the previous one) | No | Rarely |
| `button.addEventListener("click", save)` | Yes | Yes | ✅ |

### Listener options

```javascript
element.addEventListener("click", handler, {
  once: true,      // remove automatically after the first call
  passive: true,   // promise not to call preventDefault (improves scroll performance)
  capture: false,  // listen during the capture phase (intermediate topic)
  signal,          // AbortSignal: remove the listener when aborted
});
```

### The event object

| Property/method | Meaning |
|---|---|
| `event.type` | Event name, for example `"click"` |
| `event.target` | Element where the event originated (may be a child) |
| `event.currentTarget` | Element the listener is attached to |
| `event.preventDefault()` | Stop the browser's default action (submitting a form, following a link) |
| `event.key` | Key pressed (keyboard events), for example `"Enter"` |
| `event.clientX`, `clientY` | Pointer position |

### Event flow (preview)

When you click an element inside other elements, the event **propagates**: it travels down from the window to the target (capture phase) and back up (bubble phase). Listeners on parent elements also receive the event during bubbling. This makes **event delegation** possible. Propagation, delegation, and `stopPropagation` are covered at the intermediate level.

## 4. Code Examples

### Example 1: Basic click listener

```javascript
// HTML: <button id="like-btn">Like (0)</button>
const likeButton = document.querySelector("#like-btn");
let likes = 0;

function handleLike(event) {
  likes += 1;
  event.currentTarget.textContent = `Like (${likes})`;
}

likeButton.addEventListener("click", handleLike);
```

**Explanation:** each click calls `handleLike` with an event object. `event.currentTarget` is the button the listener is attached to. Note that we pass `handleLike`, not `handleLike()`.

### Example 2: Form submission with `preventDefault`

```javascript
// HTML:
// <form id="signup">
//   <input name="email" type="email" required>
//   <button type="submit">Sign up</button>
// </form>
// <p id="message"></p>
const form = document.querySelector("#signup");
const message = document.querySelector("#message");

form.addEventListener("submit", (event) => {
  event.preventDefault(); // stop the full page reload
  const formData = new FormData(form);
  const email = formData.get("email").trim();

  message.textContent = `Thanks! We'll contact ${email}.`;
  form.reset();
});
```

**Explanation**

- By default, submitting a form navigates to a new page. `preventDefault()` stops that so JavaScript can handle the data (for example, send it with `fetch`).
- Listening to `submit` on the form (rather than `click` on the button) also handles submission with the Enter key.
- `FormData` reads all named inputs.
- `textContent` is used to safely display user input.

### Example 3: Keyboard events

```javascript
// HTML: <input id="search" placeholder="Search...">
const searchInput = document.querySelector("#search");

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    console.log("Search for:", searchInput.value);
  }
  if (event.key === "Escape") {
    searchInput.value = "";
  }
});
```

**Explanation:** `event.key` gives a readable key name. Avoid the deprecated `keyCode` property. Use `input` events (not `keydown`) to react to every change of the text, including paste and autocomplete.

### Example 4: Removing listeners correctly

```javascript
// HTML: <button id="track">Track</button>
const button = document.querySelector("#track");

// ❌ Does not work: two different anonymous functions
button.addEventListener("click", () => console.log("clicked"));
button.removeEventListener("click", () => console.log("clicked")); // no effect

// ✅ Works: same function reference
function track() {
  console.log("tracked");
}
button.addEventListener("click", track);
button.removeEventListener("click", track);

// ✅ Modern: AbortController removes many listeners at once
const controller = new AbortController();
window.addEventListener("resize", () => console.log("resized"), { signal: controller.signal });
window.addEventListener("scroll", () => console.log("scrolled"), { signal: controller.signal });
controller.abort(); // both listeners removed

// ✅ Run only once
button.addEventListener("click", () => console.log("first click only"), { once: true });
```

**Explanation:** `removeEventListener` compares function references. Two identical-looking arrow functions are different objects. Keeping a reference, using `{ once: true }`, or using an `AbortController` signal are the reliable options.

### Example 5: Waiting for the DOM

```javascript
document.addEventListener("DOMContentLoaded", () => {
  const app = document.querySelector("#app");
  app.textContent = "Ready!";
});
```

**Explanation:** `DOMContentLoaded` fires when the HTML has been parsed, before images and stylesheets finish loading. It guarantees elements exist before you select them. Alternatives: put scripts at the end of `<body>`, or use `<script defer>` or `<script type="module">`.

## 5. Real-World Use Cases

- **Forms:** validation on `input`/`blur`, custom submission with `fetch`.
- **Keyboard shortcuts:** `Ctrl+K` to open search, `Escape` to close modals.
- **Infinite scroll and analytics:** scroll and visibility events (often with throttling or `IntersectionObserver`).
- **Cleanup in single-page apps:** removing listeners when components unmount (React's `useEffect` cleanup) to prevent memory leaks.
- **Accessibility:** handling both click and keyboard interactions for custom widgets.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between `event.target` and `event.currentTarget`?**
A: `target` is the element where the event started (for example, an `<span>` inside a button); `currentTarget` is the element whose listener is currently running.

**Q: Why doesn't `removeEventListener` work with an arrow function written inline?**
A: Each arrow function expression creates a new function object, so the reference does not match the one that was added.

**Q: What does `{ passive: true }` do?**
A: It tells the browser the listener will not call `preventDefault`, so scrolling can begin immediately without waiting for the handler. This improves performance for `touchstart`, `touchmove`, and `wheel` listeners.

**Q: What is the difference between `input` and `change` events?**
A: `input` fires on every change of an input's value; `change` fires when the value is committed (for text inputs, usually when the element loses focus).

## 7. Common Mistakes and Best Practices

- **Mistake:** calling the handler instead of passing it (`addEventListener("click", save())`).
- **Mistake:** forgetting `preventDefault` on form submissions handled with JavaScript.
- **Mistake:** never removing listeners on long-lived objects (`window`, `document`) in single-page apps, causing memory leaks.
- **Mistake:** relying on `click` for keyboard-only users on non-button elements; use real `<button>` elements.
- **Best practice:** use `addEventListener` with named functions or an `AbortController`.
- **Best practice:** use `event.currentTarget` instead of `this` in handlers.

## 8. Key Takeaways

- Events signal user and browser actions; listeners respond to them.
- Use `addEventListener`; it supports multiple listeners and options (`once`, `passive`, `signal`).
- The event object provides `type`, `target`, `currentTarget`, `key`, and `preventDefault()`.
- Remove listeners with the same function reference or an `AbortController`.
- Events propagate through the DOM (capture and bubble), which is covered next at the intermediate level.

## References

- [MDN: Introduction to events](https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Building_blocks/Events)
- [MDN: EventTarget.addEventListener()](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)
- [MDN: Event.preventDefault()](https://developer.mozilla.org/en-US/docs/Web/API/Event/preventDefault)
- [JavaScript.info: Introduction to browser events](https://javascript.info/introduction-browser-events)
