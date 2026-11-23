# TrulyDerma Phase 1: Test Registry & Verification Matrix

## 1. Test Suite Specifications
The automated test runner is maintained at `test/run_phase1_tests.mjs` and executes directly against the Prisma schema and MySQL test instance (`trulyderma_test`).

---

## 2. Test Matrix

| Test ID | Category | Test Description | Success Criteria |
|---|---|---|---|
| `DB-01` | Database | AdminUser creation with UUID | User record exists with non-null ID |
| `DB-02` | Database | Password hash verification via bcrypt | Password compare returns true |
| `DB-03` | Database | Incorrect password rejection | Password compare returns false |
| `DB-04` | Database | Reference code generation format | Matches `^TD-\d{4}-[A-Z0-9]{4}$` |
| `DB-05` | Database | Booking entity persistence | Record persists with reference code |
| `DB-06` | Database | Booking status transition | Status updates from NEW to CONTACTED |
| `DB-07` | Database | ContactEnquiry persistence | Record persists with unique reference |
| `DB-08` | Database | Note linking to Booking | Note references valid bookingId |
| `DB-09` | Database | Note linking to ContactEnquiry | Note references valid contactEnquiryId |
| `DB-10` | Database | Audit log creation | Audit record created with entity metadata |
| `VAL-01` | Validation | Valid booking submission payload | Passes Zod schema parse |
| `VAL-02` | Validation | Bot honeypot detection on booking | Fails with Bot detection issue |
| `VAL-03` | Validation | Short / invalid phone rejection | Fails with invalid phone error |
| `VAL-04` | Validation | Phone with alphabetic chars | Fails with invalid phone error |
| `VAL-05` | Validation | Standard Indian phone formats (+91, 0, spaces, dashes) | All normalized and passed |
| `VAL-06` | Validation | Valid contact enquiry payload | Passes Zod schema parse |
| `VAL-07` | Validation | Bot honeypot on contact enquiry | Fails with Bot detection issue |
| `VAL-08` | Validation | Missing required name field | Fails with min characters error |
| `VAL-09` | Validation | Single parent note accepted | Note with bookingId succeeds |
| `VAL-10` | Validation | Two parents note rejected | Note with both parent IDs fails refine |
| `VAL-11` | Validation | Zero parent note rejected | Note with neither parent ID fails refine |
| `SEC-01` | Security | 32-byte cryptographic session token | Session created with SHA-256 digest |
| `SEC-02` | Security | Active session resolution to user | Resolves to active AdminUser |
| `SEC-03` | Security | Session revocation (logout) | Deleted session record returns null |
| `SEC-04` | Security | Stale session expiry filter | Session past expiresAt filtered out |
| `CSV-01` | Export | Normal string CSV quoting | Enclosed in standard double quotes |
| `CSV-02` | Export | Formula injection '=' neutralization | Prepended with single quote (`'`) |
| `CSV-03` | Export | Formula injection '+' neutralization | Prepended with single quote (`'`) |
| `CSV-04` | Export | Formula injection '@' neutralization | Prepended with single quote (`'`) |
| `CSV-05` | Export | Double quotes escaping in CSV | Escaped as double-double quotes (`""`) |
