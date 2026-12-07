# Question 47: XSS, CSRF, and Secure Input Handling

## 1. Interview Question

Explain Cross-Site Scripting (XSS) and Cross-Site Request Forgery (CSRF). What are the types of XSS, which JavaScript APIs are dangerous sinks, and how do output encoding, sanitization, Content Security Policy, and Trusted Types defend against it? How do SameSite cookies, CSRF tokens, and origin checks prevent CSRF? How should input be validated on the server?

## 2. Short Interview Answer

**XSS** lets an attacker **run their JavaScript in your origin**, giving it access to the DOM, the user's session, and any action the user can perform. Types: **stored** (payload saved in the database and shown to other users), **reflected** (payload in a URL or request echoed in the response), and **DOM-based** (client-side JavaScript moves untrusted data from a **source**, like `location.hash`, into a dangerous **sink**, like `innerHTML`, `eval`, `setTimeout(string)`, `document.write`, or `javascript:` URLs). Defenses: **contextual output encoding** (frameworks like React escape text by default), using **safe APIs** (`textContent`, `setAttribute` for non-URL attributes), **sanitizing** HTML that must be rendered (DOMPurify), validating URL schemes, a strict **Content Security Policy** (nonces/hashes, no `unsafe-inline`), and **Trusted Types** to lock down sinks. **HttpOnly cookies** limit (but don't prevent) the damage. **CSRF** tricks a logged-in user's browser into sending an **unwanted state-changing request** to your site, which the browser authenticates with cookies automatically. Defenses: **`SameSite=Lax`/`Strict` cookies** (Lax is the default in modern browsers), **anti-CSRF tokens** (synchronizer or double-submit), **checking `Origin`/`Sec-Fetch-Site` headers**, never using `GET` for state changes, and re-authentication for sensitive actions. All input must be **validated on the server** (types, lengths, formats, allowlists) because client-side validation is only a UX feature.

## 3. Detailed Explanation

### DOM-based XSS: sources to sinks

```mermaid
flowchart LR
    subgraph Sources["Untrusted sources"]
        S1["location.hash / search"]
        S2["postMessage data"]
        S3["API responses with user content"]
        S4["localStorage values"]
    end
    subgraph Sinks["Dangerous sinks"]
        K1["innerHTML / outerHTML /<br/>insertAdjacentHTML"]
        K2["eval / new Function /<br/>setTimeout(string)"]
        K3["href/src = 'javascript:…'"]
        K4["React dangerouslySetInnerHTML"]
    end
    subgraph Safe["Safe alternatives"]
        F1["textContent / innerText"]
        F2["DOMPurify.sanitize() + Trusted Types"]
        F3["URL parse + allowlist https:"]
    end
    S1 --> K1
    S2 --> K2
    S3 --> K4
    S4 --> K3
    K1 -.->|"replace with"| F1
    K4 -.->|"replace with"| F2
    K3 -.->|"replace with"| F3

    classDef src fill:#fde68a,stroke:#b45309,color:#000
    classDef sink fill:#fecaca,stroke:#b91c1c,color:#000
    classDef safe fill:#bbf7d0,stroke:#15803d,color:#000
    class S1,S2,S3,S4 src
    class K1,K2,K3,K4 sink
    class F1,F2,F3 safe
```

**Reading the diagram:** DOM XSS happens when data flows from a source to a sink without encoding or sanitization. The fix is to use a safe sink (green) or sanitize before reaching a dangerous one.

### CSRF attack flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User's browser
    participant E as evil.example
    participant B as bank.example
    U->>B: Log in → Set-Cookie: session=abc
    U->>E: Visit attacker page
    E-->>U: Auto-submitting form: POST bank.example/transfer
    U->>B: POST /transfer (browser attaches session cookie)
    alt No defenses
        B-->>U: 200 Transfer completed ❌
    else SameSite=Lax cookie / CSRF token / Origin check
        B-->>U: 403 Forbidden ✅
    end
