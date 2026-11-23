# TrulyDerma Phase 1: Contact Enquiry API & Form Implementation

## 1. Scope & Flow
The general contact form at `/contact` allows patients and website visitors to submit clinical inquiries, ask about downtime, or request callback information.

---

## 2. API Endpoint Specification

- **Route:** `POST /api/v1/contact-enquiries`
- **Authentication:** Public
- **Request Headers:** `Content-Type: application/json`

### 2.1 Request Payload
```json
{
  "name": "Pooja Verma",
  "phone": "+91 98123 45678",
  "email": "pooja.verma@example.com",
  "subject": "Chemical Peel Downtime",
  "message": "What is the expected recovery time after a medium-depth peel?",
  "honeypot": ""
}
```

### 2.2 Response Payload (Success - 201 Created)
```json
{
  "success": true,
  "data": {
    "referenceCode": "TD-2026-F91A",
    "name": "Pooja Verma",
    "status": "NEW",
    "whatsappUrl": "https://wa.me/919999086100?text=..."
  }
}
```

---

## 3. Frontend Integration (`app/contact/page.jsx`)
- Upgraded from client-only simulation to live API persistence.
- Handles submission errors cleanly with user-friendly alerts.
- Displays reference code banner upon successful receipt.
- Provides one-click WhatsApp escalation for immediate assistance.
