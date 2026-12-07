# Question 29: Functional Error Handling and Algebraic Data Types

## 1. Interview Question

What are algebraic data types (sum and product types), and how do discriminated unions model domain states and errors in JavaScript and TypeScript? Compare exceptions with Result types, show how to accumulate validation errors, and explain exhaustive handling.

## 2. Short Interview Answer

**Algebraic data types (ADTs)** build types from combinations: a **product type** is "A **and** B" (an object/record with several fields), and a **sum type** (tagged/discriminated union) is "A **or** B" (exactly one of several variants, distinguished by a **tag** such as `type` or `kind`). In JavaScript, sum types are plain objects with a discriminant field (`{ type: "loading" }`, `{ type: "success", data }`, `{ type: "error", error }`); TypeScript understands them as **discriminated unions** and narrows types in `switch` statements, and an **exhaustiveness check** (`const _exhaustive: never = state`) makes the compiler flag unhandled variants. Modeling states this way **makes impossible states unrepresentable** (no `isLoading: true` with `error` set at the same time). For errors, a **`Result`** sum type (`{ ok: true, value } | { ok: false, error }`) returns **failures as values** instead of throwing: errors become visible in function signatures, must be handled explicitly, compose with `map`/`flatMap`, and can be **accumulated** (collecting all validation errors), which exceptions cannot do. Exceptions remain appropriate for **truly unexpected** failures (bugs, invariant violations) and at boundaries; Result types are best for **expected, domain-level** failures.

## 3. Detailed Explanation

### Sum vs product types

| Kind | Meaning | JavaScript form | Number of possible values |
|---|---|---|---|
| Product | A **and** B | `{ name, age }`, tuples | `|A| × |B|` |
| Sum | A **or** B | `{ type: "a", ... } | { type: "b", ... }` | `|A| + |B|` |

### Making impossible states unrepresentable

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: fetch()
    Loading --> Success: data received
    Loading --> Failure: request failed
    Failure --> Loading: retry()
    Success --> Loading: refresh()

    note right of Loading
        { status: "loading" }
        no data, no error fields exist
    end note
    note right of Failure
        { status: "failure", error, retryCount }
    end note
```

**Reading the diagram:** each state is a variant of a sum type with exactly the fields that make sense for it. Compared with independent booleans (`isLoading`, `isError`, `data`, `error`), which allow 16+ combinations, the union allows only the four valid states.

### Exceptions vs Result types

| | Exceptions | Result/Either |
|---|---|---|
| Visibility | Not in the function signature | Explicit in the return type |
| Handling | Easy to forget; unwinds the stack | Must be checked to access the value |
| Composition | `try/catch` blocks | `map`/`flatMap`/pipelines |
| Multiple errors | First error only | Can accumulate all errors |
| Best for | Bugs, unexpected failures, boundaries | Expected domain failures, validation |
| Cost | Stack capture on creation | Ordinary objects |

## 4. Code Examples

### Example 1: Discriminated union for UI state

```javascript
const Idle = () => ({ status: "idle" });
const Loading = () => ({ status: "loading" });
const Success = (data) => ({ status: "success", data });
const Failure = (error, retryCount = 0) => ({ status: "failure", error, retryCount });

function render(state) {
  switch (state.status) {
    case "idle":
      return "Click to load";
    case "loading":
      return "Loading…";
    case "success":
      return `Loaded ${state.data.length} items`;
    case "failure":
      return `Error: ${state.error} (retries: ${state.retryCount})`;
    default:
      throw new Error(`Unhandled state: ${JSON.stringify(state)}`); // runtime exhaustiveness
  }
}

console.log(render(Idle()));                    // "Click to load"
console.log(render(Success([1, 2, 3])));        // "Loaded 3 items"
console.log(render(Failure("Timeout", 2)));     // "Error: Timeout (retries: 2)"
```

**Explanation:** each variant carries only relevant data. The `default` branch catches unexpected states at runtime; TypeScript can catch them at compile time (next example).

### Example 2: TypeScript exhaustiveness checking

```typescript
type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "rect"; width: number; height: number }
  | { kind: "triangle"; base: number; height: number };

function assertNever(value: never): never {
  throw new Error(`Unexpected variant: ${JSON.stringify(value)}`);
}

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle":
      return Math.PI * shape.radius ** 2; // narrowed: shape.radius exists
    case "rect":
      return shape.width * shape.height;
    case "triangle":
      return (shape.base * shape.height) / 2;
    default:
      return assertNever(shape); // compile error if a new variant is not handled
  }
}
```

**Explanation:** if someone adds `{ kind: "hexagon" }` to `Shape`, `shape` in the `default` branch is no longer `never`, so the compiler reports every switch that forgot the new case. This turns "forgot to handle a case" from a runtime bug into a build error.

### Example 3: Result type for expected failures

```javascript
const ok = (value) => ({ ok: true, value });
const err = (error) => ({ ok: false, error });

const Result = {
  map: (result, fn) => (result.ok ? ok(fn(result.value)) : result),
  flatMap: (result, fn) => (result.ok ? fn(result.value) : result),
  match: (result, { ok: onOk, err: onErr }) => (result.ok ? onOk(result.value) : onErr(result.error)),
};

function withdraw(account, amount) {
  if (amount <= 0) return err({ code: "INVALID_AMOUNT", amount });
  if (account.balance < amount) return err({ code: "INSUFFICIENT_FUNDS", balance: account.balance });
  return ok({ ...account, balance: account.balance - amount });
}

