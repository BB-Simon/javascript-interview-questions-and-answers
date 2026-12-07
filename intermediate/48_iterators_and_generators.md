# Question 48: Iterators and Generators

## 1. Interview Question

What are the iterator and iterable protocols? How do generator functions work, and what are practical uses of `yield`, lazy sequences, and custom iterables?

## 2. Short Interview Answer

An **iterator** is an object with a **`next()`** method that returns `{ value, done }`. An **iterable** is an object with a **`[Symbol.iterator]()`** method that returns an iterator. Built-ins like arrays, strings, `Map`, `Set`, and `NodeList` are iterable, which is why they work with **`for...of`**, spread (`[...x]`), destructuring, `Array.from`, and `Promise.all`. Plain objects are **not** iterable. **Generator functions** (`function*`) make iterators easy: calling one returns a **generator object** (both an iterator and an iterable) without running the body; each `next()` runs the body until the next **`yield`**, **pausing** there and preserving local state. Generators enable **lazy evaluation** (values computed only when requested), **infinite sequences**, custom iteration for data structures, and pipelines that process large data without building intermediate arrays. `yield*` delegates to another iterable, and `return()`/`throw()` allow early termination and cleanup.

## 3. Detailed Explanation

### The protocols

```javascript
// Iterable: has [Symbol.iterator]() returning an iterator
// Iterator: has next() returning { value, done }
const iterator = [10, 20][Symbol.iterator]();
iterator.next(); // { value: 10, done: false }
iterator.next(); // { value: 20, done: false }
iterator.next(); // { value: undefined, done: true }
```

### Generator execution

```mermaid
sequenceDiagram
    autonumber
    participant C as Caller
    participant G as function* idGen()

    C->>G: const gen = idGen()
    Note over G: Body does NOT run yet (suspended at start)
    C->>G: gen.next()
    G->>G: run until yield 1
    G-->>C: { value: 1, done: false }
    Note over G: Paused, local state kept
    C->>G: gen.next()
    G->>G: resume, run until yield 2
    G-->>C: { value: 2, done: false }
    C->>G: gen.return()
    G->>G: run finally blocks (cleanup)
    G-->>C: { value: undefined, done: true }
```

**Reading the diagram:** calling a generator function only creates the generator. Each `next()` resumes execution until the next `yield`, which hands a value back and pauses. `return()` (called automatically when `for...of` exits early with `break`) finishes the generator and runs its `finally` blocks.

### What consumes iterables

| Consumer | Example |
|---|---|
| `for...of` | `for (const x of iterable)` |
| Spread | `[...iterable]`, `Math.max(...iterable)` |
| Destructuring | `const [first, second] = iterable` |
| Constructors | `new Map(entries)`, `new Set(iterable)` |
| Static methods | `Array.from(iterable)`, `Promise.all(iterable)`, `Object.fromEntries(iterable)` |

## 4. Code Examples

### Example 1: A custom iterable class

```javascript
class Range {
  constructor(start, end, step = 1) {
    Object.assign(this, { start, end, step });
  }

  *[Symbol.iterator]() {
    for (let value = this.start; value < this.end; value += this.step) {
      yield value;
    }
  }
}

const range = new Range(0, 10, 3);
console.log([...range]);              // [0, 3, 6, 9]
for (const n of range) console.log(n); // 0, 3, 6, 9 (each on its own line)
const [first, second] = range;
console.log(first, second);            // 0 3
```

**Explanation:** defining `[Symbol.iterator]` as a generator method makes the class work with every iteration consumer. Each spread or loop gets a fresh generator, so the range can be iterated repeatedly.

### Example 2: Writing an iterator by hand

```javascript
function countdown(from) {
  let current = from;
  return {
    [Symbol.iterator]() {
      return this;
    },
    next() {
      return current >= 0
        ? { value: current--, done: false }
        : { value: undefined, done: true };
    },
  };
}

console.log([...countdown(3)]); // [3, 2, 1, 0]
```

**Explanation:** this is what generators do for you. The manual version must track state and return the correct `{ value, done }` shape. It is a **one-shot** iterator: spreading it a second time yields nothing, because it returns itself.

### Example 3: Lazy, infinite sequences

