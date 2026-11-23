# TrulyDerma Phase 1: Production Rollback Plan

## 1. Rollback Scenarios
In the unlikely event of runtime instability, database connectivity failure, or unexpected proxy anomalies during deployment, this rollback plan restores production service in under 3 minutes.

---

## 2. Immediate Rollback Steps

### Scenario A: Next.js App Fails to Start or Return 502
```bash
# SSH into production VPS
ssh root@189.72.155.113

# 1. Inspect error logs
pm2 logs trulyderma-web --lines 50

# 2. Stop PM2 process
pm2 stop trulyderma-web

# 3. If previous build backup exists, revert:
cd /home/trulyderma/web/trulyderma.com/
if [ -d "nodeapp.backup" ]; then
    rm -rf nodeapp
    mv nodeapp.backup nodeapp
    cd nodeapp
    pm2 restart trulyderma-web
fi
```

### Scenario B: Database Connectivity or Data Migration Failure
```bash
# Verify MariaDB service
systemctl status mariadb

# If schema push needs to be rolled back:
cd /home/trulyderma/web/trulyderma.com/nodeapp
# Prisma db push does not destroy previous data unless forced.
# To dump current data safely:
mysqldump -u trulyderma_user -p trulyderma_prod > /root/backup_before_rollback.sql
```

### Scenario C: Fallback to Maintenance Page
If an extended investigation is needed:
```bash
cat << 'EOF' > /home/trulyderma/web/trulyderma.com/public_html/maintenance.html
<!DOCTYPE html>
<html>
<head><title>TrulyDerma - Scheduled Maintenance</title></head>
<body style="font-family:sans-serif;text-align:center;padding:50px;">
  <h1>TrulyDerma Dermatology Clinic</h1>
  <p>Our online portal is undergoing scheduled maintenance. For appointments, call +91 99990 86100.</p>
</body>
</html>
EOF

# Temporarily point Nginx to maintenance page
sed -i 's|proxy_pass http://127.0.0.1:3000;|#proxy_pass http://127.0.0.1:3000;\n    root /home/trulyderma/web/trulyderma.com/public_html;\n    try_files /maintenance.html =503;|g' /etc/nginx/conf.d/domains/trulyderma.com.conf
systemctl reload nginx
```
