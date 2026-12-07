# Question 18: Equality — `==` vs `===`

## 1. Interview Question

What is the difference between `==` (loose equality) and `===` (strict equality)? Which should you use, and are there any exceptions?

## 2. Short Interview Answer

`===` (strict equality) compares **type and value without conversion**: if the types differ, the result is `false`. `==` (loose equality) **converts types first** using coercion rules, then compares. So `5 == "5"` is `true` but `5 === "5"` is `false`. The coercion rules of `==` produce surprises like `0 == ""` and `[] == false` both being `true`. Use `===` (and `!==`) by default. A common, deliberate exception is `value == null`, which checks for both `null` and `undefined`. For objects, both operators compare **references**, not contents. There is also `Object.is()`, which works like `===` except that `Object.is(NaN, NaN)` is `true` and `Object.is(0, -0)` is `false`.

## 3. Detailed Explanation

### `===` (strict equality)

1. If the types are different → `false`.
2. If both are numbers: equal values → `true`. Special cases: `NaN === NaN` is `false`, and `0 === -0` is `true`.
3. If both are strings, booleans, bigints, symbols, `null`, or `undefined` → compare values.
4. If both are objects → `true` only if they are the **same object** (same reference).

### `==` (loose equality): simplified algorithm

1. If the types are the same, behave like `===`.
2. `null == undefined` → `true`. Neither equals anything else.
3. Number vs string → convert the string to a number.
4. Boolean vs anything → convert the boolean to a number (`true` → `1`, `false` → `0`) and compare again.
5. Object vs primitive → convert the object to a primitive (using `valueOf`/`toString`) and compare again.

```mermaid
flowchart TD
    A["x == y"] --> B{"Same type?"}
    B -->|Yes| C["Compare like ==="]
    B -->|No| D{"null / undefined pair?"}
    D -->|Yes| E["true"]
    D -->|"One is null/undefined,<br/>other is not"| F["false"]
    D -->|Neither| G{"Boolean involved?"}
    G -->|Yes| H["Convert boolean to number<br/>then repeat"]
    G -->|No| I{"Number vs string?"}
    I -->|Yes| J["Convert string to number<br/>then compare"]
    I -->|No| K{"Object vs primitive?"}
    K -->|Yes| L["Convert object to primitive<br/>then repeat"]
    K -->|No| M["false"]
    H --> A
    L --> A

    classDef yes fill:#bbf7d0,stroke:#15803d,color:#000
    classDef no fill:#fecaca,stroke:#b91c1c,color:#000
    classDef step fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class E yes
    class F,M no
    class H,J,L step
```

(BigInt and Symbol comparisons have additional rules, omitted here for simplicity.)

### Surprising `==` results

| Expression | Result | Why |
|---|---|---|
| `0 == ""` | `true` | `""` → `0` |
| `0 == "0"` | `true` | `"0"` → `0` |
| `"" == "0"` | `false` | Both strings: compared directly |
| `false == "0"` | `true` | `false` → `0`, `"0"` → `0` |
| `null == 0` | `false` | `null` only equals `undefined` |
| `[] == false` | `true` | `[]` → `""` → `0`; `false` → `0` |
| `[1] == 1` | `true` | `[1]` → `"1"` → `1` |
| `NaN == NaN` | `false` | `NaN` never equals anything |

Notice that `==` is **not transitive**: `0 == ""` and `0 == "0"`, but `"" != "0"`.

### `Object.is()`: the "SameValue" algorithm

| Comparison | `===` | `Object.is` |
|---|---|---|
| `NaN, NaN` | `false` | `true` |
| `0, -0` | `true` | `false` |
| Everything else | same | same |

React uses `Object.is` to compare state values.

## 4. Code Examples

### Example 1: Basic difference

```javascript
console.log(5 == "5");   // true  (string converted to number)
console.log(5 === "5");  // false (different types)

console.log(true == 1);  // true  (true → 1)
console.log(true === 1); // false

console.log(null == undefined);  // true
console.log(null === undefined); // false
```

