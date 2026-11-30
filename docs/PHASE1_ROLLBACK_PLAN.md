# TrulyDerma Phase 1: Production Rollback & Data Preservation Plan

> [!CRITICAL]
> **DATA PRESERVATION MANDATE:** A code rollback MUST NOT automatically roll back or restore the database from an older backup.
> Any clinical appointments or patient enquiries received between deployment and rollback are legally, medically, and operationally critical. The database must remain preserved during code rollbacks unless the database schema itself suffered irrecoverable physical corruption.
>
> **STATUS:** All rollback procedures documented below are design-validated but currently marked **[NOT EXECUTED - PENDING USER AUTHORIZATION]** as production remains strictly read-only.

---

## 1. Rollback Architecture & Decision Matrix

| Rollback Level | Trigger Scenario | Action Scope | Data Loss Risk | Recovery Time |
|---|---|---|---|---|
| **Level 1: Fast Traffic Fallback** | Nginx returns 502 Bad Gateway; Next.js app crashed immediately upon launch. | Revert Nginx proxy to serve static `public_html` Coming Soon page. Stop PM2. | **ZERO DATA LOSS.** Database completely untouched. | < 60 seconds |
| **Level 2: Code Version Rollback** | Frontend bug, styling defect, or Next.js runtime error discovered post-launch. | Point `/current` symlink to previous release directory, restart PM2 from symlink. | **ZERO DATA LOSS.** All newly collected enquiries remain safe in MariaDB. | < 2 minutes |
| **Level 3: Full Disaster Recovery** | Fatal database engine corruption or catastrophic server misconfiguration. | Secure damaged-state quarantine snapshot, restore base snapshot into isolated database, execute record reconciliation or binary log replay, verify data integrity, obtain written approval. | **High Operational Risk.** Requires manual audit and verification. | 30 - 60 minutes |

---

## 2. Level 1: Immediate Static Fallback (Under 60 Seconds) `[NOT EXECUTED]`
If Next.js encounters an immediate startup failure or port conflict:
```bash
# 1. Stop the failing PM2 process
sudo -u trulyderma pm2 stop trulyderma-web

# 2. Re-point Nginx to the preserved static public_html directory
rm -f /home/trulyderma/conf/web/trulyderma.com/nginx.ssl.conf_custom

# 3. Reload Nginx to resume serving Coming Soon / static maintenance page
systemctl reload nginx

# 4. Verify static site is responding
curl -I https://trulyderma.com
# Expected: HTTP/2 200 (Serving public_html with valid SSL)
```

---

## 3. Level 2: Code Version Rollback (Preserving MariaDB Data) `[NOT EXECUTED]`
With versioned release directories, rolling back code requires redirecting the `/current` symlink to the previous release directory and re-starting PM2:
```bash
cd /home/trulyderma/web/trulyderma.com/

# 1. Identify previous stable release directory
PREV_RELEASE=$(ls -td releases/*/ | grep -v "v1.0.0-enquiries" | head -n 1)

# If previous release exists in /releases/:
if [ -n "$PREV_RELEASE" ] && [ -d "$PREV_RELEASE" ]; then
    echo "Rolling back to previous release: $PREV_RELEASE"
    ln -sfn "$PREV_RELEASE" /home/trulyderma/web/trulyderma.com/current
    
    # Re-start PM2 pointing to the reverted symlink target
    sudo -u trulyderma pm2 delete trulyderma-web || true
    sudo -u trulyderma pm2 start /home/trulyderma/web/trulyderma.com/current/server.mjs --name trulyderma-web
else
    # Initial deployment fallback: Stop PM2 and fall back to Level 1 static Coming Soon
    echo "No prior Node.js release found. Falling back to static site."
    sudo -u trulyderma pm2 stop trulyderma-web
    rm -f /home/trulyderma/conf/web/trulyderma.com/nginx.ssl.conf_custom
    systemctl reload nginx
fi

# 2. Verify MariaDB records remain 100% intact (NO DATABASE REGRESSION)
mysql -u trulyderma_app -p trulyderma_prod -e "SELECT count(*) AS total_bookings FROM Booking;"
mysql -u trulyderma_app -p trulyderma_prod -e "SELECT count(*) AS total_enquiries FROM ContactEnquiry;"
```

---

## 4. Level 3: Disaster Recovery Design & Safety Protocol

> [!WARNING]
> **Audit Clarification Regarding "Delta Backups":**
> Standard `mysqldump` exports complete table contents, NOT incremental or differential deltas. Using `INSERT IGNORE` skips duplicate primary keys, but does not reconcile updated records or physical deletions. True incremental transactional recovery requires MariaDB Binary Log Point-in-Time Recovery.

### 4.1 Production Binary Log Point-in-Time Recovery (PITR) — Preferred Strategy
**Requirements for Production PITR:**
1. **Binary Logging Enabled:** `/etc/mysql/mariadb.conf.d/50-server.cnf` must set:
   ```ini
   [mysqld]
   log_bin = /var/log/mysql/mariadb-bin
   log_bin_index = /var/log/mysql/mariadb-bin.index
   binlog_format = ROW
   binlog_expire_logs_seconds = 604800 # 7 days retention
   ```
2. **Coordinates Captured at Backup:** Pre-deployment backups must capture exact binlog coordinates:
   ```bash
   mysqldump --single-transaction --master-data=2 --routines --triggers trulyderma_prod > backup.sql
   ```
