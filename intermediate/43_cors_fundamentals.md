# Question 43: CORS Fundamentals

## 1. Interview Question

What is CORS, and why does it exist? Explain the same-origin policy, simple vs preflighted requests, and how to fix a CORS error correctly.

## 2. Short Interview Answer

The **same-origin policy** prevents a web page's JavaScript from **reading responses** from a different **origin** (scheme + host + port). Without it, a malicious site could make requests to your bank using your cookies and read the results. **CORS (Cross-Origin Resource Sharing)** is the mechanism that lets a **server opt in** to allowing specific other origins to read its responses, using HTTP headers like **`Access-Control-Allow-Origin`**. For **simple requests** (GET/HEAD/POST with only safe headers and simple content types), the browser sends the request and then checks the response headers. For other requests (for example, `PUT`, `DELETE`, `Content-Type: application/json`, or custom headers like `Authorization`), the browser first sends a **preflight `OPTIONS` request** to ask permission. CORS is **enforced by the browser**, not the server: tools like `curl` or a backend server are not affected. You fix CORS errors **on the server** (or with a same-origin proxy), never by disabling security in the client.

## 3. Detailed Explanation

### What counts as the same origin?

For `https://app.example.com:443/page`:

| URL | Same origin? | Reason |
|---|---|---|
| `https://app.example.com/other` | ✅ | Same scheme, host, port |
| `http://app.example.com` | ❌ | Different scheme |
| `https://api.example.com` | ❌ | Different host (subdomain) |
| `https://app.example.com:8080` | ❌ | Different port |

### Simple vs preflighted requests

| Simple request (no preflight) | Preflight required |
|---|---|
| Methods: GET, HEAD, POST | PUT, PATCH, DELETE, etc. |
| Content-Type: `text/plain`, `multipart/form-data`, `application/x-www-form-urlencoded` | `application/json` and others |
| Only CORS-safelisted headers | Custom headers (`Authorization`, `X-Request-Id`) |

### Preflight flow

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (app.example.com)
    participant S as API (api.example.com)

    Note over B: fetch PUT /items/1<br/>Content-Type: application/json
    B->>S: OPTIONS /items/1<br/>Origin: https://app.example.com<br/>Access-Control-Request-Method: PUT<br/>Access-Control-Request-Headers: content-type
    S-->>B: 204<br/>Access-Control-Allow-Origin: https://app.example.com<br/>Access-Control-Allow-Methods: GET, PUT<br/>Access-Control-Allow-Headers: content-type<br/>Access-Control-Max-Age: 600
    Note over B: Permission granted (cached 10 min)
    B->>S: PUT /items/1 (actual request)
    S-->>B: 200 + Access-Control-Allow-Origin
    Note over B: JS can read the response
```

**Reading the diagram:** the browser first asks permission with `OPTIONS`. If the server's answer allows the origin, method, and headers, the real request is sent. If any check fails, the browser blocks the response and `fetch` rejects with a `TypeError`.

### Important response headers

| Header | Purpose |
|---|---|
| `Access-Control-Allow-Origin` | Allowed origin (`*` or one exact origin) |
| `Access-Control-Allow-Methods` | Allowed methods (preflight) |
| `Access-Control-Allow-Headers` | Allowed request headers (preflight) |
| `Access-Control-Allow-Credentials: true` | Allow cookies/credentials (cannot be combined with `*` origin) |
| `Access-Control-Expose-Headers` | Response headers JavaScript may read |
| `Access-Control-Max-Age` | How long the preflight result is cached |
| `Vary: Origin` | Needed when the allowed origin depends on the request |

### What CORS is not

- It does **not** protect your server from requests: simple requests still reach the server and can have side effects. Use authentication, CSRF protection, and `SameSite` cookies.
- It does **not** apply to server-to-server calls.

## 4. Code Examples

### Example 1: A request that triggers a preflight

```javascript
// Page at https://app.example.com
const response = await fetch("https://api.example.com/items/1", {
  method: "PUT",
  headers: {
    "Content-Type": "application/json", // non-simple content type → preflight
    Authorization: "Bearer token",      // custom header → preflight
  },
  body: JSON.stringify({ name: "Lamp" }),
});
```

**Explanation:** the browser automatically sends `OPTIONS` first. If the API does not answer the preflight correctly, the console shows a CORS error and `fetch` rejects; JavaScript never sees the response details (for security reasons).

### Example 2: Configuring CORS on a Node.js server (Express)

```javascript
import express from "express";
import cors from "cors";

