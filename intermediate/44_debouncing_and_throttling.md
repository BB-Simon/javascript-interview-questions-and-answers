# Question 44: Debouncing and Throttling

## 1. Interview Question

What are debouncing and throttling, how do they differ, and when would you use each? Implement both.

## 2. Short Interview Answer

Both limit how often a function runs in response to frequent events. **Debouncing** delays execution until events **stop** for a given time: each new event **resets the timer**, so the function runs once after the burst ends (trailing) or once at the start (leading). Use it for search-as-you-type, auto-save, or window resize handling, where you only care about the **final** state. **Throttling** guarantees the function runs **at most once per interval** while events keep firing, producing regular updates during continuous activity. Use it for scroll position tracking, mouse movement, drag, or rate-limiting button clicks. Both are implemented with closures holding a timer (and for throttling, a timestamp). Good implementations preserve `this` and arguments, support leading/trailing options, and provide `cancel` (and often `flush`) for cleanup. For visual updates, `requestAnimationFrame` is often a better throttle.

## 3. Detailed Explanation

### Timeline comparison

```mermaid
gantt
    title Events vs executions (debounce 300ms, throttle 300ms)
    dateFormat x
    axisFormat %L ms

    section Events
    e1 :milestone, 0, 0ms
    e2 :milestone, 100, 0ms
    e3 :milestone, 200, 0ms
    e4 :milestone, 400, 0ms
    e5 :milestone, 600, 0ms

    section Debounce (trailing)
    runs once 300ms after last event :crit, d1, 900, 20ms

    section Throttle (leading + trailing)
    run at 0 :t1, 0, 20ms
    run at 300 :t2, 300, 20ms
    run at 600 :t3, 600, 20ms
```

**Reading the diagram:** five events arrive with gaps under 300 ms. The debounced function waits until 300 ms after the **last** event (at 900 ms) and runs once. The throttled function runs at regular 300 ms intervals during the burst.

### Comparison

| | Debounce | Throttle |
|---|---|---|
| Runs | After activity pauses | At most once per interval |
| During a continuous burst | Never (trailing mode) | Regularly |
| Best for | Final value matters | Progress updates matter |
| Examples | Search input, auto-save, resize end, validation | Scroll, mousemove, drag, infinite scroll checks |

## 4. Code Examples

### Example 1: Debounce implementation

```javascript
function debounce(fn, wait, { leading = false } = {}) {
  let timerId = null;
  let lastArgs;
  let lastThis;

  function debounced(...args) {
    lastArgs = args;
    lastThis = this;
    const callNow = leading && timerId === null;

    clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      if (!leading) fn.apply(lastThis, lastArgs);
    }, wait);

    if (callNow) fn.apply(this, args);
  }

  debounced.cancel = () => {
    clearTimeout(timerId);
    timerId = null;
  };

  return debounced;
}

// Simulate fast typing
const calls = [];
const search = debounce((term) => calls.push(term), 50);
search("j");
search("ja");
search("jav");
setTimeout(() => search("java"), 20);
setTimeout(() => console.log(calls), 150); // ['java']
```

**Explanation:** each call clears the previous timer and starts a new one, so only the final call (after a 50 ms pause) runs. `apply(lastThis, lastArgs)` preserves the latest `this` and arguments. The leading option runs immediately on the first call of a burst and ignores the rest.

### Example 2: Throttle implementation (leading + trailing)

```javascript
function throttle(fn, interval) {
  let lastRun = 0;
  let timerId = null;
  let pendingArgs = null;
  let pendingThis = null;

  function invoke(context, args) {
    lastRun = Date.now();
    fn.apply(context, args);
  }

  function throttled(...args) {
    const remaining = interval - (Date.now() - lastRun);

    if (remaining <= 0) {
      clearTimeout(timerId);
      timerId = null;
      invoke(this, args);                 // leading call
    } else {
      pendingArgs = args;                 // remember the latest call
      pendingThis = this;
      timerId ??= setTimeout(() => {
        timerId = null;
        invoke(pendingThis, pendingArgs); // trailing call with latest args
      }, remaining);
    }
  }

  throttled.cancel = () => {
    clearTimeout(timerId);
    timerId = null;
    lastRun = 0;
  };

  return throttled;
}

const positions = [];
const track = throttle((y) => positions.push(y), 100);
let y = 0;
const interval = setInterval(() => track((y += 10)), 10); // event every 10ms
setTimeout(() => {
  clearInterval(interval);
  setTimeout(() => console.log(positions.length <= 5, positions.at(-1)), 150);
}, 300);
// true <last y value> (about 4 calls instead of ~30)
```