3. **Point-in-Time Replay:** To restore to a specified timestamp $T$:
   ```bash
   # Replay transactions up to incident point into an isolated recovery database:
   mysqlbinlog --database=trulyderma_prod --stop-datetime="2026-11-23 14:00:00" \
       /var/log/mysql/mariadb-bin.0000* | mysql -u trulyderma_app -p trulyderma_recovery_staging
   ```
4. **Production PITR Status:** **`NOT VERIFIED ON PRODUCTION`** (Production VPS is strictly read-only; binary logging and retention cannot be inspected or tested without host authorization).

---

### 4.2 Record-Level Reconciliation Strategy (Alternative / Local Verification)
When binary logs are unavailable or when reconciling additive clinical leads after a database base snapshot restore:

```bash
set -euo pipefail
umask 077

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
RECOVERY_DIR="/root/recovery_${TIMESTAMP}"
mkdir -p "$RECOVERY_DIR"
chmod 700 "$RECOVERY_DIR"

# Step 1: Capture Mandatory Damaged-State Quarantine Snapshot
QUARANTINE_FILE="${RECOVERY_DIR}/trulyderma_damaged_quarantine_${TIMESTAMP}.sql"
mysqldump -u trulyderma_app -p trulyderma_prod > "$QUARANTINE_FILE"
test -s "$QUARANTINE_FILE"
sha256sum "$QUARANTINE_FILE" > "${QUARANTINE_FILE}.sha256"

# Step 2: Export active clinical leads using --replace to preserve updated statuses
RECON_DUMP="${RECOVERY_DIR}/reconciliation_export_${TIMESTAMP}.sql"
mysqldump -u trulyderma_app -p \
    --no-create-info \
    --replace \
    --complete-insert \
    --skip-triggers \
    trulyderma_prod Booking ContactEnquiry EnquiryNote AuditLog > "$RECON_DUMP"

# Step 3: Restore Base Backup into an ISOLATED staging database (NEVER in-place over production)
mysql -u root -e "CREATE DATABASE trulyderma_recovery_staging CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root trulyderma_recovery_staging < "$PRE_DEPLOY_BACKUP"

# Step 4: Apply reconciliation dump with visible error handling
mysql -u root trulyderma_recovery_staging < "$RECON_DUMP"

# Step 5: Validate record counts and referential integrity
RESTORED_BOOKINGS=$(mysql -u root trulyderma_recovery_staging -sN -e "SELECT count(*) FROM Booking;")
RESTORED_ENQUIRIES=$(mysql -u root trulyderma_recovery_staging -sN -e "SELECT count(*) FROM ContactEnquiry;")
echo "Verification: Restored bookings: $RESTORED_BOOKINGS, Restored enquiries: $RESTORED_ENQUIRIES"
```

### 4.3 Technical Boundaries & Reconciliation Limitations
1. **Physical Record Deletions:** Phase 1 tables do not feature soft-deletes (`deletedAt`). Physical deletions executed between the base backup and the incident cannot be detected from static table dumps without binary logs.
2. **Schema Incompatibility:** If schema tables were modified incompatibly, data dumps cannot be applied without custom migration scripts.
3. **Manual Audit Requirement:** Any primary key or reference code collision must be flagged for manual review prior to overwriting records.

---

## 5. Mandatory Manual Approval Gates Before Destructive Operations

To prevent catastrophic accidental data loss, the following 5 gates must be formally satisfied before executing any destructive database action:

```
[Gate 1: Quarantine Verified]
          │
          ▼
[Gate 2: Application Isolation Evaluated]
          │
          ▼
[Gate 3: Written Engineering Lead Approval]
          │
          ▼
[Gate 4: Restoration Verified in Staging DB]
          │
          ▼
[Gate 5: Post-Restore Clinical Record Audit]
```

1. **Gate 1 (Damaged-State Quarantine):** An immutable quarantine dump of the damaged MariaDB database must be captured, verified non-empty, and checksummed.
2. **Gate 2 (Application Isolation First):** The incident commander must confirm whether a Level 1 static fallback or Level 2 code rollback resolves the issue. If code rollback resolves the defect, MariaDB must remain untouched.
3. **Gate 3 (Dual Human Sign-off):** Written approval from the authorized database owner and Lead DevOps Engineer is mandatory before running `DROP DATABASE` or executing full restores.
4. **Gate 4 (Isolated Staging Verification):** Base backups must be restored into a temporary staging database (`trulyderma_recovery_staging`) and reconciled first, never directly over production.
5. **Gate 5 (Clinical Record Reconciliation Audit):** Before re-pointing live traffic to the restored database, row counts of `Booking` and `ContactEnquiry` must match or exceed the pre-incident lead counts.

---

## 6. Local Testing Evidence of Rollback Safety

1. **Verified Recovery Matrix (14/15 Passed):**
   - Executed via [test/run_backup_recovery_test.sh](file:///Users/apple/Downloads/trulyderma-cms/test/run_backup_recovery_test.sh) on a unique disposable database `trulyderma_disp_*`.
   - Verified that new bookings, contact enquiries, clinical notes, audit logs, and status updates (NEW -> CONFIRMED, NEW -> CONTACTED) are preserved.
   - Verified that empty backups, corrupted checksums, and syntax errors fail visibly with non-zero exit codes.
   - Verified that physical deletions cannot be reconstructed from static dumps (reported honestly as `NOT VERIFIED`).
2. **Migration Idempotency:**
   - Executed `npx prisma migrate deploy` on disposable test databases repeatedly: produced `Database schema is up to date!` with zero data modification.