const app = express();

const allowedOrigins = new Set(["https://app.example.com", "http://localhost:5173"]);

app.use(
  cors({
    origin(origin, callback) {
      // allow same-origin/server-to-server requests (no Origin header) and allow-listed origins
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 600,
  })
);

app.put("/items/:id", express.json(), (req, res) => {
  res.json({ id: req.params.id, ...req.body });
});

// app.listen(3000);
```

**Explanation:** an allow-list is safer than reflecting any origin. The `cors` middleware also answers preflight requests and sets `Vary: Origin`.

### Example 3: Dangerous misconfiguration

```javascript
// ❌ Reflecting any origin while allowing credentials
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  next();
});
```

**Explanation:** this lets **any** website make authenticated requests with the user's cookies **and read the responses**, which defeats the same-origin policy. Browsers reject `*` together with credentials precisely to prevent this; reflecting the origin bypasses that safeguard.

### Example 4: Sending cookies cross-origin

```javascript
// Client
await fetch("https://api.example.com/me", { credentials: "include" });

// Server must respond with:
// Access-Control-Allow-Origin: https://app.example.com   (exact origin, not *)
// Access-Control-Allow-Credentials: true
// And the cookie needs: SameSite=None; Secure (if the sites are cross-site)
```

**Explanation:** credentials require cooperation from both sides and an exact allowed origin.

### Example 5: Development proxy (avoid CORS locally)

```javascript
// vite.config.js
export default {
  server: {
    proxy: {
      "/api": { target: "http://localhost:3000", changeOrigin: true },
    },
  },
};
// The frontend calls fetch("/api/items") on its own origin; the dev server forwards it.
```

**Explanation:** a same-origin proxy (in development, or a reverse proxy like Nginx in production) avoids cross-origin requests entirely.

## 5. Real-World Use Cases

- **SPAs calling APIs** on another subdomain (`app.` → `api.`).
- **Public APIs** allowing `*` for unauthenticated read access (fonts, public data).
- **CDN assets:** fonts and `crossorigin` images used in canvas need CORS headers.
- **Microfrontends** loading resources from several origins.

## 6. Common Interview Follow-Up Questions

**Q: Is CORS a server or browser feature?**
A: The server sends the headers; the browser enforces them.

**Q: Why does Postman/curl work when the browser fails?**
A: They do not enforce the same-origin policy; CORS only applies in browsers.

**Q: Does CORS prevent CSRF?**
A: Not fully. Simple cross-origin POST requests can still be sent with cookies; protect state-changing endpoints with `SameSite` cookies and CSRF tokens.

**Q: Why might a preflight fail even though the actual endpoint works?**
A: The server may not handle `OPTIONS`, or authentication middleware may reject the preflight (preflights carry no credentials).

## 7. Common Mistakes and Best Practices

- **Mistake:** "fixing" CORS with browser extensions or `mode: "no-cors"` (you get an opaque response you cannot read).
- **Mistake:** reflecting arbitrary origins with credentials allowed.
- **Mistake:** requiring authentication on `OPTIONS` requests.
- **Best practice:** use an explicit origin allow-list; set `Vary: Origin`.
- **Best practice:** use `Access-Control-Max-Age` to reduce preflight overhead.

## 8. Key Takeaways

- The same-origin policy blocks reading cross-origin responses; CORS lets servers opt in.
- Origin = scheme + host + port.
- Non-simple requests trigger an `OPTIONS` preflight.
- Browsers enforce CORS; fix it on the server or with a proxy.
- Never combine reflected origins with credentials.

## References

- [MDN: Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)
- [MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy)
- [Fetch Standard: CORS protocol](https://fetch.spec.whatwg.org/#http-cors-protocol)
- [web.dev: Cross-Origin Resource Sharing](https://web.dev/articles/cross-origin-resource-sharing)
- [OWASP: CORS misconfiguration testing](https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/11-Client-side_Testing/07-Testing_Cross_Origin_Resource_Sharing)
