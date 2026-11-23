# TrulyDerma Phase 1: Admin Panel UI & Architecture

## 1. Overview
The TrulyDerma Admin Portal is located at `/admin` and provides a tailored operational interface for dermatology clinic staff.

---

## 2. Page Hierarchy & Routes

| Path | Purpose | Key Features |
|---|---|---|
| `/admin/login` | Secure staff authentication | Luxury card layout, email/password inputs, cryptographic cookie creation. |
| `/admin/dashboard` | Executive operational overview | 4 KPI summary cards (Total Bookings, Today's Bookings, New Enquiries, Confirmed Consultations), live feeds of recent submissions. |
| `/admin/bookings` | Appointment bookings management | Full-text search, status filter, branch filter, paginated data table, slide-over detail drawer, timeline of internal clinical notes, quick WhatsApp link, CSV export. |
| `/admin/enquiries` | General inquiries management | Search by patient/subject/message, status filter, slide-over drawer with patient message, internal notes feed, CSV export. |
| `/admin/profile` | Staff identity & system status | Logged-in staff profile card, role badges, active session management, environment info, logout trigger. |

---

## 3. Responsive Shell Architecture (`app/admin/layout.jsx`)
- **Desktop View:** Persistent left-hand sidebar navigation with active route highlights, TrulyDerma clinical branding, user status pill, and one-click logout.
- **Mobile View:** Collapsible header with animated drawer menu, touch-friendly tap targets, and responsive data tables with horizontal scroll containers.
- **Global Auth Guard:** Automatically reads `/api/v1/admin/auth/me` to populate user context; redirects unauthenticated attempts via Next.js Edge Middleware.
