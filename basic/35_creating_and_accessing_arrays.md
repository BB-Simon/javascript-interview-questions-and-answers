# Question 35: Creating and Accessing Arrays

## 1. Interview Question

How do you create arrays in JavaScript, and how do you access, add, update, and check for elements? What are the pitfalls of the `Array` constructor?

## 2. Short Interview Answer

The preferred way to create an array is the **array literal** `[]`, for example `const colors = ["red", "green"];`. Other options: `Array.of(...)`, `Array.from(iterableOrArrayLike)`, and `new Array(n)`. Be careful: `new Array(3)` creates an empty array with **length 3 and no elements** (holes), while `new Array(3, 4)` creates `[3, 4]`. Arrays are zero-indexed: access with `arr[0]`, the last element with `arr[arr.length - 1]` or `arr.at(-1)`. Reading an index that does not exist returns `undefined`. Arrays are objects, so check them with `Array.isArray`, and they can hold values of mixed types, although keeping one type per array is best practice.

## 3. Detailed Explanation

### Creating arrays

| Method | Example | Result |
|---|---|---|
| Literal (preferred) | `[1, 2, 3]` | `[1, 2, 3]` |
| `Array.of` | `Array.of(3)` | `[3]` |
| `Array.from` (iterable) | `Array.from("abc")` | `["a", "b", "c"]` |
| `Array.from` (length + map) | `Array.from({ length: 3 }, (_, i) => i * 2)` | `[0, 2, 4]` |
| `new Array(n)` | `new Array(3)` | `[ <3 empty items> ]` |
| `new Array(a, b)` | `new Array(3, 4)` | `[3, 4]` |
| `Array(n).fill(v)` | `new Array(3).fill(0)` | `[0, 0, 0]` |
| Spread | `[...new Set([1, 1, 2])]` | `[1, 2]` |

### Indexing and length

- Indexes start at **0**; the last index is `length - 1`.
- `length` is always one more than the highest index, and it is writable: setting `arr.length = 0` empties the array.
- Assigning beyond the end (`arr[10] = "x"` on a 3-element array) creates **holes** (empty slots), which behave inconsistently with array methods. Avoid this.

### `at()` for negative indexes (ES2022)

`arr.at(-1)` returns the last element, `arr.at(-2)` the second to last. Bracket notation does not support negative indexes: `arr[-1]` looks for a property named `"-1"` and returns `undefined`.

### Arrays are objects

- `typeof []` is `"object"`. Use `Array.isArray(value)`.
- `const` arrays can still be modified (push, assign elements); only the variable cannot be reassigned.

## 4. Code Examples

### Example 1: Creating arrays

```javascript
const fruits = ["apple", "banana", "cherry"];
const empty = [];
const fromString = Array.from("hey");
const zeros = new Array(3).fill(0);
const squares = Array.from({ length: 5 }, (_, index) => index ** 2);

console.log(fruits);     // ['apple', 'banana', 'cherry']
console.log(empty);      // []
console.log(fromString); // ['h', 'e', 'y']
console.log(zeros);      // [0, 0, 0]
console.log(squares);    // [0, 1, 4, 9, 16]
```

**Explanation:** `Array.from({ length: 5 }, fn)` creates an array of a given length and fills each slot using the mapping function. The first callback argument (`_`) is the current value (unused here), and the second is the index.

### Example 2: The `new Array` trap

```javascript
const a = new Array(3);
const b = new Array(3, 4);
const c = Array.of(3);

console.log(a);        // [ <3 empty items> ]
console.log(a.length); // 3
console.log(b);        // [3, 4]
console.log(c);        // [3]

console.log(a.map(() => "x")); // [ <3 empty items> ] (map skips holes!)
```

**Explanation:** with a single numeric argument, `new Array` creates an array with that length but no actual elements. Methods like `map` and `forEach` skip holes, so `map` returns another holey array. Use `Array.from({ length: 3 }, () => "x")` or `new Array(3).fill("x")` instead.

### Example 3: Accessing elements

