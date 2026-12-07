# Question 46: Working with JSON

## 1. Interview Question

What is JSON? How do `JSON.stringify` and `JSON.parse` work, what values cannot be represented in JSON, and how do you handle invalid JSON safely?

## 2. Short Interview Answer

JSON (JavaScript Object Notation) is a **text format** for exchanging data, based on a subset of JavaScript object syntax. It is language-independent and is the standard format for web APIs. `JSON.stringify(value)` converts a JavaScript value into a JSON string; `JSON.parse(text)` converts a JSON string back into a JavaScript value. JSON supports only strings, numbers, booleans, `null`, objects, and arrays. Keys and strings must use **double quotes**; trailing commas and comments are not allowed. When stringifying, `undefined`, functions, and symbols are omitted from objects (or become `null` in arrays), `NaN` and `Infinity` become `null`, `Date` objects become ISO strings, and `Map`/`Set` become `{}`. `JSON.parse` throws a `SyntaxError` on invalid input, so wrap it in `try...catch` when the input is not trusted.

## 3. Detailed Explanation

### JSON vs JavaScript object literal

| | JavaScript object literal | JSON |
|---|---|---|
| Key quotes | Optional | Required, double quotes only |
| String quotes | `'`, `"`, or `` ` `` | Double quotes only |
| Trailing commas | Allowed | Not allowed |
| Comments | Allowed | Not allowed |
| Values | Anything | String, number, boolean, `null`, object, array |
| Functions, `undefined`, `Date` | Allowed | Not supported |

Valid JSON example:

```json
{
  "id": 42,
  "name": "Ada",
  "active": true,
  "tags": ["admin", "beta"],
  "manager": null
}
```

### `JSON.stringify(value, replacer, space)`

- `value`: what to convert.
- `replacer` (optional): an array of allowed keys, or a function to transform values.
- `space` (optional): indentation for readable output (for example, `2`).

Conversion rules:

| Value | In an object | In an array | At top level |
|---|---|---|---|
| `undefined`, function, symbol | Property omitted | `null` | Returns `undefined` (not a string) |
| `NaN`, `Infinity` | `null` | `null` | `"null"` |
| `Date` | ISO string (via `toJSON`) | ISO string | ISO string |
| `Map`, `Set` | `{}` | `{}` | `"{}"` |
| `BigInt` | Throws `TypeError` | Throws | Throws |
| Circular reference | Throws `TypeError` | Throws | Throws |

Objects can define a `toJSON()` method to control their serialization (this is how `Date` works).

### `JSON.parse(text, reviver)`

- Converts text to a value.
- Throws `SyntaxError` on invalid JSON.
- `reviver` (optional): a function called for each key/value to transform results, for example turning date strings back into `Date` objects.

## 4. Code Examples

### Example 1: Round trip

```javascript
const user = { id: 1, name: "Ada", roles: ["admin"], active: true };

const json = JSON.stringify(user);
console.log(json); // '{"id":1,"name":"Ada","roles":["admin"],"active":true}'
console.log(typeof json); // "string"

const parsed = JSON.parse(json);
console.log(parsed.roles[0]);  // "admin"
console.log(parsed === user);  // false (a brand-new object)
```

**Explanation:** `stringify` produces a compact string suitable for sending over a network or saving to storage. `parse` creates a completely new object with the same data.

### Example 2: Values that change or disappear

```javascript
const data = {
  name: "Ada",
  nickname: undefined,
  greet() { return "hi"; },
  score: NaN,
  createdAt: new Date("2024-03-01T10:00:00Z"),
  list: [undefined, () => {}, 3],
};

console.log(JSON.stringify(data));
// {"name":"Ada","score":null,"createdAt":"2024-03-01T10:00:00.000Z","list":[null,null,3]}
```

**Explanation:** `nickname` and `greet` are omitted; `NaN` becomes `null`; the `Date` becomes an ISO string; inside arrays, `undefined` and functions become `null` to keep positions intact. After parsing, `createdAt` will be a **string**, not a `Date`.

### Example 3: Pretty printing and filtering

```javascript
const account = { id: 7, email: "ada@example.com", password: "secret", plan: "pro" };

