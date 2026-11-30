# TrulyDerma Phase 1: Production Deployment Runbook

> [!IMPORTANT]
> **SAFETY DIRECTIVE:** This runbook documents the exact, verified deployment procedure for Release 1 (`v1.0.0-enquiries`). In compliance with production safety rules, **all production commands in this document are currently marked [NOT EXECUTED - PENDING USER APPROVAL]**. Execution will only occur after explicit human authorization.

---

## 1. System Specifications & Pre-Deployment Audit

### 1.1 Server & Platform Matrix
- **Target Host:** KVM 1 Trulyderma (`panel.trulyderma.in`)
- **Public IP:** `189.72.155.113`
- **Operating System:** Ubuntu 22.04.5 LTS
- **Hardware Resources:** 1 vCPU, ~3.8 GiB RAM, ~40 GiB NVMe SSD
- **Control Panel:** HestiaCP 1.10.9
- **Domain Names:** `trulyderma.com`, `www.trulyderma.com`
- **Reverse Proxy:** Nginx (standalone reverse proxy mode, no Apache)
- **SSL Termination:** Let's Encrypt SSL certificates active and auto-renewing via HestiaCP
- **Node.js Runtime:** v22.23.5 (verified on VPS)
- **Package Manager:** npm v10.9.9 (verified on VPS)
- **Database Engine:** MariaDB 10.6+ (running on port 3306)
- **Process Manager:** PM2 (global, with `pm2-logrotate` active)
- **Application Port Binding:** `127.0.0.1:3000` (Strictly loopback, never `0.0.0.0`)

### 1.2 User Ownership & Directory Layout
- **HestiaCP Web User:** `trulyderma` (non-root)
- **Application Web Root:** `/home/trulyderma/web/trulyderma.com/`
- **Existing Static Site:** `/home/trulyderma/web/trulyderma.com/public_html/` (Preserved intact)
- **Versioned Releases Root:** `/home/trulyderma/web/trulyderma.com/releases/`
- **Active Release Directory:** `/home/trulyderma/web/trulyderma.com/releases/v1.0.0-enquiries/`
- **Active Symlink:** `/home/trulyderma/web/trulyderma.com/current -> /home/trulyderma/web/trulyderma.com/releases/v1.0.0-enquiries/`
- **PM2 Daemon Context:** Run PM2 under the `trulyderma` system user to prevent root file-ownership permission conflicts and preserve environment security.

---

## 2. Pre-Deployment Verification Checklist (Local Workspace)

- [x] **Git Release Branch:** `release/v1-enquiries`
- [x] **Git Clean Status:** Working tree verified, tracked against base commit `9e9fb6f8411433d83f56b639bfef04c5884517f1`.
- [x] **Original Project Safety:** `/Users/apple/Downloads/derma/` preserved read-only at base commit `9e9fb6f8411433d83f56b639bfef04c5884517f1`.
- [x] **Database ORM, Security & Unit Suite:** 72/72 tests passed (`test/run_phase1_tests.mjs`).
  - Idempotency key validation, canonical E.164 phone normalization, explicit affirmative consent, constant-time dummy bcrypt comparison, dual-layer login rate limiting, trusted proxy IP verification, `payloadHash` storage, and `onDelete: Restrict, onUpdate: Restrict` cascading deletion prevention.
- [x] **Centralized Content Architecture Validation:** 111/111 assertions passed (`test/validate_content.mjs`).
  - 15 JSON content files in `content/` validated for syntax, required schema attributes, branch locations, treatment catalogs, and internal link integrity.
- [x] **Backup & Recovery Matrix:** 14/15 tests passed on disposable database (`test/run_backup_recovery_test.sh`). 1 limitation documented (physical record deletions require binary logs).
- [x] **Prisma Migration Verification:** Migration SQL `prisma/migrations/20261123000000_init_phase1/migration.sql` verified with `prisma migrate deploy` on disposable local database `trulyderma_migration_test`.
- [x] **No Secrets Committed:** `.env` and `.env*.local` strictly ignored via `.gitignore`; test credentials generated dynamically at runtime.

---

## 3. Step-by-Step Production Deployment Procedure

