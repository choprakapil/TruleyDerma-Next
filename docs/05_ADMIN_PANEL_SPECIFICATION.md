# 05 — Admin Panel Specification & UI/UX Design

**Architect:** Admin UI/UX Engineer & Principal Next.js Architect  
**Base Route:** `/admin`  
**Design Aesthetic:** Clean Luxury Aesthetic Dermatology (Blush `#C98294`, Charcoal `#2E282A`, Soft Cream `#FFFDFD`)  
**Date:** 2026-11-23  
**Status:** PHASE 2 COMPLETE — ADMIN SPECIFIED  

---

## 1. Visual Design Tokens & Layout Architecture

The `/admin` surface uses a dedicated layout separate from the public aesthetic website:

- **Background:** Crisp, neutral off-white (`#F8F9FA` / `#FFFFFF`).
- **Cards & Surfaces:** Pure white panels with subtle luxury hairline borders (`border-slate-200`) and delicate drop-shadows.
- **Brand Accents:**
  - Primary Action / Buttons: Blush Rose (`#C98294`, hover: `#B56F81`).
  - Text: Deep Charcoal (`#1E1B1C` for headings, `#4A4547` for body).
  - Status Indicators: Emerald (`#10B981`) for Confirmed/Published, Amber (`#F59E0B`) for Contacted/Draft, Rose (`#EF4444`) for Cancelled/Archived.
- **Typography:** Plus Jakarta Sans for high-legibility tabular data and forms; Cormorant Garamond for section headers.

```
+-----------------------------------------------------------------------------------+
|  [Logo] TrulyDerma Admin    |  Search treatments, leads...  |  [Bell]  [Admin Avatar] |
+-----------------------------------------------------------------------------------+
|  SIDEBAR NAVIGATION         |  PAGE CONTENT AREA                                  |
|                             |                                                     |
|  OVERVIEW                   |  Breadcrumbs: Dashboard > Treatments > Edit         |
|  * Dashboard                |  +-----------------------------------------------+  |
|                             |  | Header: Edit "Alma Soprano Titanium"          |  |
|  CONTENT MANAGEMENT         |  | [Status: Published]  [Preview]  [Save Changes]|  |
|  * Pages & Sections         |  +-----------------------------------------------+  |
|  * Treatments               |                                                     |
|  * Blogs & Articles         |  [ Tab 1: General ] [ Tab 2: Media ] [ Tab 3: SEO ] |
|  * Doctors & Team           |  +-----------------------------------------------+  |
|  * Testimonials & Proof     |  | Form Fields:                                  |  |
|  * Central Media Library    |  | Name: [ Alma Soprano Titanium               ] |  |
|                             |  | Category: [ Laser Treatments               v] |  |
|  CLINIC OPERATIONS          |  | Tagline: [ Triple-wavelength painless hair..] |  |
|  * Bookings (14 New)        |  | Session Duration: [ 45 - 60 Minutes         ] |  |
|  * Leads CRM                |  | ...                                           |  |
|  * Branches                 |  +-----------------------------------------------+  |
|                             |                                                     |
|  CONFIGURATION              |                                                     |
|  * Navigation Menus         |                                                     |
|  * Global Settings          |                                                     |
|  * Roles & Permissions      |                                                     |
|  * Security Audit Logs      |                                                     |
+-----------------------------------------------------------------------------------+
```

---

## 2. Admin Route Directory & Module Specifications

### 2.1 `/admin/dashboard` (Executive Overview)
- **Top Metric Cards:**
  - Total Bookings Today (with delta indicator).
  - Active Treatments Published (Count: 12).
  - New Leads Pending Follow-up (Badge counter).
  - Monthly Enquiry Volume Chart.
- **Recent Enquiries Feed:** Real-time table showing newest patient bookings with branch tags and one-click WhatsApp response buttons.
- **Quick Actions:** "Create New Blog", "Add Treatment", "Upload Media", "New Booking".

### 2.2 `/admin/pages` (Dynamic Page Builder)
- **List View:** Table of managed pages (`/`, `/about-us`, `/treatments`, `/contact`, `/blogs`, etc.).
- **Section Builder Canvas:**
  - Displays all sections of the selected page in ordered blocks.
  - Controls: Up/Down arrow reordering, toggle visibility switch, edit structured content.
  - Section Drawer: Allows editing section headlines, background images, badge labels, and items without touching HTML.

### 2.3 `/admin/treatments` (Treatment Management)
- **Data Table:** Searchable by treatment name, filterable by Category (Lasers, Facials, Anti-Aging, Hair), display order sorting.
- **Editor Interface (`/admin/treatments/[id]`):**
  - Tab 1 (Core Info): Name, Slug, Category, Badge, Plain Headline, Summary Description, Full Protocol text.
  - Tab 2 (Clinical Attributes): Session Duration, Downtime, Suitable Skin Types (tag input), Key Highlights (bullet manager).
  - Tab 3 (Steps & Care): Step-by-step procedure guide builder, Pre-care guidelines, Post-care instructions.
  - Tab 4 (Media & Proof): Hero image picker (connects to Media Library), Gallery image manager, Linked Before/After cases.
  - Tab 5 (SEO): Meta Title, Meta Description, Canonical URL, OpenGraph preview card.

### 2.4 `/admin/blogs` (Clinical Blog CMS)
- **Data Table:** Article title, Category, Author, Publication Date, Read Time, Published/Draft status pill.
- **Editor Interface (`/admin/blogs/[id]`):**
  - Rich Text WYSIWYG editor (Headings, bold/italic, lists, blockquotes, embedded media).
  - Auto-calculated reading time.
  - Featured image upload and category assignment.
  - Author selector (defaults to Dr. Megha Aggarwal).

### 2.5 `/admin/media` (Central Media Library)
- **Interface:** Modern grid and list view of all uploaded images.
- **Search & Filters:** Search by filename/alt text; filter by category (`TREATMENTS`, `CLINICS`, `BLOGS`, `BANNERS`, `BEFORE_AFTER`).
- **Upload Zone:** Drag-and-drop file upload with progress bar; automatic WebP compression with Sharp.
- **Asset Inspector Modal:** View dimensions, file size, WebP URL, one-click "Copy URL", edit Alt Text, and safe delete.

### 2.6 `/admin/bookings` & `/admin/leads` (Clinic Lead Management)
- **Table / Kanban View:** Columns categorized by Status (`NEW`, `CONTACTED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`).
- **Detail Modal:**
  - Patient details: Name, Phone (clickable `tel:` and `wa.me:` links), Email, Preferred Branch, Treatment, Date, Time.
  - Status updater: Change status with automatic timestamp.
  - Staff Assignment dropdown.
  - Internal Notes timeline: Clinic receptionists can record call outcomes ("Called patient at 2 PM, confirmed consultation for Saturday").

### 2.7 `/admin/branches` (Branch Management)
- Manage Pitampura and Rajouri Garden clinic locations.
- Update operating hours, WhatsApp concierge phone numbers, address, and Google Maps embed links.

### 2.8 `/admin/navigation` & `/admin/settings` (Site Settings)
- Reorder Header navigation items and Footer links.
- Update clinic telephone numbers, announcement bar message, emergency numbers, and global SEO defaults.
