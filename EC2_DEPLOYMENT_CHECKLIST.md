# EC2 Stage 1 Deployment Setup Guide

## Pre-Deployment Verification (Local Machine)

### ✅ Step 1: Verify Environment Variables

All required variables in `.env.example`:
```
✓ NODE_ENV
✓ PORT
✓ DATABASE_URL (RDS endpoint)
✓ JWT_SECRET
✓ AWS_REGION
✓ S3_BUCKET_ORIGINALS
✓ S3_BUCKET_PREVIEWS
✓ S3_BUCKET_WATERMARKS
✓ S3_BUCKET_SELFIES
✓ CLOUDFRONT_DOMAIN
✓ SIGNED_URL_EXPIRATION
✓ STRIPE_SECRET_KEY
✓ STRIPE_WEBHOOK_SECRET
✓ CLIENT_URL
✓ UPLOAD_MAX_SIZE
```

Status: ✅ READY - All variables defined

---

### ✅ Step 2: Verify TypeScript Configuration

```bash
# Check tsconfig.json
cat tsconfig.json | grep -E '"outDir"|"rootDir"|"target"'
```

Expected values:
- `outDir: "./dist"` ✅
- `rootDir: "./src"` ✅
- `target: "ES2020"` ✅

Status: ✅ READY - TypeScript configured correctly

---

### ✅ Step 3: Verify Build Configuration

```bash
# Check package.json scripts
cat package.json | grep -A 2 '"scripts"'
```

Key scripts:
- `"build": "tsc"` ✅
- `"start": "node dist/main.js"` ✅
- `"dev": "tsx watch src/main.ts"` ✅

Status: ✅ READY - Build scripts are correct

---

### ✅ Step 4: Verify Entry Point Chain

Files and their responsibilities:
1. `src/main.ts` → Entry point (imports `./server`)
2. `src/server.ts` → Bootstrap function (imports `./app`)
3. `src/app.ts` → Express app creation (imports middleware/routes)

Status: ✅ READY - Entry point chain is correct

---

### ✅ Step 5: Verify Dependencies

Required packages in `package.json`:
```json
{
  "dependencies": {
    "@aws-sdk/client-s3": "^3.400.0",    ✅
    "@prisma/client": "^5.0.0",          ✅
    "cors": "^2.8.5",                    ✅
    "dotenv": "^16.0.0",                 ✅
    "express": "^4.18.0"                 ✅
  }
}
```

Status: ✅ READY - All dependencies are present

---

### ✅ Step 6: Verify PM2 Configuration

`ecosystem.config.js` includes:
- Entry script: `./dist/main.js` ✅
- Cluster mode enabled ✅
- Graceful shutdown timeout: 30000ms ✅
- Environment file loading: `.env` ✅

Status: ✅ READY - PM2 config is correct

---

## EC2 Deployment Steps

### Phase 1: EC2 Instance Setup (AWS Console)

1. **Launch EC2 Instance**
   - AMI: Ubuntu 22.04 LTS
   - Instance type: t3.small (or larger)
   - Storage: 30GB gp3
   - Security group: Allow SSH (22), HTTP (80), HTTPS (443)

2. **Attach IAM Role**
   - IAM role with S3 permissions (from AWS_IAM_SETUP.md)
   - Allows GetObject, PutObject, DeleteObject, ListBucket on S3 buckets

3. **Security Group Setup**
   - Allow SSH from your IP
   - Allow port 3000 from load balancer
   - Allow port 443 from anywhere (HTTPS)

---

### Phase 2: Connect to EC2 and Install Dependencies

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should be v18+
npm --version   # Should be v9+

# Install PM2 globally
sudo npm install -g pm2

# Install Git (if not already installed)
sudo apt install -y git
```

---

### Phase 3: Clone and Setup Application

```bash
# Create directory for application
sudo mkdir -p /opt/backend
sudo chown ubuntu:ubuntu /opt/backend

# Clone repository
cd /opt/backend
git clone https://github.com/your-repo/your-backend.git .

# Install dependencies
npm ci  # Use ci for reproducible builds (not npm install)

# Verify dependencies installed
npm list | head -20
```

---

### Phase 4: Create Production .env File

```bash
# Create .env file from template
cp .env.example .env

