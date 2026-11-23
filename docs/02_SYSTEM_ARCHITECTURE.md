# 02 — System Architecture: TrulyDerma CMS & Dynamic Platform

**Architect:** Principal Next.js Architect & Database Architect  
**Project:** TrulyDerma Dynamic Platform  
**Target Architecture:** Next.js App Router + Prisma ORM + MariaDB/MySQL + PM2  
**Date:** 2026-11-23  
**Status:** PHASE 2 COMPLETE — ARCHITECTURE SPECIFIED  

---

## 1. Architectural Overview & System Flow

The TrulyDerma platform transitions from a purely static website into a dual-surface application:
1. **Public Web Surface:** High-performance, SEO-optimized, cached server-rendered pages serving patients.
2. **Administrative CMS Surface (`/admin`):** Fully authenticated, role-governed single-page application dashboard for clinic staff.

```mermaid
flowchart TD
    subgraph Clients["Client Layer"]
        PublicUser["Public Patient (Browser / Mobile)"]
        AdminUser["Clinic Administrator / Doctor (Admin Panel)"]
    end

    subgraph Edge["Reverse Proxy & Edge Gateway"]
        Nginx["HestiaCP Nginx (Port 443 / SSL Termination)"]
    end

    subgraph NextServer["Next.js 14 Application Server (127.0.0.1:3000)"]
        subgraph AppRouter["App Router Engine"]
            PublicPages["Public Pages (Server Components with ISR Cache)"]
            AdminRoutes["Admin Routes (/admin/* Client Components)"]
            APIRoutes["REST API Route Handlers (/api/v1/*)"]
            ServerActions["Server Actions (Booking Submissions, Mutations)"]
        end

        subgraph ServiceLayer["Application Service Layer"]
            AuthService["Auth & Session Guard (Argon2id + HTTP-only JWT)"]
            RBACGuard["Role-Based Access Control Middleware"]
            CacheManager["Tag-Based Cache Invalidation (revalidateTag)"]
            MediaService["Media Pipeline (MIME Validator + Sharp WebP)"]
        end

        subgraph DataAccessLayer["Data Access Layer"]
            PrismaClient["Prisma ORM Client (Connection Pool)"]
        end
    end

    subgraph StorageLayer["Persistence & Storage Layer"]
        MariaDB[("MariaDB / MySQL Relational Database")]
        MediaStorage["Local Uploads Directory (/home/admin/apps/trulyderma/shared/uploads)"]
    end

    PublicUser -->|HTTPS Request| Nginx
    AdminUser -->|HTTPS Request| Nginx
    Nginx -->|Loopback Proxy Pass| NextServer

    PublicPages --> ServiceLayer
    AdminRoutes --> AuthService
    APIRoutes --> RBACGuard
    ServerActions --> RBACGuard

    ServiceLayer --> DataAccessLayer
    DataAccessLayer --> MariaDB
    MediaService --> MediaStorage
    CacheManager --> PublicPages
```

---

## 2. Layered Software Architecture

### Layer 1: Presentation & Routing (Next.js App Router)
- **Public Domain (`app/(public)/*`):**
  - Uses React Server Components (RSC) to query the database/cache directly during server rendering.
  - Zero hydration overhead for purely informational sections.
  - Interactive widgets (`BookingModal`, `SkinQuizWidget`, `BeforeAfterSlider`, `ButterflyScrollStory`) remain interactive Client Components (`"use client"`).
- **Admin Domain (`app/admin/*`):**
  - Isolated sub-application running under `/admin`.
  - Protected by Next.js Edge Middleware verifying cryptographic session cookies.
  - Rich UI built with Tailwind CSS, Lucide icons, responsive data tables, confirmation dialogs, and toast notifications.

### Layer 2: API & Mutation Gateway (`app/api/v1/*`)
- **Public Endpoints:**
  - `POST /api/v1/bookings`: Rate-limited, server-validated appointment submission.
  - `GET /api/v1/content/homepage`: Public cached homepage JSON payload (optional headless support).
- **Protected Admin Endpoints:**
  - `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
  - `GET / POST / PUT / DELETE /api/v1/admin/pages`
  - `GET / POST / PUT / DELETE /api/v1/admin/treatments`
  - `GET / POST / PUT / DELETE /api/v1/admin/blogs`
  - `GET / POST / PUT / DELETE /api/v1/admin/media`
  - `GET / POST / PUT / DELETE /api/v1/admin/bookings`
  - `GET / POST / PUT / DELETE /api/v1/admin/settings`
- **Validation Engine:** All incoming mutation payloads are parsed through strict **Zod** schemas before reaching the database layer.

### Layer 3: Persistence & ORM (Prisma with MariaDB)
- **Database Engine:** MariaDB 10.x/11.x (installed on server, port 3306).
- **ORM:** Prisma Client with connection pooling tuned for 1 vCPU / 4 GB RAM (`connection_limit = 10`).
- **Data Integrity:** Strict relational schema, foreign key constraints, unique slug indexes, audit timestamps, and soft deletion (`deletedAt IS NULL`).

---

## 3. Dynamic Publishing & Cache Invalidation Strategy

To fulfill the primary mandate—**"The owner must be able to update content directly from the live admin panel without modifying code or redeploying"**—the platform leverages Next.js Tag-Based Incremental Static Regeneration (ISR):

1. **Tag-Scoped Queries:** Public queries are wrapped in Next.js `unstable_cache` with deterministic cache tags:
   - `tag: "site-settings"`
   - `tag: "homepage-sections"`
   - `tag: "treatments-all"`, `tag: "treatment:[slug]"`
   - `tag: "blogs-all"`, `tag: "blog:[slug]"`
   - `tag: "navigation"`
2. **Instant Revalidation on Save:**
   When an administrator edits and clicks **"Publish"** in `/admin`:
   ```javascript
   // Inside Server Action or API Handler
   await prisma.treatment.update({ where: { id }, data: sanitizedData });
   revalidateTag("treatments-all");
   revalidateTag(`treatment:${slug}`);
   revalidateTag("homepage-sections");
   ```
3. **Zero Downtime / Zero Rebuild:**
   The very next HTTP request to the public website immediately re-renders the updated page with fresh data and re-caches the result. No Git commits, no builds, and no PM2 restarts are required.

---

## 4. Media Storage Architecture

- **Separation from Git:** Media files are never stored inside the repository or build directory.
- **Physical Location on Server:** `/home/admin/apps/trulyderma/shared/uploads/`.
- **Public Serving:** Exposed via Nginx location alias:
  ```nginx
  location /uploads/ {
      alias /home/admin/apps/trulyderma/shared/uploads/;
      expires 30d;
      add_header Cache-Control "public, no-transform";
      try_files $uri =404;
  }
  ```
- **Upload Pipeline:**
  1. Inspect file size (limit: 10 MB).
  2. Inspect magic bytes / MIME type (allowed: `image/jpeg`, `image/png`, `image/webp`, `image/avif`).
  3. Reject executable or script extensions (`.php`, `.sh`, `.js`, `.svg` with scripts).
  4. Process via `sharp`: sanitize EXIF metadata, auto-orient, and convert to WebP with responsive breakpoints (thumbnail, medium, full).
  5. Save to disk with cryptographic UUID filename (`media_uuid.webp`).
  6. Insert record into `MediaAsset` table.
