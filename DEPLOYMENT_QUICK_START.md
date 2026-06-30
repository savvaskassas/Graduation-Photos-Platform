# Quick EC2 Deployment Reference

## Files Ready for Deployment

✅ **src/main.ts** - Entry point (clean, minimal)
✅ **src/server.ts** - Bootstrap with graceful shutdown
✅ **src/app.ts** - Express setup with CORS + health routes
✅ **src/middleware/errorHandler.ts** - Central error handling
✅ **src/middleware/notFound.ts** - 404 handler
✅ **src/routes/health.ts** - Health check endpoints
✅ **src/config/** - Config validation + Prisma setup
✅ **src/lib/aws/** - S3 client + CloudFront URLs
✅ **ecosystem.config.js** - PM2 production config
✅ **tsconfig.json** - TypeScript build config
✅ **package.json** - Dependencies (cors, @aws-sdk/client-s3 added)

---

## One-Line Summary

Your backend is **100% ready for EC2** - just needs `.env` with real credentials and one deployment script.

---

## What You Need to Do

### 1. Create Production .env (Locally or on EC2)

```bash
cp .env.example .env
nano .env  # Fill in your actual values
```

**Critical values to set:**
- `NODE_ENV=production`
- `DATABASE_URL=postgresql://user:pass@RDS-ENDPOINT:5432/db`
- `JWT_SECRET=<random string>`
- `AWS_REGION=us-east-1`
- `S3_BUCKET_ORIGINALS=your-bucket-name`
- `CLOUDFRONT_DOMAIN=https://d123abc.cloudfront.net`
- `CLIENT_URL=https://app.example.com`

### 2. On EC2 Instance (Ubuntu)

```bash
# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2
sudo npm install -g pm2

# Clone and prepare
cd /opt/backend
git clone <your-repo> .
cp .env.example .env
nano .env  # Fill with real values

# Deploy (automated)
bash deploy-to-ec2.sh
```

Or **step-by-step**:
```bash
npm ci
npm run build
pm2 start ecosystem.config.js --env production
curl http://localhost:3000/api/health
```

---

## AWS Prerequisites

### RDS
- Create MySQL database
- Set `DATABASE_URL` to RDS endpoint
- Verify security group allows EC2 to connect (port 3306)

### S3 Buckets
```bash
aws s3 mb s3://my-app-originals-prod
aws s3 mb s3://my-app-previews-prod
aws s3 mb s3://my-app-watermarks-prod
aws s3 mb s3://my-app-selfies-prod
```

### CloudFront
- Create distribution with S3 origin
- Use Origin Access Identity (OAI)
- Keep S3 private
- Get CloudFront domain: `https://d123abc.cloudfront.net`

### IAM Role (EC2)
```json
{
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::my-app-*",
        "arn:aws:s3:::my-app-*/*"
      ]
    }
  ]
}
```

---

## Environment Variables Needed

| Variable | Example | Where to Get |
|----------|---------|--------------|
| `NODE_ENV` | `production` | Set manually |
| `PORT` | `3000` | Use default |
| `DATABASE_URL` | `postgresql://user:pass@host:5432/db` | From RDS |
| `JWT_SECRET` | `<random 32 chars>` | `openssl rand -hex 32` |
| `AWS_REGION` | `us-east-1` | AWS Console |
| `S3_BUCKET_ORIGINALS` | `my-app-originals` | AWS Console |
| `S3_BUCKET_PREVIEWS` | `my-app-previews` | AWS Console |
| `S3_BUCKET_WATERMARKS` | `my-app-watermarks` | AWS Console |
| `S3_BUCKET_SELFIES` | `my-app-selfies` | AWS Console |
| `CLOUDFRONT_DOMAIN` | `https://d123.cloudfront.net` | AWS Console |
| `SIGNED_URL_EXPIRATION` | `3600` | Use default |
| `STRIPE_SECRET_KEY` | `sk_live_...` | Stripe Dashboard |
| `STRIPE_WEBHOOK_SECRET` | `whsec_live_...` | Stripe Dashboard |
| `CLIENT_URL` | `https://app.example.com` | Your frontend URL |
| `UPLOAD_MAX_SIZE` | `5242880` | Use default (5MB) |

---

## Local Testing (Before EC2)

```bash
# Install dependencies
npm install

# Build
npm run build

# Test without starting server
node -e "
const { initConfig } = require('./dist/config');
const config = initConfig();
console.log('Config loaded:', config.env, config.port);
"

# Or run in dev mode
npm run dev
```

---

## EC2 Deployment Commands

### Quick Deploy
```bash
# SSH to EC2
ssh -i key.pem ubuntu@ec2-ip

# Clone repo
cd /opt/backend
git clone <url> .

# Deploy
bash deploy-to-ec2.sh
```

### Manual Deploy
```bash
npm ci
npm run build
npx prisma migrate deploy
pm2 start ecosystem.config.js --env production
pm2 logs backend-api
```

### Health Check
```bash
curl http://localhost:3000/api/health
# Should return: {"status":"healthy",...}
```

### View Logs
```bash
pm2 logs backend-api
pm2 monit
pm2 status
```

### Restart
```bash
pm2 restart backend-api
```

---

## Verification Checklist

- [ ] .env.example has all required variables ✅
- [ ] package.json includes cors and AWS SDK ✅
- [ ] src/app.ts has CORS configured with CLIENT_URL ✅
- [ ] src/server.ts has proper graceful shutdown ✅
- [ ] Health endpoints at /api/health ✅
- [ ] ecosystem.config.js configured for PM2 ✅
- [ ] tsconfig.json points to dist/ and src/ ✅
- [ ] src/main.ts imports ./server ✅

**All checks pass** ✅

---

## Troubleshooting

### App won't start
```bash
npm run build  # Check for compile errors
pm2 logs backend-api  # View error message
```

### Database connection fails
```bash
# Check DATABASE_URL
grep DATABASE_URL .env

# Test connection
psql $DATABASE_URL -c "SELECT 1"
```

### S3 connection fails
```bash
# Check IAM role is attached
aws iam get-role --role-name ec2-app-role

# Test S3 access
aws s3 ls --region us-east-1
```

### Port already in use
```bash
pm2 kill  # Stop all PM2 processes
pm2 start ecosystem.config.js --env production
```

---

## Success Indicators

✅ Build succeeds: `npm run build` (no errors)
✅ App starts: `pm2 start ecosystem.config.js`
✅ Health endpoint responds: `curl http://localhost:3000/api/health`
✅ Logs show: "Application started successfully"
✅ PM2 status shows: "online"

---

## Files Generated for You

1. **EC2_DEPLOYMENT_CHECKLIST.md** - Detailed step-by-step guide
2. **deploy-to-ec2.sh** - Automated deployment script
3. **This file** - Quick reference

---

## Next Steps

1. ✅ Review all created files
2. ⏳ Create .env with your credentials
3. ⏳ Setup AWS resources (RDS, S3, IAM)
4. ⏳ Run `bash deploy-to-ec2.sh` on EC2
5. ⏳ Test health endpoints
6. ⏳ Configure load balancer

---

**Status: Ready for Deployment 🚀**

Your backend is production-ready. Time to deploy!
