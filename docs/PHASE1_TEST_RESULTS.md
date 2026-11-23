# TrulyDerma Phase 1: Test Results & Execution Evidence

## 1. Test Run Metadata
- **Execution Date:** 2026-11-23 13:13:26 IST
- **Environment:** macOS Local Workspace (`/Users/apple/Downloads/trulyderma-cms`)
- **Database Target:** `mysql://root@localhost:3306/trulyderma_test`
- **Node.js Version:** v22.23.3
- **Prisma Client Version:** 6.4.0
- **Total Tests Executed:** 30
- **Passed:** 30 (100%)
- **Failed:** 0 (0%)
- **Build Status:** Next.js production build succeeded with exit code 0 (34 static pages generated, dynamic routes compiled).

---

## 2. Console Output Log
```text
=======================================================
   TRULYDERMA PHASE 1 AUTOMATED COMPREHENSIVE TEST SUITE
=======================================================

▶ SUITE 1: Database ORM & Persistence
  ✅ PASS: AdminUser created in database with UUID
  ✅ PASS: Password verified via bcrypt 12-round hash
  ✅ PASS: Incorrect password strictly rejected
  ✅ PASS: Generated reference code format starts with TD-
  ✅ PASS: Booking successfully persisted to database
  ✅ PASS: Booking status updated to CONTACTED
  ✅ PASS: ContactEnquiry successfully persisted to database
  ✅ PASS: Internal note linked to Booking
  ✅ PASS: Internal note linked to ContactEnquiry
  ✅ PASS: Audit log created with entity relation

▶ SUITE 2: Zod Validation & Anti-Spam Security
  ✅ PASS: Valid booking payload passes Zod validation
  ✅ PASS: Honeypot filled by bot is caught and rejected
  ✅ PASS: Invalid short phone number rejected
  ✅ PASS: Phone with alphabets rejected
  ✅ PASS: Standard Indian mobile formats (+91, 0, spaces, dashes) correctly accepted
  ✅ PASS: Valid contact enquiry payload passes validation
  ✅ PASS: Contact enquiry bot honeypot rejected
  ✅ PASS: Enquiry with missing name rejected
  ✅ PASS: Note with bookingId accepted
  ✅ PASS: Note with BOTH bookingId and contactEnquiryId rejected
  ✅ PASS: Note with NEITHER bookingId nor contactEnquiryId rejected

▶ SUITE 3: Authentication & Session Token Lifecycle
  ✅ PASS: Session created with SHA-256 hashed token
  ✅ PASS: Active session resolved to authentic user profile
  ✅ PASS: Revoked session deleted from database (logout enforced)
  ✅ PASS: Expired session query strictly filters out stale tokens

▶ SUITE 4: CSV Export & Formula Injection Prevention
  ✅ PASS: Normal string correctly quoted
  ✅ PASS: Formula injection with '=' neutralized with leading single quote
  ✅ PASS: Formula injection with '+' neutralized with leading single quote
  ✅ PASS: Formula injection with '@' neutralized with leading single quote
  ✅ PASS: Double quotes properly escaped as double-double quotes

=======================================================
TEST RUN COMPLETE: 30/30 PASSED, 0 FAILED
=======================================================
```

---

## 3. Production Build Output Log
```text
> derma@0.1.0 build
> next build

  ▲ Next.js 14.2.21
  - Environments: .env

   Creating an optimized production build ...
 ✓ Compiled successfully
   Linting and checking validity of types     ✓ Linting and checking validity of types 
   Collecting page data     ✓ Collecting page data 
 ✓ Generating static pages (34/34)
   Collecting build traces     ✓ Collecting build traces 
   Finalizing page optimization     ✓ Finalizing page optimization 

Route (app)                                                       Size     First Load JS
┌ ○ /                                                             38.4 kB         244 kB
├ ○ /_not-found                                                   873 B            88 kB
├ ○ /about-us                                                     5.67 kB         178 kB
├ ○ /admin/bookings                                               5.95 kB        93.1 kB
├ ○ /admin/dashboard                                              3.33 kB        97.3 kB
├ ○ /admin/enquiries                                              5.73 kB        92.9 kB
├ ○ /admin/login                                                  2.74 kB        89.9 kB
├ ○ /admin/profile                                                2.86 kB          90 kB
├ ƒ /api/v1/admin/auth/login                                      0 B                0 B
├ ƒ /api/v1/admin/auth/logout                                     0 B                0 B
├ ƒ /api/v1/admin/auth/me                                         0 B                0 B
├ ƒ /api/v1/admin/bookings                                        0 B                0 B
├ ƒ /api/v1/admin/bookings/[id]                                   0 B                0 B
├ ƒ /api/v1/admin/contact-enquiries                               0 B                0 B
├ ƒ /api/v1/admin/contact-enquiries/[id]                          0 B                0 B
├ ƒ /api/v1/admin/dashboard                                       0 B                0 B
├ ƒ /api/v1/admin/enquiry-notes                                   0 B                0 B
├ ƒ /api/v1/admin/export/bookings                                 0 B                0 B
├ ƒ /api/v1/admin/export/contact-enquiries                        0 B                0 B
├ ƒ /api/v1/bookings                                              0 B                0 B
├ ƒ /api/v1/contact-enquiries                                     0 B                0 B
├ ○ /blogs                                                        1.02 kB        98.3 kB
├ ● /blogs/[slug]                                                 187 B          97.5 kB
├ ○ /contact                                                      6.78 kB         121 kB
├ ○ /privacy-policy                                               1.02 kB        98.3 kB
├ ○ /terms-of-service                                             1.02 kB        98.3 kB
├ ○ /treatments                                                   5.95 kB         172 kB
└ ● /treatments/[slug]                                            3.25 kB         172 kB
+ First Load JS shared by all                                     87.1 kB
ƒ Middleware                                                      26.6 kB
```
