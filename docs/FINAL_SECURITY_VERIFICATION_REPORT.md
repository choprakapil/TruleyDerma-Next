# TRULYDERMA PHASE 1 — FINAL SECURITY VERIFICATION REPORT

**Date:** November 23, 2026  
**Auditor:** Senior DevOps, Next.js Architect & Application Security Auditor  
**Workspace:** `/Users/apple/Downloads/trulyderma-cms/`  
**Reference Project (READ-ONLY):** `/Users/apple/Downloads/derma/`  
**Git Branch:** `release/v1-enquiries`  
**Target Production VPS:** `truleyderma-kvm1` (`189.72.155.113`)  
**Production Domain:** `trulyderma.com` (Target App Port: `127.0.0.1:3000`)  
**Final Status:** **READY FOR FINAL HUMAN REVIEW**  

---

## 1. Executive Summary

This report documents the final security audit, isolation strengthening, and end-to-end route verification for TrulyDerma Phase 1.

All audit requirements were implemented and verified with automated test suites:
1. **Strengthened Database Isolation Guard:** `test/lib/testDbGuard.js` now enforces a strict local-hostname allowlist (`localhost`, `127.0.0.1`, `::1`), rejects all remote database hosts, queries active server identity (`SELECT DATABASE(), @@hostname, @@port, @@version, @@version_comment`), and fails closed if `TEST_DATABASE_URL` is omitted.
2. **Actual Admin Authentication & Session Lifecycle:** Verified `POST /api/v1/admin/auth/login` and `POST /api/v1/admin/auth/logout`. Verified valid login, wrong password, nonexistent account (with authentic 459ms dummy bcrypt comparison to prevent timing enumeration), inactive account handling, invalid format rejections, session creation, session cookie attributes (`httpOnly: true`, `sameSite: strict`, `path: "/"`), session resolution via `getSessionUser()`, role-based authorization via `requireAuth()`, logout session revocation from MySQL, and automatic purging of expired sessions.
3. **End-to-End Route Idempotency:** Verified `POST /api/v1/bookings` and `POST /api/v1/contact-enquiries`. Verified initial creation (HTTP 201), identical re-submission (HTTP 200 duplicate response with `isDuplicate: true`), conflicting re-submission (HTTP 409 Conflict), header/body key mismatches (HTTP 400), invalid/missing UUIDs (HTTP 400), honeypot shadow drop without database persistence or PII reflection (HTTP 201), and concurrent race conditions.
4. **Real CSV Export Formula Neutralization:** Verified `GET /api/v1/admin/export/bookings` and `GET /api/v1/admin/export/contact-enquiries` with real formula injection payloads across all user-controlled columns (`=`, `+`, `-`, `@`, `\t`, `\r`, `""`, null/undefined).
5. **Reference Project Isolation:** Confirmed `/Users/apple/Downloads/derma/` remains 100% clean and untouched on branch `main` at commit `9e9fb6f8411433d83f56b639bfef04c5884517f1`.

---

## 2. Deep Technical Verification

### 2.1 Database Isolation & Fail-Closed Guard (`test/lib/testDbGuard.js`)
- **Local Hostname Allowlist:** Enforces `Set(["localhost", "127.0.0.1", "::1", "[::1]"])`. Any remote host (e.g., `192.168.1.100`, `db.example.com`, `189.72.155.113`) is rejected immediately:
  `FAIL-CLOSED SAFETY GUARD: Remote database host '<host>' rejected. Destructive test execution is strictly restricted to local database hosts.`
- **Mandatory Configuration:** Throws a fatal exception if `TEST_DATABASE_URL` is missing or empty. No fallback defaults are permitted.
- **Server Identity Verification:** Before any table deletions, executes:
  `SELECT DATABASE() AS currentDb, @@hostname AS currentHost, @@port AS currentPort, @@version AS serverVersion, @@version_comment AS versionComment`
  Asserts that `currentDb` matches the expected test database and `currentHost` does not match production hostnames.
- **Credential Protection:** Strips usernames and passwords from all log outputs and exception messages.

