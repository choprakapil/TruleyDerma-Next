# TrulyDerma Phase 1: Production Rollback & Data Preservation Plan

> [!CRITICAL]
> **DATA PRESERVATION MANDATE:** A code rollback MUST NOT automatically roll back or restore the database from an older backup.
> Any clinical appointments or patient enquiries received between deployment and rollback are legally and operationally critical. The database must remain preserved during code rollbacks unless the database schema itself suffered irrecoverable physical corruption.
>
> **STATUS:** All rollback procedures documented below are design-validated but currently marked **[NOT EXECUTED - DESIGN VALIDATED ONLY]** as production remains read-only.

---

## 1. Rollback Architecture & Decision Matrix

| Rollback Level | Trigger Scenario | Action Scope | Data Loss Risk |
|---|---|---|---|
| **Level 1: Fast Traffic Fallback** | Nginx returns 502 Bad Gateway; Next.js app crashed immediately upon launch. | Revert Nginx proxy to serve static `public_html` Coming Soon page. Stop PM2. | **ZERO DATA LOSS.** Database untouched. |
| **Level 2: Code Version Rollback** | Frontend bug, styling defect, or Next.js runtime error discovered post-launch. | Stop PM2, revert `/home/trulyderma/web/trulyderma.com/nodeapp` to previous release, restart PM2. | **ZERO DATA LOSS.** All newly collected enquiries remain safe in MariaDB. |
| **Level 3: Full Disaster Recovery** | Fatal database engine corruption or catastrophic server misconfiguration. | Dump live data first, restore database from pre-deployment snapshot, revert Nginx. | **High Risk.** Requires manual reconciliation of any enquiries captured before failure. |

---

## 2. Pre-Rollback Data Extraction Directive
Before executing ANY recovery operation that touches the database:
```bash
# SSH into VPS
ssh root@189.72.155.113

# ALWAYS capture an emergency delta dump of newly received bookings & enquiries!
EMERGENCY_DUMP="/root/emergency_enquiries_dump_$(date +%Y%m%d_%H%M%S).sql"

mysqldump -u trulyderma_app -p trulyderma_prod Booking ContactEnquiry EnquiryNote > "$EMERGENCY_DUMP"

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

## 4. Level 2: Code Rollback (Preserving MariaDB Data) `[NOT EXECUTED]`
If a previous application build needs to be restored without losing newly received patient data:
```bash
cd /home/trulyderma/web/trulyderma.com/

# 1. Archive the problematic deployment
mv nodeapp nodeapp_failed_$(date +%Y%m%d_%H%M%S)

# 2. Restore previous stable nodeapp backup
if [ -d "nodeapp.backup" ]; then
    cp -a nodeapp.backup nodeapp
    cd nodeapp
    sudo -u trulyderma pm2 restart trulyderma-web
else
    # Or checkout previous release commit
    git clone -b main https://github.com/choprakapil/TruleyDerma-Next.git nodeapp
    cd nodeapp
    cp /root/pre_deploy_backups_*/.env.production .env
    sudo -u trulyderma npm ci --production=false
    sudo -u trulyderma npm run build
    sudo -u trulyderma pm2 restart trulyderma-web
fi

# 3. Verify MariaDB records remain intact
mysql -u trulyderma_app -p trulyderma_prod -e "SELECT count(*) AS total_bookings FROM Booking;"
```

---

## 5. Level 3: Database Restoration (Disaster Only) `[NOT EXECUTED]`
If the database schema was severely corrupted:
```bash
# 1. Ensure delta dump was captured as specified in Section 2!
cat "$EMERGENCY_DUMP" | grep -i "INSERT INTO" || echo "No new records to preserve"

# 2. Restore from pre-deployment database snapshot
PRE_DEPLOY_DUMP=$(ls -t /root/pre_deploy_backups_*/all_databases_snapshot.sql | head -n 1)

if [ -f "$PRE_DEPLOY_DUMP" ]; then
    mysql -u root < "$PRE_DEPLOY_DUMP"
    echo "Database restored from $PRE_DEPLOY_DUMP"
fi

# 3. Re-import any delta enquiries captured in Step 1
mysql -u trulyderma_app -p trulyderma_prod < "$EMERGENCY_DUMP" 2>/dev/null || true
```

---

## 6. Post-Rollback Health & Verification Checklist

1. [ ] **Public Site Restored:** `https://trulyderma.com` returns HTTP 200.
2. [ ] **SSL Certificates Valid:** Let's Encrypt certificate remains attached and active (no TLS expiration or domain mismatch).
3. [ ] **Zero Database Regression:** Confirmed that `Booking` and `ContactEnquiry` tables exist and retain all rows collected during runtime.
4. [ ] **PM2 Clean State:** `pm2 status` shows processes are either stopped or running cleanly with 0 restarts.
5. [ ] **Log Inspection:** Checked `/home/trulyderma/.pm2/logs/` and `/var/log/nginx/domains/trulyderma.com.error.log` for residual errors.
6. [ ] **Notification:** Report exact rollback root cause and resolution status to engineering leadership.