const account = { id: "acc_1", balance: 100 };

const message = (result) =>
  Result.match(result, {
    ok: (acc) => `New balance: ${acc.balance}`,
    err: (e) => (e.code === "INSUFFICIENT_FUNDS" ? `Only ${e.balance} available` : `Invalid amount ${e.amount}`),
  });

console.log(message(withdraw(account, 30)));  // "New balance: 70"
console.log(message(withdraw(account, 500))); // "Only 100 available"
console.log(message(Result.flatMap(withdraw(account, 30), (acc) => withdraw(acc, 80)))); // "Only 70 available"
```

**Explanation:** domain errors are part of the function's contract and carry structured data (codes, balances) instead of strings parsed from exception messages. Callers must handle both branches to get the value.

### Example 4: Accumulating validation errors

```javascript
const valid = (value) => ({ valid: true, value });
const invalid = (errors) => ({ valid: false, errors });

const required = (field) => (input) =>
  input[field] ? valid(input) : invalid([`${field} is required`]);
const minLength = (field, n) => (input) =>
  (input[field] ?? "").length >= n ? valid(input) : invalid([`${field} must be at least ${n} characters`]);
const matches = (field, regex, message) => (input) =>
  regex.test(input[field] ?? "") ? valid(input) : invalid([message]);

// Run ALL validators and combine errors (applicative style), instead of stopping at the first
const validateAll = (...validators) => (input) => {
  const errors = validators.flatMap((validate) => {
    const result = validate(input);
    return result.valid ? [] : result.errors;
  });
  return errors.length === 0 ? valid(input) : invalid(errors);
};

const validateSignup = validateAll(
  required("email"),
  matches("email", /^[^\s@]+@[^\s@]+$/, "email must be valid"),
  minLength("password", 8),
  matches("password", /\d/, "password must contain a digit")
);

console.log(validateSignup({ email: "ada@example.com", password: "s3cretpass" }).valid); // true
console.log(validateSignup({ email: "nope", password: "short" }).errors);
// ['email must be valid', 'password must be at least 8 characters', 'password must contain a digit']
```

**Explanation:** with exceptions, validation stops at the first `throw`. Treating results as values lets you collect every error and show them all in a form at once. Libraries like Zod's `safeParse` return similar `{ success, data | error }` results with all issues.

### Example 5: Converting exceptions at boundaries

```javascript
const attempt = (fn) => {
  try {
    return { ok: true, value: fn() };
  } catch (error) {
    return { ok: false, error };
  }
};

const attemptAsync = async (promiseFactory) => {
  try {
    return { ok: true, value: await promiseFactory() };
  } catch (error) {
    return { ok: false, error };
  }
};

const parsed = attempt(() => JSON.parse('{"a":1}'));
const broken = attempt(() => JSON.parse("{oops"));
console.log(parsed.ok, parsed.value.a, broken.ok, broken.error.name); // true 1 false "SyntaxError"

const fetched = await attemptAsync(async () => { throw new Error("ECONNREFUSED"); });
console.log(fetched.ok, fetched.error.message); // false "ECONNREFUSED"
```

**Explanation:** third-party code throws; wrap it once at the boundary and work with values internally. Keep throwing for programmer errors so bugs remain loud.

## 5. Real-World Use Cases

- **State machines and UI states:** loading/success/error, wizard steps, connection states (XState models).
- **Redux actions:** discriminated unions keyed by `type`.
- **API responses:** typed error variants (`NotFound`, `Unauthorized`, `ValidationFailed`).
- **Validation:** Zod/Valibot `safeParse`, form libraries accumulating errors.
- **Payments and banking:** explicit domain errors (insufficient funds, limit exceeded).

## 6. Common Interview Follow-Up Questions

**Q: What does "make impossible states unrepresentable" mean?**
A: Design types so invalid combinations cannot be constructed, typically with sum types instead of independent flags.

**Q: When should you throw instead of returning a Result?**
A: For bugs and unexpected conditions, or at boundaries where frameworks expect exceptions.

**Q: How does TypeScript narrow discriminated unions?**
A: By checking the discriminant property (`switch (x.kind)`), it narrows `x` to the matching variant.

**Q: Why can't exceptions accumulate validation errors?**
A: A `throw` stops execution at the first failure; values can be collected and combined.

## 7. Common Mistakes and Best Practices

- **Mistake:** many boolean flags for state (`isLoading`, `isError`, `isSuccess`).
- **Mistake:** returning Result types but still throwing for the same kinds of errors.
- **Mistake:** string-only errors without codes or data.
- **Best practice:** discriminated unions with exhaustive switches.
- **Best practice:** Results for expected failures; exceptions for bugs; convert at boundaries.

## 8. Key Takeaways

- Product types combine fields (and); sum types choose a variant (or).
- Discriminated unions model states and make invalid states impossible.
- Exhaustiveness checks turn missing cases into compile-time errors.
- Result types make expected failures explicit and composable.
- Accumulating errors is natural with values, impossible with exceptions.

## References

- [TypeScript Handbook: Narrowing (discriminated unions, exhaustiveness)](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)
- [Richard Feldman: Making Impossible States Impossible (talk)](https://www.youtube.com/watch?v=IcgmSRJHu_8)
- [Zod: safeParse](https://zod.dev/basics#handling-errors)
- [neverthrow (GitHub)](https://github.com/supermacro/neverthrow)
- [XState documentation](https://stately.ai/docs/xstate)
