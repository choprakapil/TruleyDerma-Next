# TrulyDerma Phase 1: Database Schema & Entity Relationships

## 1. Overview
The database architecture for Phase 1 utilizes Prisma ORM with MariaDB/MySQL. It models staff authentication, patient bookings, general contact inquiries, internal follow-up notes, and security audit logs.

```
+--------------------+           +----------------------+
|     AdminUser      | 1 ----- * |     AdminSession     |
+--------------------+           +----------------------+
          | 1
          |
          | *
+--------------------+
|    EnquiryNote     | * ----- 1 +----------------------+
+--------------------+           |       Booking        |
          | *                    +----------------------+
          |
          +-------------------- 1 +----------------------+
                                  |    ContactEnquiry    |
                                  +----------------------+
```

---

## 2. Table Specifications

### 2.1 `AdminUser`
Stores authorized clinical staff, receptionists, and super administrators.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PRIMARY KEY, UUID | Unique user identifier |
| `name` | VARCHAR(191) | NOT NULL | Staff member full name |
| `email` | VARCHAR(191) | NOT NULL, UNIQUE | Staff login email |
| `passwordHash` | VARCHAR(255) | NOT NULL | bcrypt 12-round salted hash |
| `role` | ENUM | NOT NULL, DEFAULT `RECEPTION_STAFF` | `SUPER_ADMIN`, `RECEPTION_STAFF`, `VIEWER` |
| `isActive` | BOOLEAN | NOT NULL, DEFAULT TRUE | Account state |
| `lastLoginAt` | DATETIME | NULLABLE | Timestamp of last session |
| `createdAt` | DATETIME | NOT NULL, DEFAULT NOW() | Registration timestamp |
| `updatedAt` | DATETIME | NOT NULL | Modification timestamp |

### 2.2 `AdminSession`
Stores active cryptographic authentication sessions.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PRIMARY KEY, UUID | Session identifier |
| `userId` | VARCHAR(36) | FOREIGN KEY -> AdminUser(id) | Linked staff member |
| `tokenHash` | VARCHAR(64) | NOT NULL, UNIQUE | SHA-256 hash of 32-byte hex token |
| `expiresAt` | DATETIME | NOT NULL | Session expiry (7 days) |
| `createdAt` | DATETIME | NOT NULL, DEFAULT NOW() | Issuance timestamp |

### 2.3 `Booking`
Stores patient appointment requests submitted via `BookingModal.jsx`.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PRIMARY KEY, UUID | Booking UUID |
| `referenceCode` | VARCHAR(32) | NOT NULL, UNIQUE | Format `TD-YYYY-XXXX` |
| `patientName` | VARCHAR(191) | NOT NULL | Patient name |
| `phone` | VARCHAR(20) | NOT NULL, INDEXED | Normalized 10-digit Indian phone |
| `email` | VARCHAR(191) | NULLABLE | Patient email |
| `branchName` | VARCHAR(191) | NOT NULL | Selected clinic location snapshot |
| `treatmentName` | VARCHAR(191) | NOT NULL | Selected clinical procedure snapshot |
| `preferredDate` | VARCHAR(50) | NULLABLE | Preferred date string |
| `timeSlot` | VARCHAR(50) | NULLABLE | Preferred time slot string |
| `concerns` | TEXT | NULLABLE | Patient comments / medical notes |
| `consent` | BOOLEAN | NOT NULL, DEFAULT TRUE | Consent acknowledgment |
| `source` | VARCHAR(50) | NOT NULL, DEFAULT `WEBSITE` | Lead origination |
| `status` | ENUM | NOT NULL, DEFAULT `NEW` | `NEW`, `CONTACTED`, `CONFIRMED`, `RESCHEDULED`, `COMPLETED`, `CANCELLED` |
| `assignedTo` | VARCHAR(191) | NULLABLE | Assigned staff member name |
| `createdAt` | DATETIME | NOT NULL, DEFAULT NOW() | Creation timestamp |
| `updatedAt` | DATETIME | NOT NULL | Modification timestamp |

### 2.4 `ContactEnquiry`
Stores general inquiries submitted via `/contact`.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PRIMARY KEY, UUID | Enquiry UUID |
| `referenceCode` | VARCHAR(32) | NOT NULL, UNIQUE | Format `TD-YYYY-XXXX` |
| `name` | VARCHAR(191) | NOT NULL | Enquirer name |
| `phone` | VARCHAR(20) | NOT NULL, INDEXED | Normalized Indian phone |
| `email` | VARCHAR(191) | NULLABLE | Enquirer email |
| `subject` | VARCHAR(191) | NULLABLE | Enquiry topic |
| `message` | TEXT | NOT NULL | Detailed enquiry message |
| `source` | VARCHAR(50) | NOT NULL, DEFAULT `CONTACT_PAGE` | Lead origination |
| `status` | ENUM | NOT NULL, DEFAULT `NEW` | `NEW`, `CONTACTED`, `CONFIRMED`, `RESCHEDULED`, `COMPLETED`, `CANCELLED` |
| `assignedTo` | VARCHAR(191) | NULLABLE | Assigned staff member |
| `createdAt` | DATETIME | NOT NULL, DEFAULT NOW() | Submission timestamp |
| `updatedAt` | DATETIME | NOT NULL | Modification timestamp |

### 2.5 `EnquiryNote`
Internal clinical follow-up notes entered by staff members.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PRIMARY KEY, UUID | Note UUID |
| `bookingId` | VARCHAR(36) | NULLABLE, FK -> Booking(id) | Associated booking (if applicable) |
| `contactEnquiryId` | VARCHAR(36) | NULLABLE, FK -> ContactEnquiry(id) | Associated enquiry (if applicable) |
| `adminUserId` | VARCHAR(36) | NULLABLE, FK -> AdminUser(id) | Note author |
| `note` | TEXT | NOT NULL | Internal clinical / reception comments |
| `createdAt` | DATETIME | NOT NULL, DEFAULT NOW() | Timestamp |

### 2.6 `AuditLog`
Security and operational audit trail.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(36) | PRIMARY KEY, UUID | Audit UUID |
| `userId` | VARCHAR(36) | NULLABLE, FK -> AdminUser(id) | Staff actor |
| `action` | VARCHAR(100) | NOT NULL | e.g. `USER_LOGIN`, `STATUS_UPDATE` |
| `entityType` | VARCHAR(50) | NOT NULL | `Booking`, `ContactEnquiry`, `AdminUser` |
| `entityId` | VARCHAR(36) | NULLABLE | Target entity ID |
| `details` | JSON | NULLABLE | Key-value changes or metadata |
| `ipAddress` | VARCHAR(50) | NULLABLE | Origin IP |
| `createdAt` | DATETIME | NOT NULL, DEFAULT NOW() | Event timestamp |