```

**Reading the diagram:** the attacker never sees the cookie; they rely on the browser attaching it to a cross-site request. Defenses either stop the cookie from being sent cross-site (SameSite) or require proof that the request came from your own pages (tokens, origin headers).

### Defense summary

| Threat | Primary defenses | Secondary defenses |
|---|---|---|
| Stored/reflected XSS | Contextual output encoding, templating auto-escaping | CSP with nonces, input validation |
| DOM XSS | Safe sinks (`textContent`), sanitization | Trusted Types, CSP |
| Session theft via XSS | HttpOnly + Secure cookies | Short sessions, token binding |
| CSRF | SameSite cookies, CSRF tokens | `Origin`/`Sec-Fetch-Site` checks, re-auth |
| Invalid/malicious input | Server-side schema validation | Client-side validation for UX |

## 4. Code Examples

### Example 1: DOM XSS and the safe alternative

```javascript
// Simulated untrusted input (e.g. from location.hash or an API)
const userInput = `<img src=x onerror="alert('stolen ' + document.cookie)">`;

// ❌ Vulnerable: HTML is parsed and the onerror handler runs
// commentElement.innerHTML = userInput;

// ✅ Safe: rendered as text, never parsed as HTML
// commentElement.textContent = userInput;

// ✅ When building strings for HTML contexts on the server, encode
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

console.log(escapeHtml(userInput));
// &lt;img src=x onerror=&quot;alert(&#39;stolen &#39; + document.cookie)&quot;&gt;
```

**Explanation:** encoding must match the **context**: HTML body, attribute, URL, JavaScript, and CSS contexts all have different rules. Prefer templating systems and frameworks that encode automatically, and avoid inserting data into script or style contexts.

### Example 2: Sanitizing rich HTML and validating URLs

```javascript
// Browser code using DOMPurify for user-authored rich text
import DOMPurify from "dompurify";

function renderComment(container, html) {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["b", "i", "em", "strong", "a", "p", "ul", "li", "code"],
    ALLOWED_ATTR: ["href"],
  });
  container.innerHTML = clean; // sanitized output only
}

// Validating user-provided links: block javascript:, data:, etc.
function safeHref(input, base = "https://example.com") {
  try {
    const url = new URL(input, base);
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

console.log(safeHref("javascript:alert(1)"));     // "#"
console.log(safeHref("  JaVaScRiPt:alert(1)"));   // "#" (URL parsing normalizes)
console.log(safeHref("/profile/42"));             // "https://example.com/profile/42"
```

**Explanation:** never write your own HTML sanitizer with regexes; HTML parsing has too many edge cases. Frameworks don't protect `href` values: React escapes text but `<a href={userUrl}>` with a `javascript:` URL can still execute (React warns about this). Parse URLs and allowlist schemes.

### Example 3: Content Security Policy with nonces (Express)

```javascript
import crypto from "node:crypto";
import express from "express";

const app = express();

app.use((req, res, next) => {
  const nonce = crypto.randomBytes(16).toString("base64");
  res.locals.nonce = nonce;
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `script-src 'nonce-${nonce}' 'strict-dynamic'`, // only scripts carrying this nonce (and what they load)
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",                       // clickjacking protection
      "require-trusted-types-for 'script'",           // enforce Trusted Types for DOM sinks
    ].join("; ")
  );
  next();
});

app.get("/", (req, res) => {
  res.send(`<!doctype html><script nonce="${res.locals.nonce}" src="/app.js"></script>`);
});
```

**Explanation:** with a nonce-based CSP, injected `<script>` tags and inline event handlers (`onerror=`) don't run because they lack the per-response nonce. `require-trusted-types-for 'script'` makes the browser reject strings assigned to sinks like `innerHTML` unless they pass through a Trusted Types policy. Roll out with `Content-Security-Policy-Report-Only` first.

### Example 4: CSRF protection: SameSite cookies, origin checks, and tokens

```javascript
import crypto from "node:crypto";

// 1) Session cookie attributes
const sessionCookie = (id) =>
  `session=${id}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600`;

// 2) Origin / Fetch Metadata check for state-changing requests
function isSameOriginRequest(headers, allowedOrigin) {
  const site = headers["sec-fetch-site"];
  if (site) return site === "same-origin" || site === "none"; // "none": user typed URL/bookmark
  const origin = headers.origin ?? headers.referer;
  return origin ? new URL(origin).origin === allowedOrigin : false;
}

// 3) Synchronizer token bound to the session
const csrfTokens = new Map(); // sessionId → token
function issueCsrfToken(sessionId) {
  const token = crypto.randomBytes(32).toString("hex");
  csrfTokens.set(sessionId, token);
  return token;
}
function verifyCsrfToken(sessionId, submitted) {
  const expected = csrfTokens.get(sessionId);
  if (!expected || typeof submitted !== "string" || submitted.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(submitted));
}

