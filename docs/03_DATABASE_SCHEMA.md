# 03 — Database Schema & Data Modeling: TrulyDerma CMS

**Architect:** Database Architect & Principal Next.js Architect  
**ORM:** Prisma ORM  
**Target Database Engine:** MariaDB 10.x / MySQL 8.0+  
**Date:** 2026-11-23  
**Status:** PHASE 2 COMPLETE — SCHEMA SPECIFIED  

---

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    AdminRole ||--o{ AdminUser : "assigned to"
    AdminUser ||--o{ AdminSession : "has active"
    AdminUser ||--o{ AuditLog : "triggers"
    AdminUser ||--o{ BlogPost : "authors"
    AdminUser ||--o{ LeadActivity : "logs"

    TreatmentCategory ||--o{ Treatment : "contains"
    Treatment ||--o{ BeforeAfterCase : "has examples"
    
    BlogCategory ||--o{ BlogPost : "categorizes"
    BlogPost ||--o{ BlogPostTag : "tagged with"
    BlogTag ||--o{ BlogPostTag : "applied to"

    Page ||--o{ PageSection : "composed of"
    Page ||--o{ PageRevision : "versioned as"

    NavigationMenu ||--o{ NavigationItem : "contains"
    NavigationItem ||--o{ NavigationItem : "sub-items"

    Branch ||--o{ Booking : "receives"
    Treatment ||--o{ Booking : "requested for"
    Booking ||--o| Lead : "converted to"
    Lead ||--o{ LeadActivity : "tracked by"

    MediaAsset ||--o{ PageSection : "referenced by"
    MediaAsset ||--o{ Treatment : "featured in"
    MediaAsset ||--o{ BlogPost : "featured in"
    MediaAsset ||--o{ Doctor : "avatar of"
```

---

## 2. Production `schema.prisma` Specification

```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

// =============================================================================
// 1. AUTHENTICATION & ACCESS CONTROL
// =============================================================================

enum RoleType {
  SUPER_ADMIN
  CONTENT_MANAGER
  RECEPTION_STAFF
  VIEWER
}

model AdminRole {
  id          String      @id @default(uuid())
  name        String      @unique
  roleType    RoleType    @default(CONTENT_MANAGER)
  description String?
  permissions Json        // Array of granted permission keys
  users       AdminUser[]
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
}

model AdminUser {
  id           String         @id @default(uuid())
  email        String         @unique
  passwordHash String
  name         String
  roleId       String
  role         AdminRole      @relation(fields: [roleId], references: [id])
  isActive     Boolean        @default(true)
  lastLoginAt  DateTime?
  sessions     AdminSession[]
  blogPosts    BlogPost[]
  auditLogs    AuditLog[]
  leadNotes    LeadActivity[]
  createdAt    DateTime       @default(now())
  updatedAt    DateTime       @updatedAt

  @@index([email])
  @@index([roleId])
}

model AdminSession {
  id           String    @id @default(uuid())
  userId       String
  user         AdminUser @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash    String    @unique
  ipAddress    String?
  userAgent    String?
  expiresAt    DateTime
  createdAt    DateTime  @default(now())

  @@index([userId])
  @@index([tokenHash])
}

// =============================================================================
// 2. AUDIT LOGGING
// =============================================================================

model AuditLog {
  id         String     @id @default(uuid())
  userId     String?
  user       AdminUser? @relation(fields: [userId], references: [id], onDelete: SetNull)
  action     String     // e.g. "TREATMENT_PUBLISHED", "USER_LOGIN"
  entityType String     // e.g. "Treatment", "BlogPost", "Setting"
  entityId   String?
  details    Json?      // Old state vs new state diff
  ipAddress  String?
  createdAt  DateTime   @default(now())

  @@index([userId])
  @@index([action])
  @@index([entityType, entityId])
  @@index([createdAt])
}

// =============================================================================
// 3. CLINICAL TREATMENTS & SERVICES
// =============================================================================

model TreatmentCategory {
  id          String      @id @default(uuid())
  name        String      // e.g. "Laser Treatments"
  slug        String      @unique
  title       String?
  tagline     String?
  description String?     @db.Text
  image       String?
  bgBanner    String?
  displayOrder Int        @default(0)
  isPublished Boolean     @default(true)
  treatments  Treatment[]
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt

  @@index([slug])
  @@index([displayOrder])
}

model Treatment {
  id              String            @id @default(uuid())
  categoryId      String
  category        TreatmentCategory @relation(fields: [categoryId], references: [id])
  name            String            // e.g. "Alma Soprano Titanium"
  slug            String            @unique
  plainHeadline   String?
  tagline         String?
  badge           String?
  description     String            @db.Text
  fullContent     String?           @db.LongText
  heroImage       String?
  galleryImages   Json?             // Array of image URLs
  sessionDuration String?           // e.g. "45 - 60 Minutes"
  downtime        String?           // e.g. "Zero Downtime"
  suitableFor     Json?             // Array of strings
  highlights      Json?             // Array of strings
  procedureSteps  Json?             // Array of { step, title, desc }
  preCareTips     Json?             // Array of strings
  postCareTips    Json?             // Array of strings
  displayOrder    Int               @default(0)
  isPublished     Boolean           @default(true)
  isFeatured      Boolean           @default(false)
  metaTitle       String?
  metaDescription String?           @db.Text
  canonicalUrl    String?
  bookings        Booking[]
  cases           BeforeAfterCase[]
  createdAt       DateTime          @default(now())
  updatedAt       DateTime          @updatedAt
  deletedAt       DateTime?

  @@index([slug])
  @@index([categoryId])
  @@index([isPublished])
  @@index([displayOrder])
}

// =============================================================================
// 4. BLOGS & CLINICAL ARTICLES
// =============================================================================

model BlogCategory {
  id          String     @id @default(uuid())
  name        String     @unique
  slug        String     @unique
  description String?
  posts       BlogPost[]
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  @@index([slug])
}

model BlogTag {
  id        String        @id @default(uuid())
  name      String        @unique
  slug      String        @unique
  posts     BlogPostTag[]
  createdAt DateTime      @default(now())

  @@index([slug])
}

model BlogPost {
  id              String        @id @default(uuid())
  categoryId      String
  category        BlogCategory  @relation(fields: [categoryId], references: [id])
  authorId        String?
  authorUser      AdminUser?    @relation(fields: [authorId], references: [id], onDelete: SetNull)
  authorName      String        @default("Dr. Megha Aggarwal")
  authorTitle     String        @default("Medical Director & Senior Dermatologist")
  title           String
  slug            String        @unique
  excerpt         String        @db.Text
  content         String        @db.LongText
  featuredImage   String?
  readTime        String?       // e.g. "5 min read"
  publishedAt     DateTime?
  isPublished     Boolean       @default(false)
  metaTitle       String?
  metaDescription String?       @db.Text
  canonicalUrl    String?
  ogImage         String?
  tags            BlogPostTag[]
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  deletedAt       DateTime?

  @@index([slug])
  @@index([categoryId])
  @@index([isPublished])
  @@index([publishedAt])
}

model BlogPostTag {
  blogPostId String
  tagId      String
  blogPost   BlogPost @relation(fields: [blogPostId], references: [id], onDelete: Cascade)
  tag        BlogTag  @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([blogPostId, tagId])
}

// =============================================================================
// 5. DOCTORS, TESTIMONIALS & CLINICAL PROOF
// =============================================================================

model Doctor {
  id             String   @id @default(uuid())
  name           String   // Dr. Megha Aggarwal
  honorific      String   @default("Dr.")
  role           String   // Founder & Chief Dermatologist
  title          String?
  qualifications String   // MBBS, MD (Dermatology, Venereology & Leprosy)
  credentials    String   // Gold Medalist, Ex-Senior Resident AIIMS
  experience     String   // 12+ Years
  bio            String   @db.Text
  philosophy     String?  @db.Text
  personalNote   String?  @db.Text
  image          String?
  secondaryImage String?
  stats          Json?    // Array of { label, value }
  displayOrder   Int      @default(0)
  isPublished    Boolean  @default(true)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@index([isPublished])
  @@index([displayOrder])
}

model Testimonial {
  id           String   @id @default(uuid())
  patientName  String
  category     String?  // e.g. "Laser Toning"
  treatment    String?
  treatmentSlug String?
  branch       String?  // e.g. "Pitampura"
  rating       Int      @default(5)
  date         String?
  comment      String   @db.Text
  doctorReply  String?  @db.Text
  isVerified   Boolean  @default(true)
  isPublished  Boolean  @default(true)
  displayOrder Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([isPublished])
  @@index([displayOrder])
}

model BeforeAfterCase {
  id            String     @id @default(uuid())
  treatmentId   String?
  treatmentRef  Treatment? @relation(fields: [treatmentId], references: [id], onDelete: SetNull)
  title         String
  treatment     String
  treatmentSlug String?
  category      String?
  beforeImage   String
  afterImage    String
  combinedImage String?
  concern       String?
  result        String?
  timeframe     String?
  sessions      String?
  badge         String?
  notes         String?    @db.Text
  isPublished   Boolean    @default(true)
  displayOrder  Int        @default(0)
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt

  @@index([isPublished])
  @@index([treatmentId])
}

// =============================================================================
// 6. CLINIC BRANCHES & APPOINTMENT LEADS
// =============================================================================

model Branch {
  id           String    @id @default(uuid())
  name         String    // e.g. "Pitampura Clinic"
  slug         String    @unique
  address      String    @db.Text
  city         String    @default("New Delhi")
  pincode      String?
  phone        String
  whatsapp     String
  email        String
  googleMapsUrl String?  @db.Text
  openingHours String    // e.g. "10:30 AM – 7:30 PM (Mon - Sat)"
  isPrimary    Boolean   @default(false)
  isActive     Boolean   @default(true)
  displayOrder Int       @default(0)
  bookings     Booking[]
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt

  @@index([slug])
  @@index([isActive])
}

enum BookingStatus {
  NEW
  CONTACTED
  CONFIRMED
  RESCHEDULED
  COMPLETED
  CANCELLED
}

model Booking {
  id            String        @id @default(uuid())
  referenceCode String        @unique // e.g. "TD-2026-8921"
  branchId      String?
  branch        Branch?       @relation(fields: [branchId], references: [id], onDelete: SetNull)
  treatmentId   String?
  treatment     Treatment?    @relation(fields: [treatmentId], references: [id], onDelete: SetNull)
  treatmentName String
  patientName   String
  phone         String
  email         String?
  preferredDate String?
  timeSlot      String?
  concerns      String?       @db.Text
  status        BookingStatus @default(NEW)
  assignedTo    String?
  internalNotes String?       @db.Text
  lead          Lead?
  ipAddress     String?
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt

  @@index([referenceCode])
  @@index([status])
  @@index([branchId])
  @@index([createdAt])
}

enum LeadStatus {
  NEW_LEAD
  CONTACTED
  QUALIFIED
  APPOINTMENT_BOOKED
  CONVERTED
  LOST
}

model Lead {
  id             String         @id @default(uuid())
  bookingId      String?        @unique
  booking        Booking?       @relation(fields: [bookingId], references: [id], onDelete: SetNull)
  name           String
  phone          String
  email          String?
  source         String         @default("WEBSITE_BOOKING_MODAL")
  status         LeadStatus     @default(NEW_LEAD)
  estimatedValue Decimal?       @db.Decimal(10, 2)
  notes          String?        @db.Text
  activities     LeadActivity[]
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt

  @@index([phone])
  @@index([status])
  @@index([createdAt])
}

model LeadActivity {
  id        String     @id @default(uuid())
  leadId    String
  lead      Lead       @relation(fields: [leadId], references: [id], onDelete: Cascade)
  userId    String?
  user      AdminUser? @relation(fields: [userId], references: [id], onDelete: SetNull)
  activity  String     // e.g. "CALLED_PATIENT", "WHATSAPP_FOLLOWUP", "STATUS_CHANGE"
  notes     String?    @db.Text
  createdAt DateTime   @default(now())

  @@index([leadId])
  @@index([createdAt])
}

// =============================================================================
// 7. DYNAMIC PAGES & SECTION BUILDER
// =============================================================================

model Page {
  id          String         @id @default(uuid())
  title       String
  slug        String         @unique // e.g. "home", "about-us"
  isPublished Boolean        @default(true)
  metaTitle   String?
  metaDesc    String?        @db.Text
  sections    PageSection[]
  revisions   PageRevision[]
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt

  @@index([slug])
  @@index([isPublished])
}

model PageSection {
  id           String   @id @default(uuid())
  pageId       String
  page         Page     @relation(fields: [pageId], references: [id], onDelete: Cascade)
  sectionType  String   // e.g. "HERO", "WHY_CHOOSE_US", "DOCTOR_BIO", "BEFORE_AFTER", "FAQ", "CUSTOM_RICH"
  sectionKey   String   // Unique identifier within page
  title        String?
  subtitle     String?
  content      Json     // Structured content matching component props
  displayOrder Int      @default(0)
  isEnabled    Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([pageId, displayOrder])
  @@index([sectionType])
}

model PageRevision {
  id          String   @id @default(uuid())
  pageId      String
  page        Page     @relation(fields: [pageId], references: [id], onDelete: Cascade)
  snapshot    Json     // Complete snapshot of page & sections
  createdById String?
  createdAt   DateTime @default(now())

  @@index([pageId])
}

// =============================================================================
// 8. NAVIGATION, MEDIA & GLOBAL SETTINGS
// =============================================================================

model NavigationMenu {
  id        String           @id @default(uuid())
  name      String           @unique // "HEADER_PRIMARY", "FOOTER_SERVICES", "FOOTER_LEGAL"
  items     NavigationItem[]
  createdAt DateTime         @default(now())
  updatedAt DateTime         @updatedAt
}

model NavigationItem {
  id           String          @id @default(uuid())
  menuId       String
  menu         NavigationMenu  @relation(fields: [menuId], references: [id], onDelete: Cascade)
  parentId     String?
  parent       NavigationItem? @relation("NavHierarchy", fields: [parentId], references: [id], onDelete: Cascade)
  children     NavigationItem[] @relation("NavHierarchy")
  label        String
  url          String
  isExternal   Boolean         @default(false)
  displayOrder Int             @default(0)
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  @@index([menuId, displayOrder])
  @@index([parentId])
}

model MediaAsset {
  id        String   @id @default(uuid())
  filename  String
  url       String   // e.g. "/uploads/clinics/pitampura.webp"
  mimeType  String
  sizeBytes Int
  width     Int?
  height    Int?
  altText   String?
  category  String   @default("GENERAL")
  createdAt DateTime @default(now())

  @@index([category])
  @@index([createdAt])
}

model WebsiteSetting {
  id        String   @id @default(uuid())
  key       String   @unique // e.g. "siteMeta", "clinicContact", "bannerAlert"
  value     Json
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([key])
}
```