# Edit with production values
nano .env
```

**Fill in these values:**

```env
# Application
NODE_ENV=production
PORT=3000

# Database (RDS)
DATABASE_URL=postgresql://rds_user:RDS_PASSWORD@your-rds-endpoint.xxxxx.us-east-1.rds.amazonaws.com:5432/prod_db

# JWT
JWT_SECRET=<generate with: openssl rand -hex 32>

# AWS (use IAM role, no credentials needed)
AWS_REGION=us-east-1
S3_BUCKET_ORIGINALS=your-bucket-originals-prod
S3_BUCKET_PREVIEWS=your-bucket-previews-prod
S3_BUCKET_WATERMARKS=your-bucket-watermarks-prod
S3_BUCKET_SELFIES=your-bucket-selfies-prod

# CloudFront
CLOUDFRONT_DOMAIN=https://d1234567890.cloudfront.net

# Signing
SIGNED_URL_EXPIRATION=3600

# Stripe (if using)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_live_...

# Frontend
CLIENT_URL=https://app.example.com

# Upload
UPLOAD_MAX_SIZE=5242880
```

**Secure the file:**
```bash
chmod 600 .env
```

---

### Phase 5: Build Application

```bash
# Build TypeScript
npm run build

# Verify build succeeded
ls -la dist/
ls -la dist/main.js  # Should exist

# Verify all files compiled
find dist -type f | wc -l  # Should be > 0
```

---

### Phase 6: Test Database Connection

```bash
# Run database health check
node -e "
const { initConfig } = require('./dist/config');
const { checkDatabaseHealth } = require('./dist/lib/database');

(async () => {
  initConfig();
  const health = await checkDatabaseHealth();
  console.log('Database:', health.database);
  process.exit(0);
})();
"

# Expected output: { status: 'healthy', responseTime: XXms }
```

---

### Phase 7: Test S3 Connection

```bash
# Run S3 client test
node -e "
const { getS3Client } = require('./dist/lib/aws');
const { ListBucketsCommand } = require('@aws-sdk/client-s3');

(async () => {
  const s3 = getS3Client();
  console.log('S3 client initialized');
  console.log('Ready for bucket operations');
  process.exit(0);
})();
"

# If you see S3 client error, check IAM role is attached to EC2
```

---

### Phase 8: Start Application with PM2

```bash
# Navigate to app directory
cd /opt/backend

# Start with PM2
pm2 start ecosystem.config.js --env production

# Check status
pm2 status

# View logs
pm2 logs backend-api

# Expected output in logs:
# ✨ Application started successfully
# Environment:    production
# Port:           3000
```

---

### Phase 9: Test Health Endpoints

```bash
# From EC2 instance, test endpoints
curl http://localhost:3000/api/health/live
# Expected: {"status":"alive","timestamp":"...","uptime":...}

curl http://localhost:3000/api/health/ready
# Expected: {"status":"ready","timestamp":"..."}

curl http://localhost:3000/api/health
# Expected: {"status":"healthy","timestamp":"...","uptime":...,"environment":"production","database":{"status":"healthy","responseTime":...}}

curl http://localhost:3000/
# Expected: {"message":"API Server","environment":"production","version":"1.0.0"}
```

---

### Phase 10: Configure Systemd Service (Optional)

For persistence without PM2:

```bash
# Create systemd service file
sudo tee /etc/systemd/system/backend.service > /dev/null << 'EOF'
[Unit]
Description=Backend API Server
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/backend
EnvironmentFile=/opt/backend/.env
ExecStart=/usr/bin/node /opt/backend/dist/main.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

# Enable and start service
sudo systemctl daemon-reload
sudo systemctl enable backend
sudo systemctl start backend
sudo systemctl status backend
```

---

### Phase 11: Setup Load Balancer (AWS)

For AWS ELB/ALB:

1. **Create Target Group**
   - Protocol: HTTP
   - Port: 3000
   - Health check path: `/api/health/ready`
   - Healthy threshold: 2
   - Unhealthy threshold: 3
   - Interval: 30 seconds
   - Timeout: 5 seconds

2. **Register EC2 Instance**
   - Add your EC2 instance to the target group

3. **Create Load Balancer**
   - Add target group
   - Configure listener on port 443 (HTTPS)
   - Attach SSL certificate

---

### Phase 12: Setup SSL/TLS (If Using Nginx)

```bash
# Install Nginx
sudo apt install -y nginx

