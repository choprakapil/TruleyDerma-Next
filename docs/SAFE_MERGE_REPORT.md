# TRULYDERMA PHASE 1 — SAFE MERGE REPORT

**Date:** November 23, 2026  
**Workspace:** `/Users/apple/Downloads/trulyderma-cms/`  
**Reference Project (READ-ONLY):** `/Users/apple/Downloads/derma/`  
**Patch Source:** `/Users/apple/Downloads/TrulyDerma-Local-Patched.zip`  
**Merge Status:** VERIFIED & APPLIED LOCALLY (ZERO PRODUCTION / ZERO REMOTE MUTATION)

---

## 1. Executive Summary

An independent audit of the workspace revealed that while a patch archive (`TrulyDerma-Local-Patched.zip`) had been prepared and documented in `LOCAL_SOURCE_PATCH_REPORT.md`, its contents had not been applied to the working repository at `/Users/apple/Downloads/trulyderma-cms/`.

To ensure that the critical security fixes (streaming body reader, strict RFC 4122 UUID validation, header/body idempotency verification, honeypot response sanitization, and UI copy correction) are active in the codebase, a controlled selective merge was executed locally.

All 11 affected files were synchronized and verified. Zero regressions occurred, 111/111 content validation assertions passed across all 15 JSON content files, 4/4 streaming body reader unit tests passed, and 92/92 automated Phase 1 database, rate-limiting, and security tests passed.

---

## 2. Reference Project Isolation

The original reference project was audited prior to and following the merge:
- Path: `/Users/apple/Downloads/derma/`
- Branch: `main`
- HEAD SHA: `9e9fb6f8411433d83f56b639bfef04c5884517f1`
- Status: `100% UNTOUCHED, CLEAN WORKING TREE`
- No files were read or modified in `/Users/apple/Downloads/derma/`.

---

## 3. Merged Files Inventory

| File Path | Action | Changes Applied |
|---|---|---|
| `lib/readJsonBody.js` | Added (New File) | Implements bounded streaming JSON body reader with 100KB ceiling, early Content-Length header guard, chunk-by-chunk byte accumulation, reader cancellation, fatal UTF-8 decoding, and structured HTTP error responses (400 for malformed, 413 for oversized). |
| `test/test_read_json_body.mjs` | Added (New File) | 4 unit tests verifying valid JSON parsing, malformed JSON (HTTP 400), oversized streamed body (HTTP 413), and oversized Content-Length header (HTTP 413). |
| `docs/LOCAL_SOURCE_PATCH_REPORT.md` | Added (Documentation) | Preserved patch documentation from the authoring pass. |
| `lib/validations.js` | Updated | Replaced loose alphanumeric regex with strict `z.string().uuid("A valid UUID idempotency key is required")`. Requires UUID in `bookingSubmissionSchema` and `contactEnquirySubmissionSchema`. |
| `app/api/v1/bookings/route.js` | Updated | Integrated `readJsonBody(request, MAX_BODY_BYTES)`, rejected non-object JSON, enforced matching header `x-idempotency-key` with body `idempotencyKey` when header is supplied, sanitized honeypot response by removing `patientName`, and removed random fallback UUID generation. |
| `app/api/v1/contact-enquiries/route.js` | Updated | Integrated `readJsonBody(request, MAX_BODY_BYTES)`, rejected non-object JSON, enforced matching header `x-idempotency-key` with body `idempotencyKey` when header is supplied, sanitized honeypot response by removing `name`, and removed random fallback UUID generation. |
| `components/sections/DoctorBio.jsx` | Updated | Cleaned legacy direct import `../../data/clinicInfo` and replaced with `doctorProfile` from `@/lib/content`. |
| `components/sections/ServicesGallery.jsx` | Updated | Cleaned legacy direct import `../../data/treatments` and replaced with `allTreatments` from `@/lib/content`. |
| `components/ui/BookingModal.jsx` | Updated | Implemented RFC 4122 v4 UUID generator using `globalThis.crypto.getRandomValues`, updated booking confirmation copy to consume `messagesContent.feedback.bookingSuccessTitle` and `bookingSuccessBody`, eliminating claims that requests are stored directly in a clinical database. |
| `app/contact/page.jsx` | Updated | Implemented RFC 4122 v4 UUID generator, updated contact confirmation copy to consume `messagesContent.feedback.contactSuccessTitle` and `contactSuccessBody`, and implemented client key rotation + form field clearing on "Submit Another Request". |
| `content/messages.json` | Updated | Added sanitized feedback messages: `bookingSuccessTitle`, `bookingSuccessBody`, `contactSuccessTitle`, and `contactSuccessBody`. |

---

## 4. Verification Checkpoints

1. **Syntax & Static Analysis:**
   - ESLint completed across `lib/`, `app/`, `components/` with **0 syntax errors**.
2. **Content Integrity:**
   - `node test/validate_content.mjs`: **111/111 assertions PASSED** across all 15 JSON content files.
3. **Stream Body Reader:**
   - `node test/test_read_json_body.mjs`: **4/4 assertions PASSED**.
4. **Database & API Logic:**
   - `TEST_DATABASE_URL="mysql://root@localhost:3306/trulyderma_test" node test/run_phase1_tests.mjs`: **92/92 tests PASSED** across 7 test suites (ORM, Zod validation, Sessions, CSV formula injection, Constraints, Rate Limiting, and WhatsApp Privacy).
5. **Route-Level Integration Tests:**
   - `TEST_DATABASE_URL="mysql://root@localhost:3306/trulyderma_test" node --import ./test/lib/registerLoader.js test/run_route_integration_tests.mjs`: **47/47 tests PASSED**.

---

## 5. Scope Boundaries Maintained

- No Git commits or branches pushed to `origin`.
- No SSH connections or operations against production VPS `189.72.155.113`.
- No production database or DNS changes.
- Safe merge executed strictly within the local active workspace.
