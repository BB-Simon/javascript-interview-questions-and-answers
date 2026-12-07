# Question 42: The Fetch API and HTTP Requests

## 1. Interview Question

How does the Fetch API work? Why does `fetch` not reject on HTTP 404 or 500 responses, and how do you correctly handle JSON, errors, timeouts, and request options?

## 2. Short Interview Answer

`fetch(url, options)` starts an HTTP request and returns a promise that resolves to a **`Response`** object as soon as the **headers** arrive. It **only rejects on network-level failures** (DNS errors, offline, CORS blocked, aborted request). An HTTP error status such as **404 or 500 is still a successful fetch**: the promise fulfills, and you must check **`response.ok`** (true for status 200–299) or `response.status` yourself. Reading the body is a **second asynchronous step** (`response.json()`, `.text()`, `.blob()`), and the body can be read **only once**. Options include `method`, `headers`, `body` (which must be serialized, for example with `JSON.stringify`), `credentials` (whether cookies are sent), and `signal` for cancellation. `fetch` has **no built-in timeout**; use `AbortSignal.timeout(ms)` or an `AbortController`. A production wrapper usually adds status checking, JSON parsing, timeouts, and typed errors.

## 3. Detailed Explanation

### The two-step lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant App as Your code
    participant F as fetch()
    participant S as Server

    App->>F: fetch("/api/users/1")
    F->>S: HTTP request
    S-->>F: Status + headers (e.g. 404)
    F-->>App: Promise resolves with Response (ok = false!)
    App->>App: check response.ok / status
    App->>F: response.json()
    S-->>F: Body streamed
    F-->>App: Promise resolves with parsed data
    Note over App,F: Rejects only on network failure, CORS block, or abort
```

**Reading the diagram:** the first promise resolves at the headers, even for error statuses. The body is downloaded and parsed in a second step.

### Request options

| Option | Example | Notes |
|---|---|---|
| `method` | `"POST"` | Default `"GET"` |
| `headers` | `{ "Content-Type": "application/json" }` | Or a `Headers` object |
| `body` | `JSON.stringify(data)`, `FormData`, `URLSearchParams`, `Blob` | Not allowed with GET/HEAD |
| `credentials` | `"same-origin"` (default), `"include"`, `"omit"` | Whether cookies are sent |
| `signal` | `AbortSignal.timeout(5000)` | Cancellation/timeout |
| `cache` | `"no-store"` | HTTP cache behavior |
| `mode` | `"cors"` (default) | CORS behavior |

### Response members

| Member | Meaning |
|---|---|
| `ok` | `status` is in 200–299 |
| `status`, `statusText` | HTTP status |
| `headers` | `response.headers.get("content-type")` |
| `json()`, `text()`, `blob()`, `arrayBuffer()`, `formData()` | Read the body once (each returns a promise) |
| `body` | A `ReadableStream` for streaming |
| `clone()` | Copy before reading if you need the body twice |

## 4. Code Examples

### Example 1: The common mistake

```javascript
async function getUserNaive(id) {
  try {
    const response = await fetch(`https://api.example.com/users/${id}`);
    return await response.json(); // ❌ runs even for 404/500
  } catch (error) {
    console.error("Network error", error);
  }
}
```

**Explanation:** a 404 does not throw, so the code tries to parse an error page or error JSON as if it were a user. HTML error pages make `json()` throw a confusing `SyntaxError`.

### Example 2: A robust request helper

```javascript
class HttpError extends Error {
  constructor(response, body) {
    super(`HTTP ${response.status} ${response.statusText}`);
    this.name = "HttpError";
    this.status = response.status;
    this.body = body;
  }
}

async function request(url, { method = "GET", body, headers, timeoutMs = 10_000, ...rest } = {}) {
  const response = await fetch(url, {
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    ...rest,
  });

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const data = response.status === 204 ? null : isJson ? await response.json() : await response.text();

  if (!response.ok) throw new HttpError(response, data);
  return data;
}