```javascript
function* naturals() {
  let n = 1;
  while (true) yield n++; // infinite, but lazy
}

function* take(iterable, count) {
  if (count <= 0) return;
  for (const value of iterable) {
    yield value;
    if (--count === 0) return; // stops the source generator too
  }
}

function* filter(iterable, predicate) {
  for (const value of iterable) if (predicate(value)) yield value;
}

function* map(iterable, fn) {
  for (const value of iterable) yield fn(value);
}

const firstFiveEvenSquares = take(map(filter(naturals(), (n) => n % 2 === 0), (n) => n * n), 5);
console.log([...firstFiveEvenSquares]); // [4, 16, 36, 64, 100]
```

**Explanation:** no infinite array is created. Each value flows through the pipeline one at a time, and only as many values as needed are computed. (ES2025 Iterator Helpers add built-in `.map`, `.filter`, and `.take` methods on iterators in modern engines, e.g. Node.js 22+.)

### Example 4: Passing values into a generator

```javascript
function* conversation() {
  const name = yield "What is your name?";
  const language = yield `Hi ${name}! Favorite language?`;
  return `${name} likes ${language}`;
}

const chat = conversation();
console.log(chat.next().value);              // "What is your name?"
console.log(chat.next("Ada").value);         // "Hi Ada! Favorite language?"
console.log(chat.next("JavaScript"));        // { value: 'Ada likes JavaScript', done: true }
```

**Explanation:** the argument of `next(value)` becomes the result of the paused `yield` expression. The first `next()` starts the generator, so its argument is ignored. This two-way communication is how libraries like redux-saga and early async libraries (co) worked before `async`/`await`.

### Example 5: Cleanup with `finally` and early exit

```javascript
function* readLines(lines) {
  console.log("open resource");
  try {
    for (const line of lines) yield line;
  } finally {
    console.log("close resource"); // runs even on break
  }
}

for (const line of readLines(["a", "b", "c"])) {
  console.log(line);
  if (line === "b") break;
}
```

**Expected output**

```text
open resource
a
b
close resource
```

**Explanation:** `break` calls the generator's `return()`, which runs the `finally` block. This makes generators safe wrappers for resources like files or database cursors.

### Example 6: Common mistake: iterating an object

```javascript
const scores = { ada: 90, bob: 75 };

try {
  for (const entry of scores) console.log(entry);
} catch (error) {
  console.log(error.message); // "scores is not iterable"
}

for (const [name, score] of Object.entries(scores)) {
  console.log(`${name}: ${score}`); // "ada: 90", "bob: 75"
}
```

**Explanation:** plain objects are not iterable. Use `Object.entries`, `Object.keys`, or `Object.values`, or use a `Map`.

## 5. Real-World Use Cases

- **Custom data structures:** trees, linked lists, and graphs exposing `for...of` traversal.
- **Lazy processing:** large datasets, pagination, streams of IDs.
- **ID and test data generators.**
- **Redux-Saga:** generators describing side effects.
- **Async generators (advanced):** streaming API pages or reading files with `for await...of`.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between an iterable and an iterator?**
A: An iterable can produce an iterator (`[Symbol.iterator]()`); an iterator produces values (`next()`).

**Q: Does calling a generator function run its body?**
A: No. It returns a suspended generator; the body runs on `next()`.

**Q: What does `yield*` do?**
A: Delegates to another iterable or generator, yielding all its values.

**Q: Why are generators useful for infinite sequences?**
A: They compute values lazily, only when requested.

## 7. Common Mistakes and Best Practices

- **Mistake:** trying to iterate plain objects with `for...of`.
- **Mistake:** reusing a one-shot iterator and expecting values again.
- **Mistake:** spreading an infinite generator (hangs).
- **Best practice:** implement `[Symbol.iterator]` with a generator for custom collections.
- **Best practice:** use `try...finally` in generators that hold resources.

## 8. Key Takeaways

- Iterables have `[Symbol.iterator]`; iterators have `next()` returning `{ value, done }`.
- `for...of`, spread, and destructuring work with any iterable.
- Generators pause at `yield` and keep their state.
- Generators enable lazy and infinite sequences.
- Early exit calls `return()`, running `finally` cleanup.

## References

- [MDN: Iteration protocols](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols)
- [MDN: function*](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*)
- [MDN: Iterators and generators guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Iterators_and_generators)
- [JavaScript.info: Generators](https://javascript.info/generators)
- [TC39: Iterator Helpers proposal](https://github.com/tc39/proposal-iterator-helpers)
