# TrulyDerma Phase 1: Booking API & Modal Implementation

## 1. Scope & Flow
The appointment booking mechanism ensures that every patient interaction is persisted in the database *before* launching the WhatsApp chat continuation.

```
[Patient on Website] -> [Fills BookingModal.jsx] -> [POST /api/v1/bookings]
                                                               |
                                                 +-------------+-------------+
                                                 |                           |
                                           [Validation]              [Honeypot Check]
                                                 |                           |
                                       [Generate TD-Code]             (If spam, dummy 201)
                                                 |
                                       [Persist to DB]
                                                 |
                                    [Return 201 Created]
                                                 |
                          [BookingModal displays Ref Code & Triggers WhatsApp]
```

---

## 2. API Endpoint Specification

- **Route:** `POST /api/v1/bookings`
- **Authentication:** Public
- **Rate Limit:** Per-IP connection throttling
- **Request Headers:** `Content-Type: application/json`

### 2.1 Request Payload
```json
{
  "patientName": "Aarav Sharma",
  "phone": "+91 98765 43210",
  "email": "aarav.sharma@example.com",
  "branchName": "Pitampura Clinic",
  "treatmentName": "Hydra Facial",
  "preferredDate": "2026-12-05",
  "timeSlot": "Morning (10:30 AM - 1:00 PM)",
  "concerns": "Mild acne flare-ups and dryness",
  "consent": true,
  "honeypot": ""
}
```

### 2.2 Response Payload (Success - 201 Created)
```json
{
  "success": true,
  "data": {
    "referenceCode": "TD-2026-8A3F",
    "patientName": "Aarav Sharma",
    "status": "NEW",
    "whatsappUrl": "https://wa.me/919999086100?text=..."
  }
}
```

---

## 3. Frontend Integration (`BookingModal.jsx`)
- Handles form submission asynchronously using `fetch()`.
- Disables submit button and shows loading spinner (`isSubmitting`) to prevent duplicate clicks.
- On HTTP 201:
  1. Displays success state with the assigned reference code (`TD-2026-XXXX`).
  2. Automatically opens WhatsApp in a new tab via `window.open(whatsappUrl, '_blank')`.
  3. Displays a persistent fallback button "Open WhatsApp Directly" if browser pop-up blockers intercept the automatic tab.
