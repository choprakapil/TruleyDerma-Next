# TrulyDerma Phase 1: Authentication & Security Architecture Report

## 1. Authentication Design Principles
The administrative operations portal at `/admin` is protected by a multi-layered cryptographic security model designed according to OWASP guidelines:

1. **No Client-Side JWTs in LocalStorage:** Avoids XSS token theft vectors.
2. **HTTP-Only, Secure, SameSite Cookies:** Session cookies are inaccessible to browser JavaScript.
3. **Database-Backed Stateful Sessions:** Every session token is tracked in the database and can be immediately revoked (e.g. on logout or compromised account detection).
4. **Token Hash Storage:** Raw session tokens are never stored in plaintext in the database. Instead, only the SHA-256 digest is stored (`tokenHash`).
5. **High-Cost Password Hashing:** Passwords are encrypted using bcrypt with 12 salt rounds (or Argon2id).

---

## 2. Token Lifecycle & Session Flow

```
[Staff Browser]                     [Next.js Server]                     [Database]
       |                                   |                                  |
       |--- POST /api/v1/admin/auth/login ->|                                  |
       |    { email, password }            |--- Find user by email ---------->|
       |                                   |<-- Return user record -----------|
       |                                   |    (Verify bcrypt hash)          |
       |                                   |                                  |
       |                                   |    Generate 32-byte hex token    |
       |                                   |    Compute SHA-256 hash          |
       |                                   |--- Insert AdminSession --------->|
       |                                   |<-- Session confirmed ------------|
       |                                   |                                  |
       |<-- Set-Cookie: td_admin_session ---|                                  |
       |    (HttpOnly, Secure, SameSite)   |                                  |
```

---

## 3. Cookie Configuration
- **Cookie Name:** `td_admin_session`
- **HttpOnly:** `true` (Cannot be read via `document.cookie`)
- **Secure:** `process.env.NODE_ENV === "production"` (Sent only over TLS/HTTPS in production)
- **SameSite:** `Lax` (Prevents Cross-Site Request Forgery while allowing standard top-level navigation)
- **MaxAge:** `7 * 24 * 60 * 60` (7 days)
- **Path:** `/`

---

## 4. Role-Based Access Control (RBAC)
Three distinct access levels are supported:
- `SUPER_ADMIN`: Full access to dashboard, bookings, enquiries, notes, CSV exports, user management, and audit logs.
- `RECEPTION_STAFF`: Access to dashboard, viewing and updating bookings and enquiries, recording follow-up notes, and CSV exports.
- `VIEWER`: Read-only reporting access.

Route authorization is enforced on the server in `lib/auth.js` via `requireAuth(allowedRoles)`. Unauthenticated requests return `401 Unauthorized`; insufficient roles return `403 Forbidden`.

---

## 5. Middleware Edge Protection
Next.js Edge Middleware (`middleware.js`) intercepts all requests matching `/admin/:path*` (except `/admin/login`). If the `td_admin_session` cookie is absent, it immediately redirects the user to `/admin/login?from=...`, minimizing unnecessary server load.