**Explanation:** `==` converts before comparing; `===` never converts.

### Example 2: A real bug caused by `==`

```javascript
const selectedId = "0"; // from a <select> element: always a string
const items = [{ id: 0, name: "Default" }, { id: 1, name: "Custom" }];

// Works by accident with ==
const looseMatch = items.find((item) => item.id == selectedId);
console.log(looseMatch.name); // "Default"

// Strict comparison fails because the types differ
const strictMatch = items.find((item) => item.id === selectedId);
console.log(strictMatch); // undefined

// Best practice: convert explicitly, then compare strictly
const selectedNumber = Number(selectedId);
const match = items.find((item) => item.id === selectedNumber);
console.log(match.name); // "Default"
```

**Explanation:** the `==` version "works", but hides a type mismatch. If the select value were `""` (no selection), `0 == ""` would also be `true` and wrongly select the default item. Converting explicitly makes the intent clear and avoids hidden coercion.

### Example 3: Objects compare by reference

```javascript
const a = { id: 1 };
const b = { id: 1 };
const c = a;

console.log(a == b);  // false: different objects
console.log(a === b); // false
console.log(a === c); // true: same reference
```

**Explanation:** neither operator compares object contents. For deep comparison, compare specific fields or use a utility such as Node's `util.isDeepStrictEqual`.

### Example 4: The accepted `== null` idiom

```javascript
function isMissing(value) {
  return value == null; // true for null and undefined only
}

console.log(isMissing(null));      // true
console.log(isMissing(undefined)); // true
console.log(isMissing(0));         // false
console.log(isMissing(""));        // false
```

**Explanation:** `== null` is concise and safe because `null` only loosely equals `undefined`. Some teams allow it (ESLint's `eqeqeq` rule has a `"null": "ignore"` option); others prefer the explicit `value === null || value === undefined`.

## 5. Real-World Use Cases

- **Comparing IDs from URLs or forms:** convert strings to numbers explicitly, then compare with `===`.
- **React state updates:** React uses `Object.is` to decide whether state changed; mutating an object keeps the same reference, so React may skip a re-render.
- **Linting:** ESLint's `eqeqeq` rule enforces `===` across teams.
- **Optional values:** `value == null` checks before applying defaults (or simply use `??`).

## 6. Common Interview Follow-Up Questions

**Q: Is `===` faster than `==`?**
A: The difference is negligible. Choose `===` for correctness and readability, not speed.

**Q: Why is `[] == ![]` true?**
A: `![]` is `false` (arrays are truthy). `[] == false` → `"" == 0` → `0 == 0` → `true`.

**Q: When would you use `Object.is`?**
A: When you need to distinguish `0` from `-0` or treat `NaN` as equal to itself, for example in change-detection logic.

**Q: Does `switch` use `==` or `===`?**
A: `switch` uses strict equality (`===`).

## 7. Common Mistakes and Best Practices

- **Mistake:** using `==` to "save time" on type conversions; it hides bugs.
- **Mistake:** expecting `===` to compare object contents.
- **Mistake:** `x === NaN`; use `Number.isNaN(x)`.
- **Best practice:** always use `===` and `!==`, convert types explicitly, and enable the `eqeqeq` lint rule.

## 8. Key Takeaways

- `===` compares without conversion; `==` converts types first.
- `==` has confusing, non-transitive results.
- Objects are compared by reference with both operators.
- `value == null` is the one common intentional use of `==`.
- `Object.is` handles `NaN` and `-0` differently from `===`.

## References

- [MDN: Equality comparisons and sameness](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness)
- [MDN: Strict equality (===)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Strict_equality)
- [ECMAScript: IsLooselyEqual](https://tc39.es/ecma262/#sec-islooselyequal)
- [JavaScript.info: Comparisons](https://javascript.info/comparison)
