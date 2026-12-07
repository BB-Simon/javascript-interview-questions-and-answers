# Question 28: Functors, Monads, `Maybe`, and `Either`

## 1. Interview Question

Explain functors and monads in practical JavaScript terms. What laws must they satisfy, how do `Array`, `Promise`, `Maybe`, and `Either` relate to these concepts, and when are such abstractions useful (or overkill) in real codebases?

## 2. Short Interview Answer

A **functor** is a container (or context) with a **`map`** operation that applies a function to the value(s) inside **without changing the container's structure**: `Array.prototype.map` is the classic example. It must obey two laws: **identity** (`F.map(x => x)` equals `F`) and **composition** (`F.map(f).map(g)` equals `F.map(x => g(f(x)))`). A **monad** is a functor that can also **flatten** nested contexts with **`flatMap`** (also called `chain` or `bind`) and **lift** a plain value into the context (`of`/`unit`). This lets you sequence computations that each return a wrapped value without ending up with `F<F<a>>`. Monad laws: **left identity**, **right identity**, and **associativity**. In JavaScript: **arrays** are functors and have `flatMap`; **promises** behave like monads (`then` both maps and flattens), though they are not lawful because they auto-flatten thenables and are eager. **`Maybe`** models a value that may be absent (`Just`/`Nothing`), replacing chains of null checks. **`Either`** models success or failure (`Right`/`Left`), carrying an error value instead of throwing. These abstractions are valuable for **explicit, composable handling of absence and errors**, but in many JavaScript codebases, optional chaining, `??`, and simple `Result` objects provide most of the benefit with less ceremony.

## 3. Detailed Explanation

### The hierarchy in practice

```mermaid
flowchart TB
    F["Functor<br/>map: (a → b) → F a → F b"] --> A["Applicative<br/>of: a → F a<br/>ap: F (a → b) → F a → F b"]
    A --> M["Monad<br/>flatMap: (a → F b) → F a → F b"]
    M --> EX1["Array: map, flatMap, Array.of"]
    M --> EX2["Maybe: Just / Nothing"]
    M --> EX3["Either: Right / Left"]
    M --> EX4["Promise: then (map + flatten), Promise.resolve<br/>(monad-like, not lawful)"]

    classDef abs fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef ex fill:#bbf7d0,stroke:#15803d,color:#000
    classDef warn fill:#fde68a,stroke:#b45309,color:#000
    class F,A,M abs
    class EX1,EX2,EX3 ex
    class EX4 warn
```

**Reading the diagram:** every monad is also a functor. JavaScript arrays are the most familiar example; `Promise` gets close but breaks the laws in edge cases (it flattens any thenable automatically and runs eagerly).

### Laws

| Law | Statement |
|---|---|
| Functor identity | `m.map(x => x)` ≡ `m` |
| Functor composition | `m.map(f).map(g)` ≡ `m.map(x => g(f(x)))` |
| Monad left identity | `of(a).flatMap(f)` ≡ `f(a)` |
| Monad right identity | `m.flatMap(of)` ≡ `m` |
| Monad associativity | `m.flatMap(f).flatMap(g)` ≡ `m.flatMap(x => f(x).flatMap(g))` |

### `map` vs `flatMap`

- `map` with a function returning a plain value: `[1, 2].map(x => x * 2)` → `[2, 4]`.
- `map` with a function returning a container nests: `[1, 2].map(x => [x, x])` → `[[1, 1], [2, 2]]`.
- `flatMap` flattens one level: `[1, 2].flatMap(x => [x, x])` → `[1, 1, 2, 2]`.

## 4. Code Examples

### Example 1: Functor laws with arrays