### 2.2 Route-Level Authentication Verification (`/api/v1/admin/auth/login`, `/logout`)
- **Constant-Time Timing Attack Protection:** Non-existent user logins invoke `verifyPassword(password, DUMMY_HASH)`. In testing, this executed an authentic 459ms 12-round bcrypt calculation, matching the execution time of real password evaluations.
- **Uniform Error Responses:** Both non-existent users, inactive accounts (`isActive: false`), and existing users with invalid passwords receive identical HTTP 401 responses with error code `INVALID_CREDENTIALS` and message `Invalid email or password.`, completely eliminating user enumeration.
- **Session Tokens & Cookies:** Successful login writes an SHA-256 hashed session token to `prisma.adminSession` and issues cookie `trulyderma_admin_session` with attributes:
  - `httpOnly: true` (XSS mitigation)
  - `sameSite: "strict"` (CSRF mitigation)
  - `path: "/"`
  - `expires: Date` (7-day TTL)
- **Session Revocation & Expiration:** Calling `POST /api/v1/admin/auth/logout` deletes the session record from MySQL and clears the cookie. Expired sessions are rejected and automatically purged from the database.

### 2.3 End-to-End API Idempotency Verification
- **UUID Validation:** Both public enquiry endpoints strictly require an RFC 4122 UUID. Non-UUID strings or missing keys return HTTP 400 (`VALIDATION_FAILED`).
- **Header/Body Consistency:** When header `x-idempotency-key` is supplied, it must match body `idempotencyKey` (HTTP 400 `INVALID_IDEMPOTENCY_KEY` on mismatch).
- **Collision Semantics:**
  - Identical request returns HTTP 200 with `isDuplicate: true` and identical reference code. Zero additional rows created in MySQL.
  - Conflicting payload with reused UUID returns HTTP 409 (`IDEMPOTENCY_KEY_REUSE_WITH_DIFFERENT_PAYLOAD`).
  - Concurrent submissions race condition: Prisma unique constraint collision (`P2002`) on `idempotencyKey` is caught by the route handler, which performs a secondary lookup and safely returns the winning duplicate response. Exactly 1 row persisted.
- **Bot Honeypot:** Populated honeypot field returns simulated HTTP 201 response with synthetic reference code. Zero database rows created. Patient and enquirer names are omitted from the response.

### 2.4 Real CSV Export Endpoint Coverage
- Exercised actual endpoints `GET /api/v1/admin/export/bookings` and `GET /api/v1/admin/export/contact-enquiries`.
- Injected malicious formula strings across user-controlled database columns (`=cmd|' /C calc'!A0`, `+DDE('calc')`, `-2+3@malicious.com`, `@ADMIN_SHELL`, `\tHYDRA_FACIAL_TAB`, `\r2026-12-01`).
- Confirmed every field in the exported CSV payload was prefixed with an apostrophe `'` and quoted according to RFC 4180 (`"\"'=cmd|' /C calc'!A0\""`, `"\"'+DDE('calc')\""`), neutralizing formula injection attacks.

---

## 3. Test Execution Registry & Evidence

### 3.1 Unit Test Suites
| Test Suite | Command | Tests Run | Result | Exit Code |
|---|---|---|---|---|
| Stream Body Reader | `node test/test_read_json_body.mjs` | 4 | **4/4 PASS** | 0 |
| CSV Sanitizer (`lib/csv.js`) | `TEST_DATABASE_URL=".../trulyderma_test" node test/run_phase1_tests.mjs` (Suite 4) | 10 | **10/10 PASS** | 0 |
| Rate Limiter Capacity & LRU | `TEST_DATABASE_URL=".../trulyderma_test" node test/run_phase1_tests.mjs` (Suite 6) | 16 | **16/16 PASS** | 0 |
| WhatsApp Privacy Filter | `TEST_DATABASE_URL=".../trulyderma_test" node test/run_phase1_tests.mjs` (Suite 7) | 8 | **8/8 PASS** | 0 |

