# 04 — REST API Specification: TrulyDerma Platform

**Architect:** Backend/API Engineer & Security Architect  
**API Version:** v1  
**Base Path:** `/api/v1`  
**Protocol:** HTTPS / JSON REST  
**Date:** 2026-11-23  
**Status:** PHASE 2 COMPLETE — API SPECIFIED  

---

## 1. Global Conventions & Standard Envelope

Every API response follows a deterministic JSON envelope:

### Success Response Envelope
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-11-23T12:00:00.000Z",
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalRecords": 12,
      "totalPages": 1
    }
  }
}
```

### Error Response Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The submitted payload failed schema validation.",
    "details": [
      { "field": "phone", "message": "Phone number must be a valid 10-digit Indian mobile number." }
    ]
  },
  "meta": {
    "timestamp": "2026-11-23T12:00:00.000Z"
  }
}
```

---

## 2. Authentication & Authorization Security

1. **Session Handling:**
   - Transported via HTTP-only, SameSite=Strict, Secure cookie (`trulyderma_admin_session`).
   - Server-side lookup validates token against `AdminSession` table and verifies expiration.
2. **Role Verification:**
   - Every admin route handler enforces RBAC via helper `requirePermission(req, "treatments:write")`.
   - Anonymous or unauthorized requests receive `401 Unauthorized` or `403 Forbidden`.
3. **Rate Limiting:**
   - Public booking endpoint (`POST /api/v1/bookings`): Maximum 5 requests per IP per 10 minutes.
   - Admin login endpoint (`POST /api/v1/admin/auth/login`): Maximum 5 failed attempts per IP per 15 minutes.

---

## 3. Public API Endpoints

### 3.1 Create Appointment Booking
- **Route:** `POST /api/v1/bookings`
- **Auth:** Anonymous (Public, Rate Limited)
- **Request Body (Zod Validated):**
```json
{
  "patientName": "Sunita Verma",
  "phone": "9810123456",
  "email": "sunita@example.com",
  "branchSlug": "pitampura",
  "treatmentSlug": "hydra-facial",
  "preferredDate": "2026-11-25",
  "timeSlot": "Morning (10:30 AM - 1:00 PM)",
  "concerns": "Skin dehydration and dullness"
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "referenceCode": "TD-2026-4819",
    "patientName": "Sunita Verma",
    "status": "NEW",
    "whatsAppContinuationUrl": "https://wa.me/919999086100?text=*Appointment%20TD-2026-4819*..."
  }
}
```

---

## 4. Protected Admin API Endpoints

### 4.1 Authentication Management
| Method | Endpoint | Description | Permitted Roles |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/auth/login` | Authenticate admin user, issue HTTP-only cookie | Public |
| `POST` | `/api/v1/admin/auth/logout` | Revoke session, clear cookie | Authenticated |
| `GET` | `/api/v1/admin/auth/me` | Fetch active profile and assigned permissions | Authenticated |

### 4.2 Treatment Management
| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/treatments` | List all treatments (published & drafts) with filters | `treatments:read` |
| `POST` | `/api/v1/admin/treatments` | Create new treatment procedure | `treatments:write` |
| `GET` | `/api/v1/admin/treatments/:id` | Fetch full treatment details for editing | `treatments:read` |
| `PUT` | `/api/v1/admin/treatments/:id` | Update treatment details & revalidate public cache | `treatments:write` |
| `DELETE` | `/api/v1/admin/treatments/:id` | Soft delete treatment procedure | `treatments:delete` |

### 4.3 Blog & Article Management
| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/blogs` | Paginated listing of clinical blogs | `blogs:read` |
| `POST` | `/api/v1/admin/blogs` | Create draft or published article | `blogs:write` |
| `PUT` | `/api/v1/admin/blogs/:id` | Update blog article & revalidate cache | `blogs:write` |
| `DELETE` | `/api/v1/admin/blogs/:id` | Soft delete article | `blogs:delete` |

### 4.4 Page & Section Builder Management
| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/pages` | List managed website pages | `pages:read` |
| `GET` | `/api/v1/admin/pages/:slug` | Get page metadata and all ordered sections | `pages:read` |
| `PUT` | `/api/v1/admin/pages/:slug/sections` | Batch reorder and update section visibility | `pages:write` |
| `PUT` | `/api/v1/admin/pages/:slug/sections/:sectionId` | Edit specific section structured JSON content | `pages:write` |

### 4.5 Centralized Media Library
| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/media` | Paginated media assets with category & search | `media:read` |
| `POST` | `/api/v1/admin/media/upload` | Multipart form upload (Sharp optimized WebP) | `media:write` |
| `DELETE` | `/api/v1/admin/media/:id` | Remove media asset and delete physical file | `media:delete` |

### 4.6 Appointment Bookings & Leads Management
| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/bookings` | List bookings with date, branch, and status filters | `bookings:read` |
| `PUT` | `/api/v1/admin/bookings/:id/status` | Update status (Confirmed, Cancelled, Completed) | `bookings:write` |
| `GET` | `/api/v1/admin/leads` | CRM pipeline listing with activity logs | `leads:read` |
| `POST` | `/api/v1/admin/leads/:id/activity` | Record follow-up phone call or consultation note | `leads:write` |

### 4.7 Website Settings & Navigation
| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/settings/:key` | Retrieve settings object (e.g. `clinicContact`) | `settings:read` |
| `PUT` | `/api/v1/admin/settings/:key` | Update settings and trigger tag revalidation | `settings:write` |
| `GET` | `/api/v1/admin/navigation` | Fetch menu tree hierarchy | `navigation:read` |
| `PUT` | `/api/v1/admin/navigation` | Reorder menu items and update link destinations | `navigation:write` |

### 4.8 Audit Logs & Governance
| Method | Endpoint | Description | Permissions |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/audit-logs` | Filterable security and publishing activity log | `audit:read` (Super Admin) |