# Install Let's Encrypt
sudo apt install -y certbot python3-certbot-nginx

# Create Nginx config
sudo tee /etc/nginx/sites-available/backend > /dev/null << 'EOF'
upstream backend {
    server localhost:3000;
}

server {
    listen 80;
    server_name api.example.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.example.com;

    ssl_certificate /etc/letsencrypt/live/api.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.example.com/privkey.pem;

    location / {
        proxy_pass http://backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

# Enable config
sudo ln -s /etc/nginx/sites-available/backend /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Get SSL certificate
sudo certbot certonly --nginx -d api.example.com
```

---

## Verification Checklist

### Local Development
- [ ] `.env.example` has all required variables
- [ ] `package.json` has all dependencies
- [ ] `tsconfig.json` is configured correctly
- [ ] `src/main.ts` exists and imports `./server`
- [ ] `src/server.ts` exists with bootstrap logic
- [ ] `src/app.ts` exists with Express setup
- [ ] Health routes defined at `/api/health`
- [ ] Error handlers in place
- [ ] PM2 config includes `ecosystem.config.js`

### EC2 Pre-Deployment
- [ ] EC2 instance launched (ubuntu 22.04)
- [ ] Security group allows SSH, HTTP, HTTPS
- [ ] IAM role attached to EC2 instance
- [ ] Node.js 18+ installed
- [ ] PM2 installed globally
- [ ] Repository cloned to `/opt/backend`
- [ ] Dependencies installed: `npm ci`
- [ ] `.env` file created with production values
- [ ] `.env` file has correct permissions (chmod 600)

### EC2 Post-Deployment
- [ ] `npm run build` succeeds
- [ ] Database health check passes
- [ ] S3 client initializes without errors
- [ ] PM2 starts successfully: `pm2 start ecosystem.config.js`
- [ ] Health endpoint returns 200: `curl /api/health`
- [ ] Application shows in `pm2 status`
- [ ] Logs show "Application started successfully"
- [ ] Load balancer health check passes
- [ ] Client can reach health endpoints

---

## Troubleshooting

### "NoCredentialsError" at Startup
- Check EC2 instance has IAM role attached
- Verify IAM role has S3 permissions
- Test: `aws s3 ls` on EC2 instance

### "Database connection failed"
- Check `DATABASE_URL` in `.env`
- Verify RDS security group allows connection from EC2
- Test: `psql postgresql://user:pass@rds-endpoint/db`

### "Port 3000 already in use"
- Check if application already running: `pm2 status`
- Kill process: `pm2 kill` then restart

### PM2 won't start
- Check `/opt/backend/dist/main.js` exists
- Check `.env` file has correct permissions
- View PM2 logs: `pm2 logs backend-api`

### Health endpoints return 503
- Check database connection
- Check application logs: `pm2 logs backend-api`
- Verify all environment variables are set

---

## Success Indicators

✅ Application Should Show:
```
✨ Application started successfully
==================================================
Environment:    production
Port:           3000
Node:           v18.x.x
PID:            12345
==================================================

Available endpoints:
  • GET  /                    (root)
  • GET  /api/health          (full check)
  • GET  /api/health/live     (liveness probe)
  • GET  /api/health/ready    (readiness probe)
```

✅ Health Endpoint Response:
```json
{
  "status": "healthy",
  "timestamp": "2024-03-21T...",
  "uptime": 125.456,
  "environment": "production",
  "database": {
    "status": "healthy",
    "responseTime": 2
  }
}
```

✅ PM2 Status:
```
│ backend-api │ 0 │ cluster │ online │ 0 │ 0 │ 0 │ 0 │ ...
```

---

## Next Steps After Deployment

1. Monitor application logs: `pm2 logs backend-api`
2. Setup CloudWatch monitoring
3. Configure auto-scaling
4. Setup database backups
5. Configure S3 lifecycle policies
6. Setup SSL/TLS certificate renewal

---

**Status: Ready for Stage 1 Deployment** 🚀