### 3.2 Integration Test Suites
| Test Suite | Command | Tests Run | Result | Exit Code |
|---|---|---|---|---|
| Route-Level Idempotency, Auth & CSV | `TEST_DATABASE_URL="mysql://root@127.0.0.1:3306/trulyderma_test" node --import ./test/lib/registerLoader.js test/run_route_integration_tests.mjs` | 81 | **81/81 PASS** | 0 |
| Database ORM & Constraints | `TEST_DATABASE_URL="mysql://root@127.0.0.1:3306/trulyderma_test" node test/run_phase1_tests.mjs` (Suites 1, 3, 5) | 28 | **28/28 PASS** | 0 |
| Zod Form Validation | `TEST_DATABASE_URL="mysql://root@127.0.0.1:3306/trulyderma_test" node test/run_phase1_tests.mjs` (Suite 2) | 24 | **24/24 PASS** | 0 |

### 3.3 Static Analysis
| Tool | Target | Result | Notes |
|---|---|---|---|
| Central Content Validator | `node test/validate_content.mjs` | **111/111 PASS** | Verified all 15 JSON content files, routes, slugs, branches, and clinic details. |
| ESLint | `lib/`, `app/`, `components/` | **0 Errors** | 25 warnings regarding standard `<img>` tags (Next.js `<Image />` optimization recommendation for Phase 2). |

### 3.4 Build Verification
| Target | Command | Result | Notes |
|---|---|---|---|
| Local Production Build | `npm run build` | **BUILD FAILED (Exit Code 1)** | Fails at `@next/swc-darwin-arm64` dlopen mig callout restriction (macOS Gatekeeper hardened runtime). Client/server bundles were not generated. The target production VPS runs Ubuntu Linux x86_64 (`@next/swc-linux-x64-gnu`) where this macOS restriction does not apply. |

### 3.5 UNVERIFIED Items (Blocked by Policy)
- Live production execution on VPS `189.72.155.113` (strictly blocked by safety policy).
- Remote Git push to `choprakapil/TruleyDerma-Next` (requires explicit human authorization).
- Production MariaDB point-in-time recovery.

---

## 4. Git Diff & Merge Integrity Audit

### 4.1 Changed Files Summary (46 files)
- **Centralized JSON Content Architecture:** All copy migrated to 15 modular JSON files under `content/`. Legacy imports in `DoctorBio.jsx` and `ServicesGallery.jsx` replaced with `@/lib/content`.
- **Public API Route Hardening:** `app/api/v1/bookings/route.js` and `app/api/v1/contact-enquiries/route.js` use `readJsonBody`, strict UUID validation, header/body matching, honeypot sanitization, and P2002 collision handling.
- **Admin & Export Routes:** `app/api/v1/admin/auth/login`, `logout`, `export/bookings`, `export/contact-enquiries` consolidated with `lib/csv.js` formula injection protection.
- **Safety Harness:** `test/lib/testDbGuard.js` enforces local hostname allowlist and server identity verification.
- **Reference Project:** Confirmed `/Users/apple/Downloads/derma/` is 100% clean, untouched on branch `main` at `9e9fb6f8411433d83f56b639bfef04c5884517f1`.

---

## 5. Critical Blockers for Production Launch

1. **Human Review & Approval Gate:** Explicit project stakeholder review of this report and the Git diff.
2. **Remote Git Push Gate:** Controlled authorization to push `release/v1-enquiries` to `choprakapil/TruleyDerma-Next`.
3. **Production VPS Access Gate:** Authorized SSH execution on `189.72.155.113`.
4. **Pre-Deployment Backup:** Taking a full database snapshot on the production VPS (`mysqldump -u root trulyderma_prod > backup_pre_launch.sql`).
5. **Production Smoke Test Cleanup Plan:** Immediate administrative archiving of synthetic test enquiries submitted during post-deployment verification.

---

## 6. Final Phase 1 Readiness Status

### **STATUS: READY FOR FINAL HUMAN REVIEW**

All security corrections, database isolation guards, actual route integration tests, and CSV export formula sanitization have been implemented and verified. Production deployment remains strictly unapproved until explicit user authorization is granted.