```javascript
const queue = ["first", "second", "third"];

console.log(queue[0]);                // "first"
console.log(queue[queue.length - 1]); // "third"
console.log(queue.at(-1));            // "third"
console.log(queue[-1]);               // undefined
console.log(queue[10]);               // undefined (no error)
```

**Explanation:** out-of-range reads return `undefined` instead of throwing. This can hide bugs, so check lengths or results when indexes come from user input.

### Example 4: Adding, updating, and removing (mutating vs non-mutating)

```javascript
const tasks = ["design", "build"];

// Mutating methods change the original array
tasks.push("test");        // add to end → ['design', 'build', 'test']
tasks.unshift("plan");     // add to start → ['plan', 'design', 'build', 'test']
const last = tasks.pop();  // remove from end → returns 'test'
const first = tasks.shift(); // remove from start → returns 'plan'
tasks[0] = "redesign";     // update by index

console.log(tasks, last, first); // ['redesign', 'build'] 'test' 'plan'

// Non-mutating alternatives create new arrays
const original = ["a", "b"];
const added = [...original, "c"];
const updated = original.with(0, "A"); // ES2023
console.log(original); // ['a', 'b']
console.log(added);    // ['a', 'b', 'c']
console.log(updated);  // ['A', 'b']
```

**Explanation:** `push`, `pop`, `shift`, `unshift`, and index assignment modify the array in place. Spread and `with` (ES2023) return new arrays, which is preferred in React/Redux state.

**Performance note:** `push`/`pop` are fast. `shift`/`unshift` must re-index all elements, which is slower for very large arrays.

### Example 5: Checking for elements

```javascript
const roles = ["viewer", "editor"];

console.log(roles.includes("editor"));   // true
console.log(roles.indexOf("admin"));     // -1
console.log(Array.isArray(roles));       // true
console.log(roles.length === 0);         // false (is it empty?)
```

**Explanation:** `includes` returns a boolean and is clearer than `indexOf(...) !== -1`. Use `length === 0` to check for an empty array, since empty arrays are truthy.

## 5. Real-World Use Cases

- **Lists in UIs:** products, messages, notifications rendered from arrays.
- **Generating ranges:** `Array.from({ length: totalPages }, (_, i) => i + 1)` for pagination buttons.
- **Converting DOM collections:** `Array.from(document.querySelectorAll("li"))` to use array methods.
- **Queues and stacks:** `push`/`pop` for stacks, `push`/`shift` for simple queues.
- **Immutable state updates:** spread, `with`, `toSorted`, `toSpliced` in React.

## 6. Common Interview Follow-Up Questions

**Q: What does `new Array(5)` create?**
A: An array with `length` 5 and five empty slots (holes), not five `undefined` elements.

**Q: How do you get the last element of an array?**
A: `arr.at(-1)` or `arr[arr.length - 1]`.

**Q: How do you empty an array?**
A: `arr.length = 0` (mutates; affects all references) or assign a new array `arr = []` (only works with `let`, and other references still point to the old array).

**Q: How do you check if a value is an array?**
A: `Array.isArray(value)`.

## 7. Common Mistakes and Best Practices

- **Mistake:** `new Array(n)` and then calling `map`.
- **Mistake:** `arr[-1]` to get the last element.
- **Mistake:** checking emptiness with `if (arr)` (always truthy).
- **Best practice:** use literals, `Array.from`, and `Array.of`.
- **Best practice:** prefer non-mutating methods when arrays are shared state.

## 8. Key Takeaways

- Prefer `[]` literals; beware of `new Array(n)` creating holes.
- Arrays are zero-indexed; `at(-1)` reads from the end.
- Out-of-range access returns `undefined`.
- Know which methods mutate (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`) and which do not.
- Use `Array.isArray` and `length === 0` for reliable checks.

## References

- [MDN: Array](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array)
- [MDN: Array.from()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/from)
- [MDN: Array.prototype.at()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/at)
- [JavaScript.info: Arrays](https://javascript.info/array)
