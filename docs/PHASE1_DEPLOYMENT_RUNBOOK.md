# TrulyDerma Phase 1: Production Deployment Runbook

> [!IMPORTANT]
> **Production Safety Notice:** This runbook describes the exact procedure for production deployment. Execution is strictly gated until explicit user authorization is provided. Production remains READ-ONLY until approved.

---

## 1. Pre-Deployment Readiness Checklist
- [x] Local source verified on Git branch `release/v1-enquiries`
- [x] Zero compilation errors on Next.js production build (`npm run build` exited with code 0)
- [x] 30/30 comprehensive automated tests passed (`run_phase1_tests.mjs`)
- [x] Production VPS environment verified: Ubuntu 22.04 LTS, HestiaCP 1.10.9, Node.js v22.23.5, MariaDB running on port 3306, Nginx active on 80/443 with valid SSL for `trulyderma.com` / `www.trulyderma.com`.
- [x] PM2 installed on VPS with `pm2-logrotate`.

---

## 2. Production Step-by-Step Deployment Procedure

### Step 1: Create Production Database in HestiaCP
Log in to HestiaCP (`https://panel.trulyderma.in:8083`) or SSH to VPS:
```bash
# SSH into production VPS
ssh root@189.72.155.113

# Create database via HestiaCP CLI for user 'trulyderma'
v-add-database trulyderma trulyderma_prod trulyderma_user '<GENERATE_STRONG_PASSWORD>' mysql localhost
```

### Step 2: Push Git Release Branch to GitHub
On local machine:
```bash
cd /Users/apple/Downloads/trulyderma-cms
git add .
git commit -m "feat: release Phase 1 production launch (enquiries, bookings & admin panel)"
git push origin release/v1-enquiries
```

### Step 3: Deploy Application Code to VPS
On VPS:
```bash
# Clone or update application in /home/trulyderma/web/trulyderma.com/nodeapp
cd /home/trulyderma/web/trulyderma.com/
git clone -b release/v1-enquiries https://github.com/choprakapil/TruleyDerma-Next.git nodeapp
cd nodeapp

# Configure production environment variables
cat << 'EOF' > .env.production
DATABASE_URL="mysql://trulyderma_user:<GENERATE_STRONG_PASSWORD>@localhost:3306/trulyderma_prod"
NODE_ENV="production"
PORT=3000
NEXT_PUBLIC_SITE_URL="https://trulyderma.com"
SESSION_SECRET="<GENERATE_RANDOM_64_CHAR_HEX_SECRET>"
EOF

cp .env.production .env
```

### Step 4: Install Dependencies & Run Database Migration
On VPS:
```bash
npm ci --production=false
npx prisma db push --accept-data-loss=false
npx prisma generate
node prisma/seed.js
npm run build
```

### Step 5: Configure PM2 Process
On VPS:
```bash
# Start or restart Next.js application on Port 3000
pm2 start npm --name "trulyderma-web" -- start -- -p 3000
pm2 save
```

### Step 6: Verify Nginx Proxy Configuration
Ensure HestiaCP domain proxy template routes port 3000:
```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```
Reload Nginx:
```bash
systemctl reload nginx
```

---

## 3. Post-Deployment Verification (Smoke Tests)
1. **Public Site:** Open `https://trulyderma.com` -> verify 3D butterfly, GSAP scroll, and styling.
2. **Booking Submission:** Open Booking Modal, submit test appointment -> verify `TD-2026-XXXX` generated and WhatsApp link opened.
3. **Contact Submission:** Visit `https://trulyderma.com/contact`, submit enquiry -> verify confirmation.
4. **Admin Portal:** Visit `https://trulyderma.com/admin/login`, log in with seeded credentials -> verify dashboard metrics, booking inspection, and note creation.