### Phase 1: Pre-Deployment Backup & Snapshot `[NOT EXECUTED - PENDING USER APPROVAL]`
Before modifying any configuration on the production server, capture immutable state snapshots using strict error-handling:
```bash
# 1. SSH into the production server
ssh root@189.72.155.113

# 2. Execute strict pre-deployment backup script
sudo bash << 'EOF'
set -euo pipefail
umask 077

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/root/pre_deploy_backups_${TIMESTAMP}"
DB_NAME="trulyderma_prod"
DB_USER="trulyderma_app"
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_pre_deploy.sql"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

# Check available disk space (require at least 500MB free)
AVAILABLE_MB=$(df -m "$BACKUP_DIR" | awk 'NR==2 {print $4}')
if [ "$AVAILABLE_MB" -lt 500 ]; then
    echo "ERROR: Insufficient disk space: ${AVAILABLE_MB}MB available, required 500MB" >&2
    exit 1
fi

# Guard against accidental overwrite
if [ -e "$BACKUP_FILE" ]; then
    echo "ERROR: Backup file $BACKUP_FILE already exists. Refusing overwrite." >&2
    exit 1
fi

# Snapshot existing public_html (preserving Coming Soon assets)
cp -a /home/trulyderma/web/trulyderma.com/public_html "$BACKUP_DIR/public_html_backup"

# Snapshot existing Nginx domain configuration (checking file existence visibly)
if ls /etc/nginx/conf.d/domains/trulyderma.com.* 1>/dev/null 2>&1; then
    cp -a /etc/nginx/conf.d/domains/trulyderma.com.* "$BACKUP_DIR/"
fi

# Isolated database dump of trulyderma_prod (NEVER dumping all databases)
# If database already exists from a prior install:
if mysql -u root -e "USE ${DB_NAME};" 2>/dev/null; then
    echo "Capturing base snapshot of existing ${DB_NAME}..."
    mysqldump -u root \
        --single-transaction \
        --quick \
        --triggers \
        --routines \
        "$DB_NAME" > "$BACKUP_FILE"

    test -s "$BACKUP_FILE" || { echo "ERROR: Backup file is empty!" >&2; exit 1; }

    if ! tail -n 10 "$BACKUP_FILE" | grep -q "Dump completed on"; then
        echo "ERROR: Backup integrity check failed: 'Dump completed on' signature missing!" >&2
        exit 1
    fi

    chmod 600 "$BACKUP_FILE"
    sha256sum "$BACKUP_FILE" > "${BACKUP_FILE}.sha256"
    sha256sum -c "${BACKUP_FILE}.sha256"
    echo "Pre-deployment database snapshot secured: ${BACKUP_FILE}"
else
    echo "Fresh database provisioning: ${DB_NAME} does not yet exist. Skipping pre-dump."
fi

echo "Pre-deployment backups successfully secured in $BACKUP_DIR"
EOF
```

---

### Phase 2: Production Database Provisioning in HestiaCP `[NOT EXECUTED]`
Provision a dedicated, isolated MariaDB database with a dedicated user and restricted localhost permissions:
```bash
# Generate a cryptographically secure 24-character database password
PROD_DB_PASS=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9' | head -c 24)

# Create database via HestiaCP CLI for user 'trulyderma'
# Database name will be: trulyderma_prod
# Database user will be: trulyderma_app
v-add-database trulyderma trulyderma_prod trulyderma_app "$PROD_DB_PASS" mysql localhost

# Verify database access from localhost (must exit with code 0)
mysql -u trulyderma_app -p"$PROD_DB_PASS" -h localhost -e "USE trulyderma_prod; SELECT DATABASE();"
```

---

### Phase 3: Push Release Code to GitHub & Deploy Release Directory on VPS `[NOT EXECUTED]`
On local machine:
```bash
cd /Users/apple/Downloads/trulyderma-cms
git push origin release/v1-enquiries
```

On production VPS:
```bash
# Create versioned releases structure under user 'trulyderma'
mkdir -p /home/trulyderma/web/trulyderma.com/releases
cd /home/trulyderma/web/trulyderma.com/releases

# Clone release branch into dedicated version directory
RELEASE_DIR="/home/trulyderma/web/trulyderma.com/releases/v1.0.0-enquiries"
git clone -b release/v1-enquiries https://github.com/choprakapil/TruleyDerma-Next.git "$RELEASE_DIR"
cd "$RELEASE_DIR"

# Verify HEAD commit SHA matches audited release SHA (73e25ae0f3c693e9a88747d2ea9de860963257bc)
CURRENT_SHA=$(git rev-parse HEAD)
if [ "$CURRENT_SHA" != "73e25ae0f3c693e9a88747d2ea9de860963257bc" ]; then
    echo "FATAL: Cloned SHA $CURRENT_SHA does not match audited release SHA 73e25ae0f3c693e9a88747d2ea9de860963257bc" >&2
    exit 1
fi

# Set file ownership to trulyderma user
chown -R trulyderma:trulyderma /home/trulyderma/web/trulyderma.com/releases
```

---

### Phase 4: Production Environment Configuration `[NOT EXECUTED]`
Generate production `.env.production` file on the VPS (ensuring permissions are `chmod 600`):
```bash
cd /home/trulyderma/web/trulyderma.com/releases/v1.0.0-enquiries

PROD_SESSION_SECRET=$(openssl rand -hex 32)

cat << EOF > .env.production
DATABASE_URL="mysql://trulyderma_app:${PROD_DB_PASS}@localhost:3306/trulyderma_prod"
NODE_ENV="production"
PORT=3000
HOSTNAME="127.0.0.1"
NEXT_PUBLIC_APP_URL="https://trulyderma.com"
SESSION_SECRET="${PROD_SESSION_SECRET}"
EOF

chmod 600 .env.production
cp .env.production .env
chown trulyderma:trulyderma .env*
```

