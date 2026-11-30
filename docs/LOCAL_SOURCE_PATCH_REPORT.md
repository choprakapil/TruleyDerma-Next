# TrulyDerma Phase 1 — Local Source Patch Report

**Scope:** Local source-only patch based on the uploaded `Archive.zip`.

**Safety:** The archive was extracted into a separate working copy. `.git`, `.env`, dependency folders, build output, and macOS metadata were excluded. No production host, database, DNS, SSL, HestiaCP, Nginx, PM2, or GitHub operations were performed. The original `/derma/` project was not accessed.

## Changes made

### API request parsing
- Added `lib/readJsonBody.js` to enforce the 100 KB request limit while reading the stream, rather than buffering the complete body first.
- Rejects an oversized `Content-Length` early when supplied, but still enforces the limit against actual streamed bytes.
- Returns controlled HTTP 400 responses for malformed JSON and HTTP 413 for oversized requests.
- Both public enquiry routes now use this helper and reject non-object JSON bodies.

### Idempotency
- Changed `idempotencyKeySchema` to require an RFC 4122 UUID.
- Both public API routes validate that the optional header, when supplied, matches the validated body key. The schema validates the body key even when the header is present.
- Removed server-generated fallback idempotency keys from both routes. The client must supply a stable key for each logical submission.
- Updated client UUID fallback generation to use the Web Crypto API and produce a UUID v4; no `Math.random()` fallback remains.
- Contact form now rotates the key and clears personal form fields when the user chooses “Submit Another Request”. Retries of the same submission retain the existing key.

### Honeypot response and user messaging
- Removed patient name/name fields from honeypot API responses.
- Removed UI statements claiming a request was saved to the clinical database. The user-facing text now says the team will contact them about the request.
- Moved the corrected contact and booking success copy into `content/messages.json` and consumed it through the central content loader.

### Content imports
- Replaced the legacy `data/clinicInfo` import in `components/sections/DoctorBio.jsx` with `doctorProfile` from `lib/content.js`.
- Replaced the legacy `data/treatments` import in `components/sections/ServicesGallery.jsx` with `allTreatments` from `lib/content.js`.

### Tests added
- Added `test/test_read_json_body.mjs` for valid JSON, malformed JSON, oversized streamed body, and oversized Content-Length cases.

## Local verification performed

| Check | Result |
|---|---|
| Content JSON validator | 111/111 passed |
| Bounded body reader tests | 4/4 passed |
| JavaScript syntax checks | Passed for changed `.js` files |
| Production build | Not run successfully; dependencies are not installed in this isolated review copy |
| JSX compilation | Not verified; no local Next/Babel dependency installation was performed |
| Database integration tests | Not run; the existing suite defaults to a database it clears before execution |
| Browser/E2E tests | Not run |
| PM2 rollback / restore / PITR | Not verified |

## Remaining work — do not deploy yet

1. Complete JSON extraction of remaining hardcoded visible copy across all routes and components. Known candidates from the source review include `app/contact/page.jsx`, `app/treatments/page.jsx`, `app/blogs/page.jsx`, `app/privacy-policy/page.jsx`, `app/terms-of-service/page.jsx`, `components/ui/BookingModal.jsx`, and `components/sections/DoctorBio.jsx` / `ServicesGallery.jsx`. This patch centralizes only the success copy it touched; it does **not** claim that all website copy is now in JSON.
2. Make reference-code uniqueness collision handling retry the actual insert transaction, not only pre-check availability. A collision between pre-check and insert is still possible and currently returns a safe error.
3. Review the existing P2002 race handlers so a secondary database lookup failure cannot escape the error handler.
4. Add route-level tests for UUID/header mismatch, invalid/missing keys, duplicate payloads, changed payloads, and concurrent requests.
5. Run Prisma validation and database integration tests against a newly created, disposable database only.
6. Install dependencies from the lockfile in a controlled local environment, run JSX compilation, and complete `next build`.
7. Complete browser verification and isolated Ubuntu PM2 rollback testing.
8. Independently verify backup/restore and production MariaDB PITR only under a separately approved operational plan.

## Release status

`PHASE1_IMPLEMENTATION_COMPLETE_PENDING_REVIEW`

This is a local patch, not deployment approval. Production remains untouched and unverified.