console.log(JSON.stringify(account, ["id", "email", "plan"], 2));
```

**Expected output**

```text
{
  "id": 7,
  "email": "ada@example.com",
  "plan": "pro"
}
```

**Explanation:** the array replacer keeps only the listed keys (so `password` is excluded), and `2` indents with two spaces. Pretty printing is useful for config files and logs.

### Example 4: Safe parsing

```javascript
function safeParse(text, fallback = null) {
  try {
    return JSON.parse(text);
  } catch (error) {
    console.warn("Invalid JSON:", error.message);
    return fallback;
  }
}

console.log(safeParse('{"theme":"dark"}')); // { theme: 'dark' }
console.log(safeParse("{theme: 'dark'}"));  // null, with a warning
console.log(safeParse("", {}));             // {}, with a warning
```

**Explanation:** the second input is a valid JavaScript literal but **invalid JSON** (unquoted key, single quotes). `JSON.parse("")` also throws. Data from `localStorage`, files, or network responses can be corrupted or missing, so parse it defensively.

### Example 5: Reviving dates

```javascript
const text = '{"title":"Launch","date":"2024-06-01T09:00:00.000Z"}';

const event = JSON.parse(text, (key, value) =>
  key === "date" ? new Date(value) : value
);

console.log(event.date instanceof Date); // true
console.log(event.date.getUTCFullYear()); // 2024
```

**Explanation:** the reviver runs for every key. When the key is `"date"`, it converts the string into a `Date` object.

## 5. Real-World Use Cases

- **APIs:** `fetch` responses are parsed with `await response.json()`; request bodies are sent with `JSON.stringify(data)` and the header `Content-Type: application/json`.
- **Browser storage:** `localStorage` stores only strings, so objects are stringified before saving and parsed when reading.
- **Configuration files:** `package.json`, `tsconfig.json` (TypeScript allows comments in its config, but strict JSON does not).
- **Logging:** structured JSON logs in Node.js services for tools like Datadog or Elasticsearch.
- **Message queues and webhooks:** payloads are usually JSON.

## 6. Common Interview Follow-Up Questions

**Q: Is JSON the same as a JavaScript object?**
A: No. JSON is a string format. A JavaScript object is an in-memory data structure.

**Q: How do you deep clone with JSON, and why is it risky?**
A: `JSON.parse(JSON.stringify(obj))`. It loses `undefined`, functions, dates, maps, sets, and special numbers, and throws on circular references. Prefer `structuredClone`.

**Q: What happens with `JSON.stringify` on a circular object?**
A: It throws `TypeError: Converting circular structure to JSON`.

**Q: How do you customize how an object is serialized?**
A: Define a `toJSON()` method, or pass a replacer function.

## 7. Common Mistakes and Best Practices

- **Mistake:** parsing untrusted JSON without `try...catch`.
- **Mistake:** expecting dates to come back as `Date` objects.
- **Mistake:** logging objects with secrets (passwords, tokens); use a replacer or remove fields first.
- **Mistake:** sending large numeric IDs as numbers (precision loss beyond `Number.MAX_SAFE_INTEGER`).
- **Best practice:** validate parsed data shapes at boundaries.
- **Best practice:** use a reviver or explicit conversion for dates.

## 8. Key Takeaways

- JSON is a text data format with strict syntax (double quotes, no trailing commas, no comments).
- `JSON.stringify` converts values to strings; `JSON.parse` converts strings to values.
- `undefined`, functions, and symbols are dropped (or become `null` in arrays); `NaN` → `null`; `Date` → ISO string.
- `JSON.parse` throws on invalid input; wrap it in `try...catch`.
- Use replacers and revivers for custom serialization.

## References

- [MDN: JSON](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON)
- [MDN: JSON.stringify()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify)
- [MDN: JSON.parse()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse)
- [JSON specification (json.org)](https://www.json.org/json-en.html)
- [JavaScript.info: JSON methods, toJSON](https://javascript.info/json)
