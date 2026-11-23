# 06 — Implementation Roadmap & Execution Strategy: TrulyDerma CMS

**Architect:** Project Orchestrator & Principal Next.js Architect  
**Project:** TrulyDerma Dynamic Website & CMS Transformation  
**Target Repository:** `choprakapil/TruleyDerma-Next`  
**Date:** 2026-11-23  
**Status:** PHASE 2 COMPLETE — ROADMAP FINALIZED  

---

## 1. Phased Implementation Sequence

```mermaid
flowchart LR
    P1[Phase 1: Audit] --> P2[Phase 2: Architecture]
    P2 --> P3[Phase 3: Foundation & DB]
    P3 --> P4[Phase 4: CMS & Media]
    P4 --> P5[Phase 5: Bookings & Leads]
    P5 --> P6[Phase 6: Public Integration]
    P6 --> P7[Phase 7: Testing & Security]
    P7 --> P8[Phase 8: Deployment Prep]
    P8 --> P9[Phase 9: Release Approval Gate]
```

---

## 2. Granular Phase Work Breakdown

### Phase 3 — Foundation & Database Layer
- **Workspace:** Isolated development directory (`~/Downloads/trulyderma-cms/`).
- **Prisma Setup:** Install and initialize `prisma` and `@prisma/client` with MariaDB/MySQL provider.
- **Migration & Seeding:**
  - Create initial migration `0001_init_cms_schema.sql`.
  - Write `prisma/seed.js` to ingest all 1,945 lines of data from `data/siteContent.js` directly into MariaDB (12 treatments, 4 categories, 3 blogs, 11 before/after cases, 8 testimonials, 2 branches, doctor profile, site settings, and navigation).
- **Authentication & Security:**
  - Implement Argon2id password hashing utility.
  - Implement HTTP-only session cookies with session revocation in database.
  - Create Next.js Middleware (`middleware.js`) guarding `/admin/*` routes.
  - Seed initial Super Admin account (`admin@trulyderma.com`).

### Phase 4 — CMS & Administrative Interface
- **Admin Layout:** Sidebar navigation, top bar, user menu, breadcrumbs, responsive drawer.
- **Media Library:** Local file upload adapter, Sharp WebP compression, MIME type validator, media gallery modal.
- **Treatment Management:** CRUD interface for treatments with category filters, image pickers, and step managers.
- **Blog CMS:** Rich text WYSIWYG editor for articles, reading time auto-calculator, and tag managers.
- **Doctor, Testimonials & Branches:** Management interfaces for clinic staff and locations.
- **Page & Section Builder:** Dynamic block editor allowing homepage and inner page section reordering and content toggles.
- **Global Settings & Navigation:** Menus tree editor and clinic phone/announcement editors.

### Phase 5 — Appointment Bookings & Leads Management
- **Public Form Upgrade:** Enhance `BookingModal.jsx` and `app/contact/page.jsx` to dispatch `POST /api/v1/bookings`.
- **Validation & Anti-Spam:** Server-side Zod validation, rate limiting, and honeypot field.
- **Persistence:** Save bookings to `Booking` and `Lead` tables; generate reference ID (`TD-YYYY-XXXX`).
- **WhatsApp Concierge Bridge:** Return pre-filled WhatsApp URL so patient can seamlessly message the clinic with their booking ID.
- **Admin Dashboard:** Booking table with status dropdown (`NEW`, `CONTACTED`, `CONFIRMED`, `COMPLETED`), date filters, and receptionist follow-up notes.

### Phase 6 — Public Website Dynamic Integration
- **Cached Data Access Layer:** Implement `lib/content.js` utilizing Next.js `unstable_cache` with deterministic cache tags.
- **Component Connection:** Connect `HeroSection`, `ServicesGallery`, `TestimonialsMarquee`, `BlogSection`, and dynamic `[slug]` pages to the database layer.
- **Graceful Fallback:** Retain `data/siteContent.js` as an instant fallback during initialization or database maintenance.
- **Instant Revalidation:** Attach `revalidateTag` triggers to all admin save/publish mutations so updates reflect immediately on the live website without deployment.

### Phase 7 — Comprehensive Testing & Verification
- **Unit & Schema Tests:** Validate Prisma model relations, constraints, and seed accuracy.
- **API Integration Tests:** Verify all endpoints for 200, 201, 400, 401, 403, and 404 responses.
- **Security Audit:** Test password hashing, session expiration, XSS escaping, MIME validation, and CSRF protection.
- **Production Build:** Execute `next build` to verify zero TypeScript/JSX compilation errors and 100% route generation.

### Phase 8 — Deployment Preparation (Guarded)
- Package versioned release tarball.
- Prepare production database migration script.
- Document PM2 ecosystem configuration.
- Verify HestiaCP `nextjs` reverse proxy template.
- Document zero-downtime rollback procedure.

### Phase 9 — Release Approval Gate (STOP)
- Present comprehensive evidence report to owner.
- Await separate explicit user approval before touching production VPS.

---

## 3. Multi-Agent Team Responsibilities

| Role | Primary Ownership | Deliverables |
| :--- | :--- | :--- |
| **Agent 00: Project Orchestrator** | Coordination, phase gates, status reporting | `06_IMPLEMENTATION_ROADMAP.md`, Release Checklist |
| **Agent 01: Principal Next.js Architect** | Architecture design, cache strategy, middleware | `02_SYSTEM_ARCHITECTURE.md`, Route Guards |
| **Agent 02: Database Architect** | Prisma schema, MariaDB indexes, seed scripts | `03_DATABASE_SCHEMA.md`, `prisma/seed.js` |
| **Agent 03: Backend/API Engineer** | Route handlers, Zod schemas, error envelope | `04_API_SPECIFICATION.md`, `/api/v1/*` |
| **Agent 04: Security Engineer** | Argon2id auth, session handling, rate limits | Auth Service, Middleware, Security Audit |
| **Agent 05: Admin UI/UX Engineer** | Admin layout, Tailwind tokens, form components | `05_ADMIN_PANEL_SPECIFICATION.md`, Admin Views |
| **Agent 06: CMS Engineer** | Treatment, blog, page builder, settings modules | Admin CRUD Modules, Media Library |
| **Agent 07: Frontend Integration** | Connecting public components to cached DB data | Dynamic Public Components, Cache Revalidation |
| **Agent 08: Booking & Leads Engineer**| Booking modal upgrade, WhatsApp bridge, CRM | Booking Pipeline, Receptionist Workflow |
| **Agent 09: SEO & Performance** | Meta generation, Schema.org JSON-LD, Sharp | Dynamic SEO, WebP Pipeline |
| **Agent 10: QA Automation Engineer** | API test suite, form validation tests, build tests | Test Registry, Evidence Logs |
| **Agent 11: DevOps Engineer** | PM2, Nginx template, MariaDB provisioning | Deployment Runbook, Rollback Plan |
| **Agent 12: Independent Final Auditor** | Adversarial verification of all claims | Final Approval Report |

---

## 4. Production Safety Rules Reminder

- **Zero changes to production VPS** during Phases 3–8.
- Production server `189.72.155.113` remains untouched.
- All coding, seeding, building, and testing occurs in `/Users/apple/Downloads/trulyderma-cms/`.