```javascript
const xs = [1, 2, 3];
const f = (x) => x + 1;
const g = (x) => x * 10;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log(same(xs.map((x) => x), xs));                    // true (identity)
console.log(same(xs.map(f).map(g), xs.map((x) => g(f(x))))); // true (composition)

// Monad laws with flatMap / Array.of
const k = (x) => [x, -x];
const h = (x) => [x * 2];
console.log(same(Array.of(5).flatMap(k), k(5)));                                      // true (left identity)
console.log(same(xs.flatMap((x) => Array.of(x)), xs));                                // true (right identity)
console.log(same(xs.flatMap(k).flatMap(h), xs.flatMap((x) => k(x).flatMap(h))));      // true (associativity)
```

**Explanation:** the composition law is the reason `map(f).map(g)` can be fused into a single pass (a common optimization). The monad laws guarantee `flatMap` chains can be refactored safely.

### Example 2: A minimal `Maybe`

```javascript
class Maybe {
  static just(value) { return new Just(value); }
  static nothing() { return NOTHING; }
  static fromNullable(value) { return value == null ? NOTHING : new Just(value); }
}

class Just extends Maybe {
  #value;
  constructor(value) { super(); this.#value = value; }
  map(fn) { return Maybe.fromNullable(fn(this.#value)); }
  flatMap(fn) { return fn(this.#value); }
  getOrElse() { return this.#value; }
  toString() { return `Just(${JSON.stringify(this.#value)})`; }
}

class Nothing extends Maybe {
  map() { return this; }
  flatMap() { return this; }
  getOrElse(fallback) { return fallback; }
  toString() { return "Nothing"; }
}
const NOTHING = new Nothing();

const config = { db: { primary: { host: "db.internal", port: 5432 } } };

const getPort = (cfg) =>
  Maybe.fromNullable(cfg)
    .map((c) => c.db)
    .map((db) => db.primary)
    .map((p) => p.port)
    .getOrElse(3306);

console.log(getPort(config));        // 5432
console.log(getPort({ db: {} }));    // 3306
console.log(String(Maybe.fromNullable(null).map((x) => x.y))); // "Nothing"

// Modern JavaScript equivalent for this simple case:
console.log(config?.db?.primary?.port ?? 3306); // 5432
```

**Explanation:** `Maybe` encodes "might be missing" in the type, and `map` skips work when the value is absent. For plain property access, optional chaining and `??` are simpler; `Maybe` shines when steps are functions from libraries or when absence must be passed around as a value.

### Example 3: `Either` for errors as values

```javascript
const Right = (value) => ({
  isRight: true,
  map: (fn) => Right(fn(value)),
  flatMap: (fn) => fn(value),
  fold: (onLeft, onRight) => onRight(value),
});

const Left = (error) => ({
  isRight: false,
  map: () => Left(error),
  flatMap: () => Left(error),
  fold: (onLeft) => onLeft(error),
});

const tryCatch = (fn) => {
  try {
    return Right(fn());
  } catch (error) {
    return Left(error.message);
  }
};

const parseJson = (text) => tryCatch(() => JSON.parse(text));
const requireField = (field) => (obj) =>
  field in obj ? Right(obj) : Left(`Missing field "${field}"`);

const parseOrder = (text) =>
  parseJson(text)
    .flatMap(requireField("id"))
    .flatMap(requireField("total"))
    .map((order) => ({ ...order, total: Number(order.total) }));

const show = (result) => result.fold((error) => `Error: ${error}`, (order) => `Order ${order.id}: ${order.total}`);

console.log(show(parseOrder('{"id": "A1", "total": "19.5"}'))); // "Order A1: 19.5"
console.log(show(parseOrder('{"id": "A1"}')));                  // 'Error: Missing field "total"'
console.log(show(parseOrder("not json")).startsWith("Error:")); // true
```

**Explanation:** each step returns an `Either`; `flatMap` sequences them and short-circuits on the first `Left`. Errors become ordinary values that must be handled explicitly via `fold`, rather than exceptions that may be forgotten.

### Example 4: Promise as a (not quite lawful) monad

```javascript
// then acts as both map and flatMap:
const p1 = await Promise.resolve(2).then((x) => x * 10);                 // map → 20
const p2 = await Promise.resolve(2).then((x) => Promise.resolve(x * 10)); // flatMap → 20 (no nesting)
console.log(p1, p2); // 20 20

// Breaking the laws: you cannot have Promise<Promise<number>>,
// and any object with a `then` method is treated as a promise:
const thenableValue = { then: (resolve) => resolve("surprise") };
const result = await Promise.resolve(42).then(() => thenableValue);
console.log(result); // "surprise" (a plain value with a `then` key was unwrapped)
```

**Explanation:** promises always flatten, so "a promise of a promise" cannot exist; and values that happen to have a `then` method are unwrapped. These deviations make promises convenient but not lawful monads. Promises are also eager (they start work on creation), unlike lazy `Task`/`IO` types in FP libraries.

### Example 5: When it is overkill

```javascript
// ❌ Heavy abstraction for a trivial case
// Maybe.fromNullable(user).map((u) => u.profile).map((p) => p.name).getOrElse("Anonymous")

// ✅ Idiomatic modern JavaScript
const user = { profile: { name: "Ada" } };
console.log(user?.profile?.name ?? "Anonymous"); // "Ada"

// ✅ A plain Result object is often enough for error-as-value APIs
function parseAge(input) {
  const age = Number(input);
  return Number.isInteger(age) && age >= 0
    ? { ok: true, value: age }
    : { ok: false, error: "Age must be a non-negative integer" };
}
const parsed = parseAge("forty");
console.log(parsed.ok ? parsed.value : parsed.error); // "Age must be a non-negative integer"
```

**Explanation:** choose the simplest representation that makes absence and failure explicit. Libraries like `fp-ts`, `Effect`, `neverthrow`, or `true-myth` are worth it when a team consistently uses them and TypeScript types enforce handling.

## 5. Real-World Use Cases

- **Validation pipelines:** Either/Result types that accumulate or short-circuit errors.
- **Parsing external data:** turning exceptions into values at boundaries.
- **TypeScript codebases:** `neverthrow`, `fp-ts`, and `Effect` for typed error handling.
- **Arrays and streams:** `flatMap` for one-to-many transformations; RxJS `mergeMap`.

## 6. Common Interview Follow-Up Questions

**Q: Is `Array` a monad?**
A: Yes, with `Array.of` as `of` and `flatMap` as `chain`; it satisfies the laws.

**Q: Is `Promise` a monad?**
A: It behaves like one for practical purposes (`then` as flatMap), but it breaks the laws due to automatic thenable flattening and eagerness.

**Q: What problem does `Maybe` solve?**
A: Sequencing operations that might produce no value without nested null checks.

**Q: What is the difference between `Either` and exceptions?**
A: `Either` makes errors explicit values in the return type, forcing handling; exceptions are implicit control flow.

## 7. Common Mistakes and Best Practices

- **Mistake:** using `map` when the function returns a container (nesting) instead of `flatMap`.
- **Mistake:** introducing monadic abstractions a team cannot maintain.
- **Mistake:** mixing thrown exceptions and `Either` inconsistently.
- **Best practice:** convert exceptions to values at boundaries and keep internal APIs consistent.
- **Best practice:** prefer optional chaining for simple absence; use Result/Either for domain errors.

## 8. Key Takeaways

- Functor = `map` that preserves structure (identity and composition laws).
- Monad = functor + `flatMap` + `of`, for sequencing wrapped computations.
- Arrays are lawful monads; promises are monad-like but not lawful.
- `Maybe` handles absence; `Either` handles failure as values.
- Use these patterns where they clarify code; avoid ceremony for simple cases.

## References

- [Fantasy Land specification](https://github.com/fantasyland/fantasy-land)
- [Professor Frisby's Mostly Adequate Guide: Functors and Monads](https://mostly-adequate.gitbook.io/mostly-adequate-guide/ch08)
- [MDN: Array.prototype.flatMap()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/flatMap)
- [fp-ts documentation](https://gcanti.github.io/fp-ts/)
- [neverthrow (GitHub)](https://github.com/supermacro/neverthrow)
