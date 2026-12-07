# Question 49: Basic DOM Manipulation

## 1. Interview Question

What is the DOM? How do you select, create, update, and remove elements with JavaScript? What is the difference between `textContent`, `innerText`, and `innerHTML`?

## 2. Short Interview Answer

The **DOM (Document Object Model)** is a tree of objects that the browser builds from the HTML. Each element, attribute, and piece of text is a node that JavaScript can read and change, and changes are reflected on the page. You **select** elements with `document.querySelector` (first match) and `querySelectorAll` (all matches, as a static `NodeList`), or `getElementById`. You **create** elements with `document.createElement`, **insert** them with `append`, `prepend`, `before`, or `after`, and **remove** them with `element.remove()`. You update content with `textContent` (plain text, safe), `innerHTML` (parses HTML, an XSS risk with untrusted data), or `innerText` (rendered text that respects CSS and triggers layout). You change styles with `classList` and attributes with `setAttribute` or `dataset`.

## 3. Detailed Explanation

### The DOM tree

```mermaid
flowchart TD
    D["document"] --> H["html"]
    H --> HE["head"]
    H --> B["body"]
    HE --> T["title"]
    T --> TT(["text: 'My Shop'"])
    B --> H1["h1#title"]
    B --> UL["ul.products"]
    H1 --> H1T(["text: 'Products'"])
    UL --> LI1["li"]
    UL --> LI2["li"]
    LI1 --> L1T(["text: 'Book'"])
    LI2 --> L2T(["text: 'Pen'"])

    classDef doc fill:#fde68a,stroke:#b45309,color:#000
    classDef el fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef txt fill:#e5e7eb,stroke:#374151,color:#000
    class D doc
    class H,HE,B,T,H1,UL,LI1,LI2 el
    class TT,H1T,L1T,L2T txt
```

The tree above represents this HTML:

```html
<html>
  <head><title>My Shop</title></head>
  <body>
    <h1 id="title">Products</h1>
    <ul class="products">
      <li>Book</li>
      <li>Pen</li>
    </ul>
  </body>
</html>
```

Blue nodes are **element nodes**; gray nodes are **text nodes**. JavaScript works with these node objects.

### Selecting elements

| Method | Returns | Live? |
|---|---|---|
| `document.getElementById("id")` | Element or `null` | — |
| `document.querySelector(css)` | First matching element or `null` | — |
| `document.querySelectorAll(css)` | Static `NodeList` | No |
| `document.getElementsByClassName("c")` | Live `HTMLCollection` | Yes |

"Live" collections update automatically when the DOM changes; static ones are snapshots. `querySelector`/`querySelectorAll` accept any CSS selector and are the modern default.

### Content properties

| Property | Reads/writes | Parses HTML? | Notes |
|---|---|---|---|
| `textContent` | Raw text of all descendants | No | Fast and safe for user data |
| `innerText` | Visible, rendered text | No | Respects CSS (`display: none`), triggers layout (slower) |
| `innerHTML` | HTML markup | Yes | **XSS risk** with untrusted input |

### Modifying elements

- Classes: `el.classList.add/remove/toggle/contains("active")`.
- Attributes: `el.setAttribute("aria-expanded", "true")`, `el.getAttribute(...)`.
- Data attributes: `<div data-user-id="7">` → `el.dataset.userId` (`"7"`).
- Inline styles: `el.style.display = "none"` (prefer classes for maintainability).
- Form values: `input.value`, `checkbox.checked`.

## 4. Code Examples

### Example 1: Selecting and updating

```javascript
// HTML: <h1 id="title">Products</h1> <p class="note">Old note</p>
const title = document.querySelector("#title");
const note = document.querySelector(".note");

title.textContent = "Our Products";
note.classList.add("highlight");
note.dataset.status = "updated"; // adds data-status="updated"

console.log(title.textContent);   // "Our Products"
console.log(note.outerHTML);      // '<p class="note highlight" data-status="updated">Old note</p>'
```

**Explanation:** `querySelector` uses CSS selector syntax (`#id`, `.class`). `textContent` replaces the text. `classList.add` adds a class without affecting other classes. `dataset` maps to `data-*` attributes (camelCase in JavaScript, kebab-case in HTML).

### Example 2: Creating and inserting elements

```javascript
// HTML: <ul class="products"></ul>
const list = document.querySelector(".products");
const products = [
  { id: 1, name: "Book" },
  { id: 2, name: "Pen" },
];

const fragment = document.createDocumentFragment();

for (const product of products) {
  const item = document.createElement("li");
  item.textContent = product.name;
  item.dataset.id = String(product.id);
  fragment.append(item);
}

list.append(fragment); // one insertion into the live DOM
```

**Explanation**

