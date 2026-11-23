# TrulyDerma Phase 1: Enquiry & Booking Lifecycle Management

## 1. Lifecycle Workflow States
Every appointment request and contact inquiry transitions through standardized workflow stages:

```
[ NEW ] (Unread / Fresh Lead)
   │
   ▼
[ CONTACTED ] (Patient called or WhatsApp initiated)
   │
   ├──────────────────────────────┐
   ▼                              ▼
[ CONFIRMED ]              [ RESCHEDULED ]
(Slot locked in calendar)  (Patient requested alternate date)
   │                              │
   ▼                              │
[ COMPLETED ]                     │
(Consultation concluded)          │
   ▲                              │
   └──────────────────────────────┘
   │
   ▼ (Or if patient declines)
[ CANCELLED ]
```

---

## 2. Internal Staff Notes & Timeline (`EnquiryNote`)
- Staff can record consultation notes, call summaries, patient preferences, or doctor assignments directly within the detail drawer of any booking or enquiry.
- Each note records the authoring staff member (`adminUserId`), exact timestamp, and note body.
- Notes are strictly isolated to avoid accidental cross-contamination.

---

## 3. Communication Shortcuts
- **Direct Dial (`tel:`):** Formats mobile number for instant calling from mobile phones or desktop softphones.
- **WhatsApp Quick-Chat (`https://wa.me/...`):** Pre-populates the official clinic WhatsApp greeting with the patient's name, reference code, and treatment requested.

---

## 4. Secure CSV Export
- Staff can export filtered lists of bookings (`/api/v1/admin/export/bookings`) or enquiries (`/api/v1/admin/export/contact-enquiries`).
- **CSV Formula Injection Sanitization:** Every cell is checked for malicious spreadsheet operators (`=`, `+`, `-`, `@`, `\t`, `\r`). Any cell beginning with these characters is prepended with a single quote (`'`), ensuring complete immunity against Excel/LibreOffice formula injection attacks.
