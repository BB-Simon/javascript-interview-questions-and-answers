# Question 42: `Object.keys`, `Object.values`, and `Object.entries`

## 1. Interview Question

What do `Object.keys`, `Object.values`, and `Object.entries` return? How do you loop over an object, and how do you transform an object using these methods with `Object.fromEntries`?

## 2. Short Interview Answer

These static methods turn an object's **own enumerable string-keyed properties** into arrays: `Object.keys(obj)` returns an array of keys, `Object.values(obj)` an array of values, and `Object.entries(obj)` an array of `[key, value]` pairs. They skip inherited properties and symbol keys. Because they return arrays, you can use `map`, `filter`, `reduce`, and `for...of` on them. `Object.fromEntries(entries)` does the reverse, turning pairs back into an object, which enables "map/filter over an object" patterns. Property order is predictable: integer-like keys first in ascending order, then string keys in insertion order.

## 3. Detailed Explanation

### What each method returns

```javascript
const product = { name: "Lamp", price: 30, stock: 4 };

Object.keys(product);    // ['name', 'price', 'stock']
Object.values(product);  // ['Lamp', 30, 4]
Object.entries(product); // [['name', 'Lamp'], ['price', 30], ['stock', 4]]
```

### What is included and excluded

| Property type | Included? |
|---|---|
| Own enumerable string keys | ✅ |
| Inherited properties (from the prototype) | ❌ |
| Non-enumerable properties | ❌ |
| Symbol keys | ❌ (use `Object.getOwnPropertySymbols` or `Reflect.ownKeys`) |

### Property order

1. Integer-like keys (`"1"`, `"2"`, `"10"`) in ascending numeric order.
2. Other string keys in the order they were added.

```javascript
Object.keys({ b: 1, 2: "x", a: 2, 1: "y" }); // ['1', '2', 'b', 'a']
```

Do not rely on property order for business logic if keys can be numeric; use an array or a `Map` when order matters.

### The transform pattern

```mermaid
flowchart LR
    A["Object<br/>{ a: 1, b: 2 }"] -->|"Object.entries"| B["Array of pairs<br/>[['a', 1], ['b', 2]]"]
    B -->|"map / filter"| C["Transformed pairs<br/>[['a', 10], ['b', 20]]"]
    C -->|"Object.fromEntries"| D["New object<br/>{ a: 10, b: 20 }"]

    classDef obj fill:#fde68a,stroke:#b45309,color:#000
    classDef arr fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class A,D obj
    class B,C arr
```

## 4. Code Examples

### Example 1: Basic usage and counting

```javascript
const inventory = { apples: 12, bananas: 0, cherries: 40 };

console.log(Object.keys(inventory).length); // 3 (number of properties)

const totalItems = Object.values(inventory).reduce((sum, n) => sum + n, 0);
console.log(totalItems); // 52

for (const [fruit, count] of Object.entries(inventory)) {
  console.log(`${fruit}: ${count}`);
}
// apples: 12
// bananas: 0
// cherries: 40
```

**Explanation:** `Object.keys(obj).length` is the standard way to count properties or check whether an object is empty. `Object.values` is ideal for totals. `Object.entries` with destructuring is the cleanest way to loop over keys and values together.

### Example 2: Filtering an object

```javascript
const prices = { book: 12, laptop: 1200, pen: 2, monitor: 300 };

const expensive = Object.fromEntries(
  Object.entries(prices).filter(([, price]) => price > 100)
);

console.log(expensive); // { laptop: 1200, monitor: 300 }
```

**Explanation:** `Object.entries` turns the object into pairs, `filter` keeps pairs whose price is greater than 100 (the leading comma in `[, price]` skips the key), and `Object.fromEntries` rebuilds an object.

### Example 3: Mapping an object's values

```javascript
const pricesUSD = { book: 10, pen: 2 };
const rate = 0.9;

const pricesEUR = Object.fromEntries(
  Object.entries(pricesUSD).map(([item, price]) => [item, +(price * rate).toFixed(2)])
);

console.log(pricesEUR); // { book: 9, pen: 1.8 }
```

**Explanation:** each pair is transformed to a new pair with the converted value. `toFixed(2)` rounds to two decimals and returns a string; the unary `+` converts it back to a number.

### Example 4: Inherited and symbol properties are excluded

```javascript
const base = { inherited: true };
const obj = Object.create(base); // obj's prototype is base
obj.own = "yes";
obj[Symbol("secret")] = 42;

console.log(Object.keys(obj));   // ['own']
console.log("inherited" in obj); // true (found on the prototype)

for (const key in obj) {
  console.log("for...in:", key); // "own", then "inherited"
}
```

**Explanation:** `Object.keys` only returns own enumerable string keys. `for...in` also visits inherited enumerable properties, which is why `Object.keys`/`entries` are usually safer for iteration.

### Example 5: Converting between objects and Maps

```javascript
const roles = { ada: "admin", bob: "viewer" };

const roleMap = new Map(Object.entries(roles));
console.log(roleMap.get("ada")); // "admin"

const backToObject = Object.fromEntries(roleMap);
console.log(backToObject); // { ada: 'admin', bob: 'viewer' }

const params = new URLSearchParams("page=2&sort=name");
console.log(Object.fromEntries(params)); // { page: '2', sort: 'name' }
```

**Explanation:** `Object.entries` produces exactly the format a `Map` constructor accepts, and `Object.fromEntries` accepts any iterable of pairs, including Maps and `URLSearchParams`.

## 5. Real-World Use Cases

- **Checking for empty objects:** `Object.keys(filters).length === 0`.
- **Building query strings:** `Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")`.
- **Validating forms:** iterate `Object.entries(errors)` to display messages.
- **Removing empty fields before sending to an API:** `Object.fromEntries(Object.entries(data).filter(([, v]) => v !== ""))`.
- **Rendering key-value tables in UIs:** `Object.entries(details).map(([label, value]) => ...)`.

## 6. Common Interview Follow-Up Questions

**Q: How do you check whether an object is empty?**
A: `Object.keys(obj).length === 0` (for own enumerable string keys).

**Q: What is the difference between `Object.keys` and `for...in`?**
A: `Object.keys` returns only own enumerable keys as an array; `for...in` also iterates inherited enumerable keys.

**Q: How do you get symbol keys?**
A: `Object.getOwnPropertySymbols(obj)`, or `Reflect.ownKeys(obj)` for all own keys, including non-enumerable and symbol keys.

**Q: How do you map over an object?**
A: `Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, transform(v)]))`.

## 7. Common Mistakes and Best Practices

- **Mistake:** expecting numeric-looking keys to stay in insertion order.
- **Mistake:** using `for...in` without filtering inherited properties.
- **Mistake:** calling `Object.keys` on `null`/`undefined` (throws `TypeError`).
- **Best practice:** use `Object.entries` + destructuring for loops.
- **Best practice:** use `Object.fromEntries` for immutable object transformations.

## 8. Key Takeaways

- `keys`, `values`, and `entries` return arrays of own enumerable string-keyed properties.
- They exclude inherited and symbol properties.
- `Object.fromEntries` converts pairs back to an object, enabling map/filter over objects.
- Integer-like keys come first in ascending order.
- Use them for counting, looping, transforming, and converting to/from `Map`.

## References

- [MDN: Object.keys()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/keys)
- [MDN: Object.entries()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/entries)
- [MDN: Object.fromEntries()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/fromEntries)
- [JavaScript.info: Object.keys, values, entries](https://javascript.info/keys-values-entries)