- `createElement` creates an element that is not on the page yet.
- `textContent` safely sets its text (no HTML parsing).
- A `DocumentFragment` is a lightweight container. Appending items to it, then appending the fragment once, avoids touching the live page for every item, which is more efficient for large lists.
- `append` accepts multiple nodes and strings; `appendChild` is the older method that accepts a single node.

### Example 3: The `innerHTML` XSS risk

```javascript
// HTML: <div id="comment"></div>
const comment = document.querySelector("#comment");
const userInput = '<img src="x" onerror="alert(\'Hacked\')">';

// ❌ Dangerous: the browser parses the HTML and runs the onerror handler
// comment.innerHTML = userInput;

// ✅ Safe: shown as plain text
comment.textContent = userInput;
```

**Explanation:** with `innerHTML`, the attacker's `<img>` tag becomes a real element, and its `onerror` attribute runs JavaScript. This is a **cross-site scripting (XSS)** attack. `textContent` displays the input literally. Use `innerHTML` only with trusted, static markup, or sanitize untrusted HTML with a library such as DOMPurify.

### Example 4: Removing and toggling

```javascript
// HTML: <div class="banner">Sale!</div> <button id="menu-btn">Menu</button> <nav id="menu" hidden></nav>
document.querySelector(".banner")?.remove();

const menuButton = document.querySelector("#menu-btn");
const menu = document.querySelector("#menu");

menuButton.addEventListener("click", () => {
  const isHidden = menu.toggleAttribute("hidden");
  menuButton.setAttribute("aria-expanded", String(!isHidden));
});
```

**Explanation**

- `remove()` deletes the element from the DOM. `?.` avoids an error if the banner does not exist.
- `toggleAttribute("hidden")` adds or removes the `hidden` attribute and returns `true` if it is now present.
- Updating `aria-expanded` keeps the menu accessible to screen-reader users.

### Example 5: Working with `querySelectorAll`

```javascript
// HTML: several <input type="checkbox" class="task"> elements
const checkboxes = document.querySelectorAll(".task");

const completedCount = [...checkboxes].filter((box) => box.checked).length;
console.log(`${completedCount} of ${checkboxes.length} tasks completed`);

checkboxes.forEach((box) => {
  box.disabled = true;
});
```

**Explanation:** `NodeList` supports `forEach` and `for...of`, but not `map` or `filter`. Spread it into an array (or use `Array.from`) to use all array methods.

## 5. Real-World Use Cases

- **Form validation messages:** showing errors next to inputs.
- **Dynamic lists:** rendering search results, notifications, or cart items.
- **UI toggles:** menus, modals, tabs, and dark-mode classes.
- **Progressive enhancement:** adding interactivity to server-rendered pages.
- **Frameworks:** React, Vue, and Svelte perform these DOM operations for you, but understanding them helps with debugging, performance, and integrating third-party widgets.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between `querySelectorAll` and `getElementsByClassName`?**
A: `querySelectorAll` returns a static `NodeList` and accepts any CSS selector; `getElementsByClassName` returns a live `HTMLCollection` that updates as the DOM changes.

**Q: Why is `innerHTML` dangerous?**
A: It parses strings as HTML, so untrusted input can inject scripts (XSS). Use `textContent` for text.

**Q: Why should JavaScript that touches the DOM run after the page loads?**
A: Elements must exist before you can select them. Place scripts at the end of `<body>`, use the `defer` attribute, use `type="module"` (deferred by default), or wait for `DOMContentLoaded`.

**Q: What is a `DocumentFragment`?**
A: A lightweight container for building DOM nodes off-page and inserting them all at once.

## 7. Common Mistakes and Best Practices

- **Mistake:** using `innerHTML` with user input.
- **Mistake:** running scripts before the elements exist (`querySelector` returns `null`).
- **Mistake:** querying the DOM repeatedly inside loops; store references in variables.
- **Mistake:** using inline styles for everything; toggle classes instead.
- **Best practice:** batch DOM changes (fragments, building elements before inserting).
- **Best practice:** keep accessibility attributes (`aria-*`, `hidden`) in sync with visual state.

## 8. Key Takeaways

- The DOM is a tree of node objects built from HTML.
- Select with `querySelector`/`querySelectorAll`; create with `createElement`; insert with `append`; remove with `remove()`.
- `textContent` is safe; `innerHTML` can introduce XSS; `innerText` is slower because it considers layout.
- Use `classList`, `dataset`, and `setAttribute` for modifications.
- Batch DOM updates for performance.

## References

- [MDN: Introduction to the DOM](https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction)
- [MDN: Document.querySelector()](https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelector)
- [MDN: Node.textContent](https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent)
- [MDN: Element.innerHTML: Security considerations](https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML#security_considerations)
- [JavaScript.info: Modifying the document](https://javascript.info/modifying-document)
