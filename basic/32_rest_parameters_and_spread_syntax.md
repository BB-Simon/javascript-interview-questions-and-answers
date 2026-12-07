# Question 32: Rest Parameters and Spread Syntax

## 1. Interview Question

What is the difference between rest parameters and spread syntax? They both use `...`, so how do you tell them apart?

## 2. Short Interview Answer

Both use three dots (`...`), but they do opposite things. **Rest** *collects* multiple values into a single array (or object): it appears in function parameters (`function sum(...numbers)`) and on the left side of destructuring (`const [first, ...others] = list`). **Spread** *expands* an iterable or object into individual elements or properties: it appears in function calls (`Math.max(...numbers)`), array literals (`[...a, ...b]`), and object literals (`{ ...defaults, ...options }`). A simple rule: `...` on the **receiving** side is rest; `...` on the **giving** side is spread. Spread creates only a **shallow** copy.

## 3. Detailed Explanation

### Rest: gather into one

| Where | Example | Result |
|---|---|---|
| Function parameters | `function log(level, ...messages)` | `messages` is an array of remaining arguments |
| Array destructuring | `const [head, ...tail] = [1, 2, 3]` | `tail` is `[2, 3]` |
| Object destructuring | `const { id, ...rest } = user` | `rest` holds all other properties |

Rules:

- The rest element must be **last** (`function f(...a, b)` is a `SyntaxError`).
- There can be only one rest element.
- A rest parameter is always a real array (even if empty).

### Spread: expand into many

| Where | Example | Result |
|---|---|---|
| Function call | `Math.max(...[3, 7, 2])` | Same as `Math.max(3, 7, 2)` |
| Array literal | `[...a, ...b]` | New array with elements of both |
| Object literal (ES2018) | `{ ...a, ...b }` | New object with properties of both; later ones win |
| String to array | `[..."hi"]` | `["h", "i"]` |

Spread in arrays and function calls works with any **iterable** (arrays, strings, Sets, Maps). Spread in object literals copies an object's **own enumerable** properties.

### Shallow copy

Spread copies only the **top level**. Nested objects and arrays are still shared by reference.

## 4. Code Examples

### Example 1: Rest parameters

```javascript
function logMessage(level, ...messages) {
  console.log(`[${level.toUpperCase()}]`, messages.join(" "));
  return messages.length;
}

const count = logMessage("info", "Server", "started", "on port 3000");
// [INFO] Server started on port 3000
console.log(count); // 3
```

**Explanation:** the first argument goes into `level`; all remaining arguments are collected into the `messages` array.

### Example 2: Spread in function calls and arrays

```javascript
const scores = [72, 95, 88];

console.log(Math.max(scores));    // NaN (an array is not a number)
console.log(Math.max(...scores)); // 95

const morning = ["standup", "code review"];
const afternoon = ["planning"];
const day = [...morning, "lunch", ...afternoon];
console.log(day); // ['standup', 'code review', 'lunch', 'planning']

const unique = [...new Set(["js", "ts", "js"])];
console.log(unique); // ['js', 'ts']
```

**Explanation**

- `Math.max` expects separate numbers, not an array. Spread expands the array into separate arguments.
- Spread in array literals combines arrays and inserts values anywhere.
- `new Set` removes duplicates; spreading it back into an array is a common one-liner for deduplication.

**Caution:** spreading a very large array (hundreds of thousands of elements) into a function call can exceed engine argument limits and throw `RangeError`. Use `reduce` or a loop for huge arrays.

### Example 3: Object spread for merging and immutable updates

```javascript
const defaults = { theme: "light", fontSize: 14, notifications: true };
const userPrefs = { fontSize: 18 };

const settings = { ...defaults, ...userPrefs };
console.log(settings);
// { theme: 'light', fontSize: 18, notifications: true }

const updated = { ...settings, theme: "dark" };
console.log(updated.theme);  // "dark"
console.log(settings.theme); // "light" (original unchanged)
```

**Explanation:** properties are copied left to right; when keys collide, the **later** one wins. That is why user preferences come after defaults. Creating a new object with a changed property, instead of mutating, is the standard pattern in React and Redux.

### Example 4: Rest in destructuring to remove properties

```javascript
const user = {
  id: 42,
  name: "Ada",
  email: "ada@example.com",
  passwordHash: "x9f...",
};

const { passwordHash, ...publicUser } = user;

console.log(publicUser); // { id: 42, name: 'Ada', email: 'ada@example.com' }

const [winner, ...runnersUp] = ["Ada", "Grace", "Linus"];
console.log(winner);    // "Ada"
console.log(runnersUp); // ['Grace', 'Linus']
```

**Explanation:** object rest collects every property **not** explicitly destructured. This is a clean, non-mutating way to strip sensitive fields before sending data to a client. (Linters may warn that `passwordHash` is unused; many teams configure the rule to ignore rest siblings.)

### Example 5: Shallow copy pitfall

```javascript
const original = { name: "Ada", address: { city: "London" } };
const copy = { ...original };

copy.name = "Grace";
copy.address.city = "Paris";

console.log(original.name);         // "Ada" (top level copied)
console.log(original.address.city); // "Paris" (nested object shared!)

const safeCopy = { ...original, address: { ...original.address, city: "Rome" } };
console.log(original.address.city); // "Paris"
console.log(safeCopy.address.city); // "Rome"
```

**Explanation:** spread copies the `address` **reference**, not the nested object. To update nested data immutably, spread each level you change. For a full deep copy, use `structuredClone`.

## 5. Real-World Use Cases

- **React state updates:** `setUser((prev) => ({ ...prev, name: "Ada" }))` and `setItems((prev) => [...prev, newItem])`.
- **Redux reducers:** returning new state objects with spread.
- **API response shaping:** removing internal fields with object rest.
- **Wrapper functions:** `function withLogging(fn) { return (...args) => { console.log(args); return fn(...args); }; }`.
- **Configuration merging:** `{ ...defaultConfig, ...envConfig, ...cliFlags }`.

## 6. Common Interview Follow-Up Questions

**Q: Is spread a deep copy?**
A: No, it is shallow. Nested objects are shared.

**Q: What is the difference between `Object.assign({}, a, b)` and `{ ...a, ...b }`?**
A: They produce the same result for plain objects. `Object.assign` can also mutate an existing target object, and it triggers setters on the target, while spread always creates a new object and defines properties.

**Q: Can you spread a plain object into an array?**
A: No. `[...{ a: 1 }]` throws a `TypeError` because plain objects are not iterable. Use `Object.values(obj)` or `Object.entries(obj)`.

**Q: Why must the rest parameter be last?**
A: It collects "everything remaining", so nothing can come after it.

## 7. Common Mistakes and Best Practices

- **Mistake:** assuming spread creates a deep copy.
- **Mistake:** putting defaults after overrides (`{ ...userPrefs, ...defaults }` overwrites user choices).
- **Mistake:** spreading huge arrays into function calls.
- **Best practice:** use spread for immutable updates and rest for flexible function signatures.
- **Best practice:** use object rest to omit properties instead of `delete` on shared objects.

## 8. Key Takeaways

- Rest collects values into an array/object; spread expands them.
- Rest appears in parameters and destructuring; spread appears in calls and literals.
- Later properties win in object spread.
- Spread copies are shallow.
- Rest parameters replace the legacy `arguments` object.

## References

- [MDN: Rest parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/rest_parameters)
- [MDN: Spread syntax (...)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax)
- [JavaScript.info: Rest parameters and spread syntax](https://javascript.info/rest-parameters-spread)
