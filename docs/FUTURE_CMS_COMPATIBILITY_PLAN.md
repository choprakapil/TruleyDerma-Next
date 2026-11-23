# TrulyDerma Phase 1: Future CMS Compatibility & Data Preservation Plan

## 1. Objective
Ensure that all patient bookings, contact enquiries, internal staff notes, and audit logs collected during Phase 1 will remain 100% intact, valid, and fully accessible when Phase 2 (the full dynamic CMS) is deployed.

---

## 2. Architectural Preservation Strategy

### 2.1 String Snapshot Design
Notice how the `Booking` model was specifically designed in Phase 1:
```prisma
model Booking {
  id            String   @id @default(uuid())
  referenceCode String   @unique
  patientName   String
  phone         String
  branchName    String   // Snapshot of branch name at booking time
  treatmentName String   // Snapshot of treatment title at booking time
  ...
}
```
**Why this matters:**
In Phase 2, when `Branch` and `Treatment` become full relational database models (`model Branch`, `model Treatment`), existing Phase 1 records will **never break** or encounter foreign key null pointer exceptions.
During Phase 2 migration:
- Optional foreign keys `treatmentId` and `branchId` will be added to `Booking` as nullable fields (`String?`).
- An idempotent migration script will match existing `branchName` and `treatmentName` strings to the new foreign key relations.
- Because `branchName` and `treatmentName` remain stored directly on the row, historical clinical records retain their exact text even if a treatment or branch is later renamed or archived!

---

## 3. Schema Expansion in Phase 2
The following models will be appended to `prisma/schema.prisma` in Phase 2 without touching Phase 1 tables:
1. `Branch`: Clinic location, coordinates, phone numbers, consultation hours.
2. `TreatmentCategory`: Categories such as Laser, Hair, Aesthetics, Clinical Dermatology.
3. `Treatment`: Full slug, rich text descriptions, benefits, pre/post care instructions, pricing, FAQs.
4. `Doctor`: Clinical biography, qualifications, specialties, awards.
5. `BlogPost`: Dynamic blog articles, author references, tags, reading time.
6. `MediaAsset`: Centralized media library with upload management.
7. `PageMeta`: Dynamic SEO title, description, and OpenGraph tags per page.

---

## 4. Zero Data Loss Guarantee
1. **No Destructive Operations:** Future Prisma migrations will strictly use `--create-only` and manual SQL review before execution.
2. **Independent Table Design:** Phase 1 tables (`AdminUser`, `AdminSession`, `Booking`, `ContactEnquiry`, `EnquiryNote`, `AuditLog`) operate autonomously and will not be altered destructively.
3. **Automated Backup Pre-Flight:** Any Phase 2 schema deployment will enforce a mandatory `mysqldump` pre-flight backup step before running migration commands.
