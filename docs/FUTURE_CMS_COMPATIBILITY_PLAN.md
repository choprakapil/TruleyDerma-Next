# TrulyDerma Phase 1: Future CMS Compatibility & Data Preservation Plan

## 1. Objective
Define the precise database migration and application compatibility policy governing the transition from Phase 1 (Website + Database Enquiries + Admin Panel) to Phase 2 (Full Dynamic CMS Platform).

This policy ensures that all patient bookings, contact enquiries, clinical staff notes, and audit logs collected during Phase 1 remain preserved, structurally valid, and accessible without application crashes or data corruption during and after future upgrades.

---

## 2. Architectural Preservation Strategy

### 2.1 String Snapshot Design
In Phase 1, the `Booking` model stores clinical context as immutable string snapshots:
```prisma
model Booking {
  id             String        @id @default(uuid())
  referenceCode  String        @unique
  idempotencyKey String?       @unique
  patientName    String
  phone          String
  email          String?
  branchName     String        // Snapshot of branch location at booking time
  treatmentName  String        // Snapshot of treatment title at booking time
  preferredDate  String?
  timeSlot       String?
  concerns       String?       @db.Text
  consent        Boolean       @default(false)
  source         String        @default("WEBSITE_BOOKING_MODAL")
  status         BookingStatus @default(NEW)
  assignedTo     String?
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
  notes          EnquiryNote[]

  @@index([referenceCode])
  @@index([idempotencyKey])
  @@index([phone])
  @@index([status])
  @@index([createdAt])
}
```

**Why String Snapshots are Permanently Preserved:**
1. **Medical and Legal Record Integrity:** In clinical practice, treatments and clinic locations may be re-branded, merged, or retired. Historical bookings must retain the exact title of the treatment requested by the patient at the moment of booking, regardless of subsequent CMS catalog edits.
2. **Decoupled Architecture:** Historical bookings do not depend on the continuous existence of foreign relational rows.
3. **Rollback Resilience:** If Phase 2 application code is ever rolled back to Phase 1, Phase 1 code continues to read and write `branchName` and `treatmentName` without encountering foreign key errors or missing column exceptions.

### 2.2 Centralized Content Architecture as the Bridge to Full Dynamic CMS
In Phase 1, 100% of website content was refactored out of code into 15 canonical JSON files in `content/` (`site.json`, `treatments.json`, `branches.json`, `blogs.json`, `testimonials.json`, `faqs.json`, etc.) managed via `lib/content.js`.
This decoupled content architecture serves as the direct seed bridge to Phase 2:
1. **Authoritative Seed Source:** In Phase 2, `prisma/seed.js` will read directly from `content/*.json` to populate the new relational CMS tables (`Treatment`, `Branch`, `Testimonial`, `BlogPost`, `FAQ`).
2. **Deterministic Data Migration:** Because all treatments and branches are already categorized with URL-safe slugs in JSON, relational backfilling into `Booking.branchId` and `Booking.treatmentId` requires zero manual data massaging.
3. **Graceful Fallback:** If a database query fails or a CMS record is in draft status, `lib/content.js` provides reliable fallback definitions.

---

## 3. Phase 2 Additive Schema Migration

### 3.1 Proposed Phase 2 Prisma Models & Inverse Relations
In Phase 2, dynamic CMS models will be introduced into `prisma/schema.prisma`:
```prisma
model Branch {
  id                String    @id @default(uuid())
  slug              String    @unique
  name              String
  address           String    @db.Text
  city              String
  phone             String
  email             String?
  googleMapsUrl     String?   @db.Text
  operatingHours    String?
  isActive          Boolean   @default(true)
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  // Inverse relation to Booking (additive, non-destructive)
  bookings          Booking[]
}

model Treatment {
  id                String             @id @default(uuid())
  slug              String             @unique
  title             String
  categoryId        String?
  category          TreatmentCategory? @relation(fields: [categoryId], references: [id])
  shortDescription  String?            @db.Text
  fullContent       String?            @db.LongText
  benefits          Json?
  faqs              Json?
  isActive          Boolean            @default(true)
  createdAt         DateTime           @default(now())
  updatedAt         DateTime           @updatedAt

  // Inverse relation to Booking (additive, non-destructive)
  bookings          Booking[]
}
```

### 3.2 Additive Changes to the Existing Phase 1 `Booking` Table
To connect bookings with the new relational CMS models, the existing `Booking` model will be modified **strictly additively**:
```prisma
model Booking {
  // ... all Phase 1 fields remain intact ...

  // Phase 1 String Snapshots (RETAINED PERMANENTLY)
  branchName    String
  treatmentName String

  // Phase 2 Relational Foreign Keys (STRICTLY NULLABLE)
  branchId      String?
  branch        Branch?    @relation(fields: [branchId], references: [id], onDelete: SetNull)
  treatmentId   String?
  treatment     Treatment? @relation(fields: [treatmentId], references: [id], onDelete: SetNull)

  @@index([branchId])
  @@index([treatmentId])
}
```