---

### Phase 5: Dependencies, Prisma Migration & Build on 1-vCPU Server `[NOT EXECUTED]`
Apply reviewed Prisma migration SQL using `prisma migrate deploy` (NEVER `prisma db push` in production) and enforce memory constraints during build:
```bash
cd /home/trulyderma/web/trulyderma.com/releases/v1.0.0-enquiries

# Run clean install
sudo -u trulyderma npm ci --production=false

# Apply reviewed Prisma migration SQL to production MariaDB
sudo -u trulyderma npx prisma migrate deploy

# Generate production Prisma Client
sudo -u trulyderma npx prisma generate

# Seed initial admin and receptionist accounts (idempotent upsert)
sudo -u trulyderma node prisma/seed.js

# Build production Next.js bundle with capped memory to prevent OOM
sudo -u trulyderma NODE_OPTIONS="--max-old-space-size=1536" npm run build

# Atomic symlink activation
ln -sfn /home/trulyderma/web/trulyderma.com/releases/v1.0.0-enquiries /home/trulyderma/web/trulyderma.com/current
```

---

### Phase 6: PM2 Process Management & Log Rotation `[NOT EXECUTED]`
Configure PM2 under the `trulyderma` user:
```bash
# Switch to trulyderma user environment
sudo -u trulyderma bash << 'EOF'
cd /home/trulyderma/web/trulyderma.com/current

# Configure PM2 logrotate to prevent disk filling
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 10
pm2 set pm2-logrotate:compress true

# Start Next.js application bound to localhost:3000 with memory limit
pm2 start npm --name "trulyderma-web" --max-memory-restart 1536M -- start -- -p 3000 -H 127.0.0.1

# Save PM2 state for system reboot persistence
pm2 save
EOF

# Ensure PM2 startup script is active on systemd
pm2 startup systemd -u trulyderma --hp /home/trulyderma
```

---

### Phase 7: Nginx Reverse Proxy Configuration & SSL Verification `[NOT EXECUTED]`
HestiaCP manages Nginx configuration templates. Configure the domain reverse proxy template to route traffic to `http://127.0.0.1:3000`:
```bash
# 1. Update HestiaCP web template for trulyderma.com
cat << 'EOF' > /home/trulyderma/conf/web/trulyderma.com/nginx.ssl.conf_custom
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 60s;
    proxy_connect_timeout 60s;
}

# Cache static Next.js assets
location /_next/static/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
    expires 365d;
    access_log off;
    add_header Cache-Control "public, max-age=31536000, immutable";
}
EOF

# 2. Test Nginx syntax
nginx -t

# 3. Reload Nginx without dropping existing TLS connections
systemctl reload nginx
```

---

### Phase 8: Post-Deployment Smoke Tests & Verification Policy `[NOT EXECUTED]`
Execute immediate health checks from the VPS terminal and external browser:

1. **Loopback Health Check (Non-Persistent):**
   ```bash
   curl -I http://127.0.0.1:3000
   # Expected: HTTP/1.1 200 OK
   ```
2. **Public HTTPS Reachability (Non-Persistent):**
   ```bash
   curl -I https://trulyderma.com
   # Expected: HTTP/2 200, strict-transport-security, valid SSL
   ```
3. **Edge Middleware Guard Verification (Non-Persistent):**
   ```bash
   curl -I https://trulyderma.com/admin/dashboard
   # Expected: HTTP/2 307 Redirect to /admin/login
   ```
4. **Controlled End-to-End Form Verification Policy:**
   - **Default Rule:** Routine deployments rely on non-persistent HTTP checks 1–3. No production database records are created.
   - **If End-to-End Submission is Mandated:** Requires explicit human deployment-owner approval.
   - **Identifiable Test Marker:** The submission MUST use distinct test metadata:
     - **Patient Name:** `[SYSTEM_TEST_VERIFICATION_DO_NOT_CALL]`
     - **Phone:** `+919999900000`
     - **Email:** `deploy-verify@trulyderma.test`
     - **Location:** `Pitampura`
     - **Treatment:** `Hydra Facial`
   - **Staff Briefing:** Clinical and reception staff must be briefed prior to deployment to ensure no patient outreach or WhatsApp follow-up is initiated for this test record.
   - **Post-Verification Marking:** An administrator logs into `/admin/bookings`, verifies the record appears, appends an internal clinical note `VERIFICATION_COMPLETE_DEPLOYMENT_HEALTHY`, and transitions the status to `CANCELLED`.
   - **Data Protection Directive:** Real patient records must **NEVER** be deleted or purged during cleanup.
