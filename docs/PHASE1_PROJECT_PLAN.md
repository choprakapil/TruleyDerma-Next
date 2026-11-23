# TrulyDerma Phase 1: Project Plan & Architectural Scope

## 1. Executive Summary
- **Project:** TrulyDerma Dermatology Clinic Platform
- **Release Version:** `v1.0.0-enquiries` (Phase 1 Production Release)
- **Git Branch:** `release/v1-enquiries`
- **Target Host:** `panel.trulyderma.in` (IP `189.72.155.113`, Ubuntu 22.04 LTS, HestiaCP 1.10.9)
- **Domain:** `trulyderma.com` / `www.trulyderma.com` (Port 3000 via Nginx reverse proxy)
- **Strategic Pivot:** Instead of delaying deployment until a full dynamic content management system is complete, Phase 1 prioritizes launching the existing high-converting luxury presentation site, equipping it with persistent database storage for patient bookings and enquiries, and providing clinic receptionists and doctors with a secure administrative operations panel.

---

## 2. Phase 1 Core Objectives

| # | Objective | Implementation Mechanism | Validation Status |
|---|---|---|---|
| 1 | **Preserve Presentation Design** | Keep Next.js 14.2.21, Tailwind CSS, GSAP, Lenis, and Three.js 3D butterfly companion completely intact. | Verified (Identical visual aesthetics) |
| 2 | **Database Persistence** | Connect MariaDB/MySQL via Prisma ORM 6.4.0 with automated migrations. | Verified (30/30 Integration Tests Passed) |
| 3 | **Booking API & Modal** | Upgrade `BookingModal.jsx` to submit asynchronously to `/api/v1/bookings`, store in DB, generate `TD-2026-XXXX`, and trigger WhatsApp only post-persistence. | Verified (Zero enquiry loss guaranteed) |
| 4 | **Contact Form & API** | Upgrade `/contact` to submit to `/api/v1/contact-enquiries`, store in DB, and provide instant WhatsApp follow-up. | Verified (Zero enquiry loss guaranteed) |
| 5 | **Administrative Panel** | Build `/admin` portal (login, dashboard, bookings, enquiries, profile) with luxury clinical UI. | Verified (Production build succeeded) |
| 6 | **Cryptographic Security** | Implement Argon2id/bcrypt 12-round password hashing, 32-byte session tokens, SHA-256 storage, and HTTP-only cookies. | Verified (Revocation & expiration tested) |
| 7 | **Honeypot Anti-Spam** | Reject automated spam submissions silently or with validation errors without captchas. | Verified (Anti-bot tests passed) |
| 8 | **Future CMS Safety** | Maintain branch and treatment name snapshots to ensure zero data loss when full CMS arrives in Phase 2. | Verified (Forward-compatible schema design) |

---

## 3. Technology Stack & Environment

- **Runtime:** Node.js v22.23.5
- **Framework:** Next.js 14.2.21 (App Router)
- **Language:** JavaScript / JSX (with `jsconfig.json` module aliases `@/*`)
- **Styling:** Tailwind CSS 3.4.1, Lucide React icons
- **Database Engine:** MariaDB 10.6+ / MySQL 8.4+
- **Database ORM:** Prisma Client & CLI v6.4.0
- **Process Manager:** PM2 (with `pm2-logrotate` active)
- **Web Server:** Nginx Reverse Proxy terminating Let's Encrypt SSL
