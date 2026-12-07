# Question 39: Event Delegation

## 1. Interview Question

What is event delegation, how does it work, and why is it useful? Implement a delegated click handler for a dynamic list.

## 2. Short Interview Answer

Event delegation is attaching **one listener to a common ancestor** instead of one listener per child element. Because most events **bubble**, a click on any child reaches the ancestor, and the handler uses **`event.target`** (usually with **`closest(selector)`**) to determine which child was clicked and act accordingly. Benefits: (1) **fewer listeners**, saving memory for large lists; (2) **works for elements added later**, with no need to attach listeners when rendering new items; (3) **simpler cleanup**, since only one listener needs removing. Things to watch: the clicked element may be a nested child (icon, `<span>`), so use `closest`; check that the matched element is **inside** the container; and delegation does not work directly for non-bubbling events like `focus` (use `focusin`).

## 3. Detailed Explanation

### How delegation works

```mermaid
flowchart BT
    I["&lt;i class='icon'&gt;<br/>event.target"] --> BTN["&lt;button data-action='delete'&gt;<br/>found via target.closest('[data-action]')"]
    BTN --> LI["&lt;li data-id='42'&gt;"]
    LI --> UL["&lt;ul id='todo-list'&gt;<br/>ONE listener here"]

    classDef tgt fill:#fde68a,stroke:#b45309,color:#000
    classDef match fill:#bbf7d0,stroke:#15803d,color:#000
    classDef mid fill:#e5e7eb,stroke:#374151,color:#000
    classDef host fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class I tgt
    class BTN match
    class LI mid
    class UL host
```

**Reading the diagram:** the click starts on the icon (yellow) and bubbles up to the `<ul>` (blue), where the single listener runs. The handler walks up from the target with `closest` to find the meaningful element (green) and reads its data attributes.

### Per-item listeners vs delegation

| | Listener per item | Delegation |
|---|---|---|
| Number of listeners | N | 1 |
| New items | Must attach listeners | Work automatically |
| Removing items | Must remove listeners (or rely on GC) | Nothing to do |
| Code location | Spread across render code | One central handler |
| Non-bubbling events | Works | Needs bubbling alternatives |

## 4. Code Examples

### Example 1: Delegated actions on a dynamic list

```javascript
// HTML: <ul id="todo-list"></ul>
const list = document.querySelector("#todo-list");
const todos = new Map([[1, "Write tests"], [2, "Ship"]]);

function render() {
  list.innerHTML = [...todos]
    .map(([id, title]) => `
      <li data-id="${id}">
        <span class="title"></span>
        <button data-action="complete"><i class="icon-check"></i></button>
        <button data-action="delete">Delete</button>
      </li>`)
    .join("");
  // Set text safely (avoid injecting user text as HTML)
  list.querySelectorAll("li").forEach((li) => {
    li.querySelector(".title").textContent = todos.get(Number(li.dataset.id));
  });
}

const actions = {
  complete: (id, item) => item.classList.toggle("done"),
  delete: (id) => { todos.delete(id); render(); },
};

list.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || !list.contains(button)) return;   // click was not on an action

  const item = button.closest("li");
  const id = Number(item.dataset.id);
  actions[button.dataset.action]?.(id, item);
});

render();
todos.set(3, "Celebrate");
render(); // new items work without attaching new listeners
```

**Explanation:** one listener handles all buttons, including ones rendered later. `closest("[data-action]")` handles clicks on the icon inside the button. The action map avoids a growing `if/else` chain. Note the use of `textContent` for user data to avoid XSS.

### Example 2: The `event.target` mistake

```javascript
// ❌ Breaks when the click lands on a child element
list.addEventListener("click", (event) => {
  if (event.target.dataset.action === "delete") {
    // never true when the user clicks an <i> icon inside the button
  }
});

// ✅ Walk up to the element you care about
list.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action='delete']");
  if (button) {
    // handle delete
  }
});
```

**Explanation:** `event.target` is the innermost element clicked. Always normalize it with `closest`.

### Example 3: A reusable `delegate` helper

```javascript
function delegate(container, eventType, selector, handler, options) {
  const listener = (event) => {
    const match = event.target.closest(selector);
    if (match && container.contains(match)) {
      handler.call(match, event, match);
    }
  };
  container.addEventListener(eventType, listener, options);
  return () => container.removeEventListener(eventType, listener, options);
}

// Usage
// const off = delegate(document.querySelector("#table"), "click", "tr[data-id]", (event, row) => {
//   console.log("row clicked:", row.dataset.id);
// });
// off(); // cleanup
```

**Explanation:** the helper encapsulates the `closest` + `contains` pattern and returns an unsubscribe function. jQuery's `.on(event, selector, handler)` worked the same way.

### Example 4: Delegating input events in a form

```javascript
// HTML: <form id="settings"><input name="volume" type="range"><input name="name"></form>
const form = document.querySelector("#settings");
const values = {};

form.addEventListener("input", (event) => {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.name) {
    values[field.name] = field.type === "range" ? Number(field.value) : field.value;
  }
});
```

**Explanation:** `input` events bubble, so one listener tracks every field, including fields added dynamically.

## 5. Real-World Use Cases

- **Large tables and lists:** thousands of rows with a single click listener.
- **Dynamic content:** chat messages, infinite scroll, search results.
- **Menus and toolbars:** `data-action` buttons handled centrally.
- **Frameworks:** React attaches its event listeners at the root container and dispatches internally, which is delegation at framework level.

## 6. Common Interview Follow-Up Questions

**Q: Why does event delegation work?**
A: Because events bubble from the target up through its ancestors.

**Q: What is a downside of delegation?**
A: The handler must filter targets; it does not work directly for non-bubbling events; and `stopPropagation` in a child handler can prevent the delegated handler from running.

**Q: Why use `closest` instead of `event.target`?**
A: The target may be a nested element inside the one you care about.

**Q: Should you delegate everything to `document`?**
A: No. Delegate to the nearest stable container; listening on `document` for everything makes handlers run for unrelated clicks and makes code harder to follow.

## 7. Common Mistakes and Best Practices

- **Mistake:** checking `event.target` directly.
- **Mistake:** forgetting to verify the match is inside the container.
- **Mistake:** delegating non-bubbling events like `focus`.
- **Best practice:** use `data-*` attributes to identify actions and IDs.
- **Best practice:** delegate to the closest stable ancestor.

## 8. Key Takeaways

- Delegation = one listener on an ancestor, relying on bubbling.
- Use `event.target.closest(selector)` to find the relevant element.
- Handles dynamically added elements automatically.
- Saves memory and simplifies cleanup.
- Use bubbling event alternatives for focus-related events.

## References

- [MDN: Event delegation](https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Building_blocks/Event_bubbling#event_delegation)
- [MDN: Element.closest()](https://developer.mozilla.org/en-US/docs/Web/API/Element/closest)
- [JavaScript.info: Event delegation](https://javascript.info/event-delegation)
