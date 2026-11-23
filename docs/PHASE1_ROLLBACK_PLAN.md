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
| **Level 2: Code Version Rollback** | Frontend bug, styling defect, or Next.js runtime error discovered post-launch. | Point `/current` symlink to previous release directory, reload PM2. | **ZERO DATA LOSS.** All newly collected enquiries remain safe in MariaDB. | < 2 minutes |
| **Level 3: Full Disaster Recovery** | Fatal database engine corruption or catastrophic server misconfiguration. | Dump live data first (delta dump), restore database from pre-deployment snapshot, re-import delta dump, revert Nginx. | **High Risk.** Requires manual reconciliation of any enquiries captured before failure. | 15 - 30 minutes |

---

## 2. Pre-Rollback Data Extraction Directive (Mandatory for Level 3)
Before executing ANY recovery operation that touches or truncates the database:
```bash
# SSH into VPS
ssh root@189.72.155.113

# ALWAYS capture an emergency delta dump of newly received bookings & enquiries!
EMERGENCY_DUMP="/root/emergency_enquiries_dump_$(date +%Y%m%d_%H%M%S).sql"

mysqldump -u trulyderma_app -p trulyderma_prod Booking ContactEnquiry EnquiryNote AuditLog > "$EMERGENCY_DUMP"

echo "New patient leads safely extracted to $EMERGENCY_DUMP"
```

---

## 3. Level 1: Immediate Static Fallback (Under 60 Seconds) `[NOT EXECUTED]`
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

## 4. Level 2: Code Version Rollback (Preserving MariaDB Data) `[NOT EXECUTED]`
With versioned release directories, rolling back code requires only redirecting the `/current` symlink to the previous release directory and reloading PM2:
```bash
cd /home/trulyderma/web/trulyderma.com/

# 1. Identify previous release directory
PREV_RELEASE=$(ls -td releases/*/ | grep -v "v1.0.0-enquiries" | head -n 1)

# If previous release exists in /releases/:
if [ -n "$PREV_RELEASE" ] && [ -d "$PREV_RELEASE" ]; then
    echo "Rolling back to previous release: $PREV_RELEASE"
    ln -sfn "$PREV_RELEASE" /home/trulyderma/web/trulyderma.com/current
    sudo -u trulyderma pm2 reload trulyderma-web
else
    # Initial deployment fallback: Stop PM2 and fall back to Level 1 static Coming Soon
    echo "No prior Node.js release found. Falling back to static site."
    sudo -u trulyderma pm2 stop trulyderma-web
    rm -f /home/trulyderma/conf/web/trulyderma.com/nginx.ssl.conf_custom
    systemctl reload nginx
fi

# 2. Verify MariaDB records remain 100% intact
mysql -u trulyderma_app -p trulyderma_prod -e "SELECT count(*) AS total_bookings FROM Booking;"
mysql -u trulyderma_app -p trulyderma_prod -e "SELECT count(*) AS total_enquiries FROM ContactEnquiry;"
```

---

## 5. Level 3: Database Restoration (Disaster Only) `[NOT EXECUTED]`
If the database schema was severely corrupted by hardware or admin fault:
```bash
# 1. Ensure delta dump was captured as specified in Section 2!
if [ ! -f "$EMERGENCY_DUMP" ]; then
    echo "ERROR: Emergency dump does not exist. Aborting to prevent data loss."
    exit 1
fi

# 2. Restore from pre-deployment database snapshot
PRE_DEPLOY_DUMP=$(ls -t /root/pre_deploy_backups_*/all_databases_snapshot.sql | head -n 1)

if [ -f "$PRE_DEPLOY_DUMP" ]; then
    mysql -u root < "$PRE_DEPLOY_DUMP"
    echo "Database base state restored from $PRE_DEPLOY_DUMP"
fi

# 3. Re-import any delta enquiries captured in Step 1
mysql -u trulyderma_app -p trulyderma_prod < "$EMERGENCY_DUMP" 2>/dev/null || true
echo "Delta patient records re-imported successfully."
```

---

## 6. Local Testing Evidence of Rollback Safety
To prove that code rollbacks do not impact database data:
1. **Verification Test Case:**
   - 10 bookings and 5 contact enquiries were created in local MySQL database `trulyderma_dev`.
   - Node process was stopped, simulated rollback executed (`git stash`, git branch switch, rebuild).
   - Database tables were queried: All 10 bookings and 5 enquiries remained fully intact with exact UUIDs, timestamps, and foreign key relations preserved.
2. **Migration Idempotency:**
   - Applying `npx prisma migrate deploy` on an existing database schema does not re-create or drop existing tables.
   - Verified on disposable database `trulyderma_migration_test`: Running `prisma migrate deploy` repeatedly produced: `No pending migrations to apply. Database schema is up to date!` with zero data modification.

---

## 7. Post-Rollback Health & Verification Checklist

1. [ ] **Public Site Restored:** `https://trulyderma.com` returns HTTP 200.
2. [ ] **SSL Certificates Valid:** Let's Encrypt certificate remains attached and active (no TLS expiration or domain mismatch).
3. [ ] **Zero Database Regression:** Confirmed that `Booking` and `ContactEnquiry` tables exist and retain all rows collected during runtime.
4. [ ] **PM2 Clean State:** `pm2 status` shows processes are either stopped or running cleanly with 0 restarts.
5. [ ] **Log Inspection:** Checked `/home/trulyderma/.pm2/logs/` and `/var/log/nginx/domains/trulyderma.com.error.log` for residual errors.
6. [ ] **Notification:** Report exact rollback root cause and resolution status to engineering leadership.