**Explanation:** the first call runs immediately. Later calls within the interval are collapsed into one trailing call with the most recent arguments, so the final position is never lost. About 30 events produce around 4 executions.

### Example 3: Search box with debounce and cleanup

```javascript
// HTML: <input id="search"> <ul id="results"></ul>
const input = document.querySelector("#search");
let controller;

const runSearch = debounce(async (term) => {
  controller?.abort();
  if (term.length < 2) return;
  controller = new AbortController();
  try {
    const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
      signal: controller.signal,
    });
    renderResults(await response.json());
  } catch (error) {
    if (error.name !== "AbortError") throw error;
  }
}, 300);

input.addEventListener("input", (event) => runSearch(event.target.value.trim()));

function renderResults(items) {
  document.querySelector("#results").replaceChildren(
    ...items.map((item) => Object.assign(document.createElement("li"), { textContent: item.title }))
  );
}
```

**Explanation:** debouncing reduces requests while typing; aborting handles responses arriving out of order. `textContent` avoids XSS from result titles.

### Example 4: Throttling visual work with `requestAnimationFrame`

```javascript
function rafThrottle(fn) {
  let frameId = null;
  let lastArgs;
  return (...args) => {
    lastArgs = args;
    frameId ??= requestAnimationFrame(() => {
      frameId = null;
      fn(...lastArgs);
    });
  };
}

// const onScroll = rafThrottle(() => {
//   header.classList.toggle("compact", window.scrollY > 80);
// });
// window.addEventListener("scroll", onScroll, { passive: true });
```

**Explanation:** visual updates are useless more often than the display refreshes. `requestAnimationFrame` runs at most once per frame, right before painting.

### Example 5: Common mistake: creating a new debounced function every time

```javascript
// ❌ A new debounced function (with its own timer) is created for every event
// input.addEventListener("input", (e) => debounce(search, 300)(e.target.value));

// ✅ Create once, reuse
// const debouncedSearch = debounce(search, 300);
// input.addEventListener("input", (e) => debouncedSearch(e.target.value));
```

**Explanation:** the timer lives in the closure of each debounced function. Creating a new one per event means nothing is ever debounced. In React, create it with `useMemo`/`useRef` and cancel it on unmount.

## 5. Real-World Use Cases

- **Debounce:** search suggestions, auto-saving drafts, validating usernames, recalculating layout after resize.
- **Throttle:** scroll-based animations, infinite scroll checks, analytics for mouse movement, game input, rate-limiting expensive API calls.
- **Libraries:** Lodash `_.debounce` / `_.throttle` (with `leading`, `trailing`, `maxWait`).

## 6. Common Interview Follow-Up Questions

**Q: What is the main difference?**
A: Debounce waits for a pause and runs once; throttle runs at regular intervals during activity.

**Q: What is `maxWait` in Lodash's debounce?**
A: The maximum time the function can be delayed; it makes debounce behave like throttle during very long bursts.

**Q: How do you test debounced code?**
A: With fake timers (`vi.useFakeTimers()` / `jest.useFakeTimers()`) and advancing time.

**Q: Why preserve `this` and arguments?**
A: The wrapped function may be a method or need event data; arrow functions inside the wrapper would otherwise lose the original call context.

## 7. Common Mistakes and Best Practices

- **Mistake:** creating the debounced function inside the handler.
- **Mistake:** not cancelling pending calls on component unmount.
- **Mistake:** throttling without a trailing call, losing the final state.
- **Best practice:** choose debounce for final values, throttle for progress.
- **Best practice:** use `requestAnimationFrame` for visual updates and passive listeners for scroll.

## 8. Key Takeaways

- Debounce: run after events stop; each event resets the timer.
- Throttle: run at most once per interval.
- Both rely on closures holding timers/timestamps.
- Preserve `this`/arguments and provide `cancel`.
- Use `requestAnimationFrame` for frame-based throttling.

## References

- [MDN: Debounce (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Debounce)
- [MDN: Throttle (glossary)](https://developer.mozilla.org/en-US/docs/Glossary/Throttle)
- [JavaScript.info: Decorators and forwarding (debounce/throttle tasks)](https://javascript.info/call-apply-decorators)
- [Lodash: debounce](https://lodash.com/docs/#debounce)
- [MDN: Window.requestAnimationFrame()](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