const token = issueCsrfToken("s1");
console.log(sessionCookie("s1").includes("SameSite=Lax"));                                    // true
console.log(isSameOriginRequest({ "sec-fetch-site": "cross-site" }, "https://bank.example"));  // false
console.log(isSameOriginRequest({ origin: "https://bank.example" }, "https://bank.example"));  // true
console.log(verifyCsrfToken("s1", token), verifyCsrfToken("s1", "forged"));                  // true false
```

**Explanation:** `SameSite=Lax` stops cookies on cross-site POSTs, iframes, and fetches (but still sends them on top-level GET navigations, so GET must never change state). Origin/Fetch Metadata checks reject cross-site requests cheaply. Tokens add defense in depth, especially for older browsers or same-site attacks from subdomains. Use `timingSafeEqual` to compare secrets.

### Example 5: Server-side input validation with a schema

```javascript
import { z } from "zod";

const CreateUserSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    displayName: z.string().trim().min(1).max(50).regex(/^[\p{L}\p{N} _.-]+$/u, "Invalid characters"),
    age: z.number().int().min(13).max(130).optional(),
    role: z.enum(["user", "editor"]).default("user"), // never let clients pick "admin"
  })
  .strict(); // reject unknown keys (also blocks __proto__ tricks)

const result = CreateUserSchema.safeParse({
  email: "  ADA@Example.com ",
  displayName: "Ada <script>",
  role: "admin",
  isAdmin: true,
});

console.log(result.success); // false
console.log(result.error.issues.map((issue) => issue.path.join(".") || issue.code));
// e.g. ['displayName', 'role', 'unrecognized_keys']
```

**Explanation:** validate type, length, format, and allowed values with an **allowlist** approach, and reject unexpected fields (preventing mass-assignment like `isAdmin: true`). Validation complements output encoding but doesn't replace it: valid data can still be dangerous in the wrong context.

## 5. Real-World Use Cases

- **User-generated content:** comments, profiles, markdown rendering with sanitization.
- **Single-page apps:** avoiding `dangerouslySetInnerHTML` and `v-html` with untrusted data.
- **Authentication systems:** cookie flags, CSRF tokens in forms, re-auth for password changes.
- **APIs:** schema validation (Zod, Joi, Ajv) on every endpoint.
- **Security headers:** CSP, Trusted Types, `X-Content-Type-Options`, `frame-ancestors`.

## 6. Common Interview Follow-Up Questions

**Q: Does React prevent XSS?**
A: It escapes text content by default, but not `dangerouslySetInnerHTML`, `javascript:` URLs in `href`, server-rendered injection mistakes, or vulnerable third-party code.

**Q: Do HttpOnly cookies prevent XSS?**
A: No. They prevent JavaScript from reading the cookie, but an XSS payload can still make authenticated requests as the user.

**Q: Is CSRF a concern for APIs using bearer tokens in headers?**
A: Much less, because browsers don't attach `Authorization` headers automatically; cookie-authenticated APIs are the main CSRF concern.

**Q: What's the difference between XSS and CSRF?**
A: XSS runs attacker code in your origin; CSRF makes the victim's browser send a forged request without running code in your origin.

## 7. Common Mistakes and Best Practices

- **Mistake:** writing regex-based sanitizers or blacklists.
- **Mistake:** trusting client-side validation.
- **Mistake:** state-changing GET endpoints.
- **Mistake:** CSP with `'unsafe-inline'` scripts (defeats much of its purpose).
- **Best practice:** encode by context; sanitize rich HTML with a vetted library.
- **Best practice:** SameSite + HttpOnly + Secure cookies, plus origin checks or tokens.
- **Best practice:** strict server-side schemas with allowlists.

## 8. Key Takeaways

- XSS runs attacker JavaScript in your origin; avoid dangerous sinks and encode output.
- DOMPurify, CSP with nonces, and Trusted Types provide layered XSS defense.
- CSRF abuses automatic cookie sending; SameSite, tokens, and origin checks stop it.
- Validate all input on the server with strict schemas.
- Security is layered: no single control is sufficient.

## References

- [OWASP: Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [OWASP: DOM based XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html)
- [OWASP: Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [MDN: Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [web.dev: Trusted Types](https://web.dev/articles/trusted-types)
- [GitHub: DOMPurify](https://github.com/cure53/DOMPurify)
