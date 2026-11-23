# TrulyDerma Phase 1: Database Migration Plan

## 1. Migration Strategy Overview
Phase 1 introduces the initial database schema using Prisma ORM against MariaDB/MySQL.
- In Development: Schema application and verification via `prisma db push` and `prisma generate`.
- In Staging/Production: Repeatable deployment using standard SQL migrations or declarative push against the production database `trulyderma_prod` (or HestiaCP created DB).

---

## 2. Production Database Provisioning via HestiaCP

When the deployment is authorized, the database will be created inside the HestiaCP control panel or CLI:
```bash
# 1. Create database in HestiaCP
v-add-database trulyderma trulyderma_prod trulyderma_user 'SECURE_DB_PASSWORD' mysql localhost

# 2. Configure DATABASE_URL in .env.production on VPS
DATABASE_URL="mysql://trulyderma_user:SECURE_DB_PASSWORD@localhost:3306/trulyderma_prod"
```

---

## 3. Schema Push & Synchronization
```bash
# Synchronize schema to target production database
npx prisma db push --accept-data-loss=false

# Generate production Prisma Client
npx prisma generate
```

---

## 4. Initial Seed Execution
To establish staff access upon deployment:
```bash
# Run seed script to establish initial admin and receptionist credentials
node prisma/seed.js
```
The seed script creates:
1. `admin@trulyderma.com` (`SUPER_ADMIN` with initial secure password)
2. `reception@trulyderma.com` (`RECEPTION_STAFF` with initial secure password)
3. Ensures idempotency via `upsert` so repeated runs do not duplicate or destroy user records.

---

## 5. Forward Compatibility Guarantee
When the dynamic CMS is introduced in Phase 2:
1. New models (`Doctor`, `Branch`, `Treatment`, `Blog`, `MediaAsset`) will be added alongside Phase 1 tables.
2. Existing `Booking` and `ContactEnquiry` tables are already isolated and have zero circular dependencies.
3. No table drops, renames, or column removals will occur during future upgrades.