// Usage:
// try {
//   const user = await request("/api/users", { method: "POST", body: { name: "Ada" } });
// } catch (error) {
//   if (error.name === "TimeoutError") showMessage("The server is slow, try again");
//   else if (error instanceof HttpError && error.status === 409) showMessage("Already exists");
//   else throw error;
// }
```

**Explanation:** the helper checks `ok`, parses JSON only when the server says it is JSON, handles `204 No Content`, adds a timeout, and throws a typed error with the status and body. Callers can then distinguish timeouts, HTTP errors, and network failures.

### Example 3: Sending different body types

```javascript
// JSON
await fetch("/api/notes", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ title: "Hello" }),
});

// Form data / file upload: do NOT set Content-Type (the browser adds the boundary)
const formData = new FormData();
formData.append("avatar", new Blob(["fake image"], { type: "image/png" }), "avatar.png");
await fetch("/api/avatar", { method: "POST", body: formData });

// URL-encoded and query strings
const params = new URLSearchParams({ q: "js interview", page: "2" });
await fetch(`/api/search?${params}`);
```

**Explanation:** `fetch` does not serialize objects automatically. For `FormData`, setting `Content-Type` manually breaks the multipart boundary. `URLSearchParams` correctly encodes query strings.

### Example 4: Cancelling a stale request

```javascript
let controller;

async function search(term) {
  controller?.abort(); // cancel the previous request
  controller = new AbortController();

  try {
    const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
      signal: controller.signal,
    });
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") return null; // expected: superseded by a newer search
    throw error;
  }
}
```

**Explanation:** in search-as-you-type, older responses can arrive after newer ones and overwrite correct results. Aborting the previous request avoids this race condition and saves bandwidth.

### Example 5: Reading the body twice

```javascript
const response = new Response(JSON.stringify({ ok: true }), {
  headers: { "Content-Type": "application/json" },
});

const copy = response.clone();       // clone BEFORE reading
console.log(await response.json());  // { ok: true }
console.log(await copy.text());      // '{"ok":true}'

try {
  await response.text();             // body already consumed
} catch (error) {
  console.log(error.name);           // "TypeError"
}
```

**Explanation:** bodies are streams and can be consumed only once. Clone first if you need to log the raw body and also parse it. (The `Response` constructor is available in browsers and Node.js 18+.)

## 5. Real-World Use Cases

- **SPA data loading:** REST and GraphQL requests.
- **Form submissions and file uploads** with `FormData`.
- **Search-as-you-type** with cancellation.
- **Node.js 18+ backends:** built-in `fetch` for calling other services.
- **Service workers:** intercepting and caching `fetch` requests.

## 6. Common Interview Follow-Up Questions

**Q: Does `fetch` reject on a 500 response?**
A: No. Only on network errors, CORS failures, or aborts. Check `response.ok`.

**Q: How do you add a timeout to `fetch`?**
A: Pass `signal: AbortSignal.timeout(ms)`, or use an `AbortController` with `setTimeout`.

**Q: Are cookies sent with `fetch`?**
A: For same-origin requests by default (`credentials: "same-origin"`). For cross-origin requests use `credentials: "include"` and a correctly configured CORS server.

**Q: How does `fetch` compare to `axios`?**
A: Axios rejects on non-2xx statuses, serializes JSON automatically, and has interceptors; `fetch` is built in and lower level, so teams often write a small wrapper.

## 7. Common Mistakes and Best Practices

- **Mistake:** not checking `response.ok`.
- **Mistake:** forgetting `JSON.stringify` or the `Content-Type` header.
- **Mistake:** setting `Content-Type` manually for `FormData`.
- **Mistake:** no timeout, so requests can hang for a long time.
- **Best practice:** centralize requests in a helper with status checks, timeouts, and typed errors.
- **Best practice:** abort stale requests; encode user input with `encodeURIComponent`/`URLSearchParams`.

## 8. Key Takeaways

- `fetch` resolves on any HTTP response; it rejects only on network failure, CORS, or abort.
- Always check `response.ok`.
- Reading the body is a separate async step and can happen only once.
- Serialize bodies yourself; use `AbortSignal` for timeouts and cancellation.
- Wrap `fetch` in a helper for consistent error handling.

## References

- [MDN: Using the Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
- [MDN: Response](https://developer.mozilla.org/en-US/docs/Web/API/Response)
- [MDN: AbortSignal.timeout()](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static)
- [JavaScript.info: Fetch](https://javascript.info/fetch)
- [Node.js: Fetch](https://nodejs.org/en/learn/getting-started/fetch)