> [!IMPORTANT]
> **Schema Modification Disclosure:**
> The Phase 2 migration modifies the existing Phase 1 `Booking` table by adding two nullable columns (`branchId` VARCHAR(191) NULL, `treatmentId` VARCHAR(191) NULL) and two foreign key constraints (`ON DELETE SET NULL`). It does NOT rename, truncate, or drop any Phase 1 columns.

---

## 4. Mandatory Compatibility Rules & Migration Lifecycle

Future migrations must adhere to the **Expand-and-Contract** pattern across 5 distinct phases:

```
[Phase 1 Baseline] ──> [Expand Phase] ──> [Migrate / Backfill] ──> [Switch Phase] ──> [Contract Phase (Gated)]
   Snapshot only        Add nullable FKs        Reviewed mapping       Dual writes         Remove obsolete columns
                        & new tables            (unmatched=NULL)       relational reads    (Only after >= 30 days)
```

### 1. Expand Phase (Release 2.0.0 Migration)
- Schema changes must be purely additive.
- New foreign keys (`branchId`, `treatmentId`) must be defined as nullable (`String?`).
- Migration SQL must be generated via `prisma migrate dev --create-only` and manually inspected prior to deployment.
- Deployed via `npx prisma migrate deploy`.

### 2. Migrate & Backfill Phase
- A reviewed, deterministic backfill script reconciles historical `branchName` and `treatmentName` values against the new `Branch` and `Treatment` tables.
- **Ambiguity Rule:** Never automatically map ambiguous or misspelled names. If an exact match is not found in the CMS catalog, the record's foreign key MUST remain `NULL`.
- Unmatched historical records safely retain their string snapshots and nullable foreign keys indefinitely.

### 3. Switch Phase (Application Layer)
- Phase 2 application code uses relational models for front-end rendering, navigation, and admin dropdowns.
- **Dual-Write Requirement:** When a new booking is submitted in Phase 2, the application must write **both**:
  1. The relational foreign key ID (`branchId`, `treatmentId`).
  2. The snapshot text (`branchName`, `treatmentName`).
- This guarantees that historical lead archives remain human-readable even if relational entities are deleted or modified.

### 4. Compatibility Window ($N$ and $N-1$)
- The system must guarantee forward and backward compatibility between Release $N$ (Phase 2) and Release $N-1$ (Phase 1).
- If Release 2 application code encounters a failure post-launch and is rolled back to Release 1:
  - Release 1 application code only queries and writes `branchName` and `treatmentName`.
  - Because `branchId` and `treatmentId` are nullable, Release 1 continues to insert bookings without foreign key constraint errors or schema mismatch crashes.
  - **No database down-migrations may ever be executed during an application code rollback.**

### 5. Contract Phase (Strictly Gated)
- Destructive schema modifications (such as dropping legacy columns or making foreign keys mandatory) are **STRICTLY PROHIBITED** during initial Phase 2 rollout.
- A contraction migration may only be evaluated after Phase 2 has operated stably in production for a minimum of 30 days without rollback, and requires explicit architectural sign-off.

---

## 5. Measurable Data Integrity Controls (Replacing Unrealistic "Zero Data Loss" Claims)

Rather than asserting an unsubstantiated "zero-data-loss guarantee", data integrity is enforced through measurable engineering controls:

| Risk Scenario | Engineering Control Mechanism | Verification Metric |
|---|---|---|
| **Foreign Key Orphanage** | `onDelete: SetNull` on all relations to CMS entities. | Deleting a CMS treatment leaves booking intact with `treatmentId = NULL` and snapshot `treatmentName` preserved. |
| **Ambiguous Backfill** | Strict exact-match string reconciliation. Unmatched remain `NULL`. | Audit report listing all matched vs unmatched rows generated before backfill execution. |
| **Code Rollback Schema Drift** | All Phase 2 additions to Phase 1 tables are strictly nullable. | Verified: Phase 1 application code inserts bookings into Phase 2 expanded schema with 0 errors. |
| **Accidental Column Drop** | Automated CI schema linting enforces `--create-only` and blocks `DROP COLUMN` in migration files. | Zero `DROP` statements in migration SQL artifacts. |
| **Catastrophic Failure** | Verified pre-migration isolated database backup with SHA-256 checksum and tested restoration. | Verified backup file exists, is non-empty, and matches checksum before running `prisma migrate deploy`. |
