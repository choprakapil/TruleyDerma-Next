#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# TrulyDerma CMS Production Deployment Script (HestiaCP + PM2 + MariaDB)
# Target Server: trulyderma-kvm1 (189.72.155.113)
# Domain: trulyderma.com (HestiaCP user: admin, template: nextjs)
# =============================================================================

APP_ROOT="/home/admin/apps/trulyderma"
RELEASE_DIR="${APP_ROOT}/releases/v1"
SHARED_DIR="${APP_ROOT}/shared"
UPLOAD_DIR="${SHARED_DIR}/uploads"
BACKUP_DIR="${APP_ROOT}/backups"
PM2_HOME_DIR="${SHARED_DIR}/.pm2"
HESTIA_USER="admin"
DOMAIN="trulyderma.com"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

echo "==> [1/7] Preparing shared directories and permissions..."
mkdir -p "${UPLOAD_DIR}" "${BACKUP_DIR}"
chown -R "${HESTIA_USER}:${HESTIA_USER}" "${UPLOAD_DIR}" "${BACKUP_DIR}"

cd "${RELEASE_DIR}"

if [ ! -f "${SHARED_DIR}/.env" ]; then
  echo "ERROR: ${SHARED_DIR}/.env not found!"
  exit 1
fi

echo "==> [2/7] Backing up production database before migration..."
node -e '
const fs = require("fs");
const { execFileSync } = require("child_process");
const envText = fs.readFileSync(process.argv[1], "utf8");
const m = envText.match(/^DATABASE_URL=(.+)$/m);
if (!m) throw new Error("DATABASE_URL missing in .env");
const dbUrl = m[1].trim().replace(/^["\x27]|["\x27]$/g, "");
const u = new URL(dbUrl);
const dbName = u.pathname.replace(/^\//, "");
const dumpBin = fs.existsSync("/usr/bin/mariadb-dump") ? "mariadb-dump" : "mysqldump";
const sql = execFileSync(dumpBin, ["--single-transaction", "--routines", "--triggers", dbName], {
  maxBuffer: 64 * 1024 * 1024,
});
fs.writeFileSync(process.argv[2], sql);
console.log("Backup written:", process.argv[2], sql.length, "bytes");
' "${SHARED_DIR}/.env" "${BACKUP_DIR}/db_pre_deploy_${TIMESTAMP}.sql"

echo "==> [3/7] Pulling latest code from GitHub (main)..."
su -s /bin/bash "${HESTIA_USER}" -c "cd '${RELEASE_DIR}' && git fetch origin && git pull --ff-only origin main"

echo "==> [4/7] Installing dependencies & generating Prisma client..."
su -s /bin/bash "${HESTIA_USER}" -c "cd '${RELEASE_DIR}' && npm ci && npx prisma generate"

echo "==> [5/7] Applying safe database migrations & idempotent CMS seed..."
su -s /bin/bash "${HESTIA_USER}" -c "cd '${RELEASE_DIR}' && npx prisma migrate deploy && node prisma/seed.js"

echo "==> [6/7] Building production Next.js bundle..."
su -s /bin/bash "${HESTIA_USER}" -c "cd '${RELEASE_DIR}' && npm run build"

echo "==> [7/7] Reloading PM2 & verifying HestiaCP reverse proxy..."
su -s /bin/bash "${HESTIA_USER}" -c "PM2_HOME='${PM2_HOME_DIR}' pm2 startOrReload '${RELEASE_DIR}/ecosystem.config.js' --update-env && PM2_HOME='${PM2_HOME_DIR}' pm2 save"

if [ -x /usr/local/hestia/bin/v-rebuild-web-domain ]; then
  /usr/local/hestia/bin/v-rebuild-web-domain "${HESTIA_USER}" "${DOMAIN}" || true
fi

sleep 3
curl -fsS -o /dev/null -w "Local Next.js HTTP %{http_code}\n" http://127.0.0.1:3000/
curl -fsS -o /dev/null -w "Public HTTPS HTTP %{http_code}\n" "https://${DOMAIN}/"

echo "Deployment completed cleanly at ${TIMESTAMP}."
