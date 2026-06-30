# EC2 Post-Deployment Verification Checklist

## Stage 1: Backend Deployment Verification

### A. Node.js Runtime Verification

```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "node --version && npm --version"
```

**Expected Output:**
```
v20.20.1
10.8.2
```

---

### B. PM2 Process Verification

```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 status"
```

**Expected Output:**
```
┌────┬──────────────────────────────┬─────────────┬─────────┬─────────┬──────────┬────────┬──────┬───────────┬──────────┬──────────┬──────────┬──────────┐
│ id │ name                         │ namespace   │ version │ mode    │ pid      │ uptime │ ↺    │ status    │ cpu      │ mem      │ user     │ watching │
├────┼──────────────────────────────┼─────────────┼─────────┼─────────┼──────────┼────────┼──────┼───────────┼──────────┼──────────┼──────────┼──────────┤
│ 0  │ graduation-photos-backend    │ default     │ N/A     │ fork    │ XXXXX    │ Xm     │ 0    │ online    │ 0%       │ ~60mb    │ ubuntu   │ disabled │
└────┴──────────────────────────────┴─────────────┴─────────┴─────────┴──────────┴────────┴──────┴───────────┴──────────┴──────────┴──────────┴──────────┘
```

**Status must be:** `online`
**Restarts (↺) should be:** `0` or low number

---

### C. Prisma Database Connection Verification

```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "cd /home/ubuntu/graduation-photos-backend && npx prisma db execute --stdin <<< 'SELECT 1;'"
```

**Expected Output:**
```
Script executed successfully.
```

**Alternative - Check tables:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "cd /home/ubuntu/graduation-photos-backend && npx prisma db pull"
```

---

### D. Environment Variables Verification

```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "cat /home/ubuntu/graduation-photos-backend/.env"
```

**Must contain:**
- ✅ `NODE_ENV=production`
- ✅ `PORT=5000`
- ✅ `DATABASE_URL=mysql://...`
- ✅ `JWT_SECRET=...`
- ✅ `AWS_REGION=eu-central-1`
- ✅ `S3_BUCKET_ORIGINALS=graduation-photos-originals-production`
- ✅ `S3_BUCKET_PREVIEWS=graduation-photos-previews-production`
- ✅ `S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production`
- ✅ `S3_BUCKET_SELFIES=graduation-photos-selfies-production`
- ✅ `CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net`

---

### E. Backend Process Alive Verification

```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "ps aux | grep 'tsx src/server.ts' | grep -v grep"
```

**Expected Output:**
```
ubuntu     XXXXX  0.X  X.X XXXXXXX XXXXX ?       Sl   XX:XX   0:XX node .../tsx src/server.ts
```

**Check port 5000 is listening:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "sudo lsof -i :5000"
```

**Expected Output:**
```
COMMAND   PID   USER   FD   TYPE DEVICE SIZE/OFF NODE NAME
node    XXXXX ubuntu   44u  IPv6 XXXXXX      0t0  TCP *:5000 (LISTEN)
```

---

### F. Health Endpoint Verification

**From EC2 (internal):**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "curl -s http://localhost:5000/health"
```

**From public internet:**
```bash
curl -s http://35.157.73.20:5000/health
```

**Expected Output:**
```json
{"status":"ok","message":"Server is running"}
```

**Test API endpoint:**
```bash
curl -s http://35.157.73.20:5000/api/auth/me
```

**Expected Output:**
```json
{"success":false,"message":"No token provided"}
```

---

### G. IAM-Based S3 Access Verification

```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "/usr/local/bin/aws s3 ls s3://graduation-photos-originals-production/ --region eu-central-1"
```

**Expected Output:**
- Empty (no error) if bucket is empty
- List of files if bucket has content

**Test all buckets:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "
/usr/local/bin/aws s3 ls s3://graduation-photos-originals-production/ --region eu-central-1 && echo 'Originals: OK' &&
/usr/local/bin/aws s3 ls s3://graduation-photos-previews-production/ --region eu-central-1 && echo 'Previews: OK' &&
/usr/local/bin/aws s3 ls s3://graduation-photos-watermarks-production/ --region eu-central-1 && echo 'Watermarks: OK' &&
/usr/local/bin/aws s3 ls s3://graduation-photos-selfies-production/ --region eu-central-1 && echo 'Selfies: OK'
"
```

---

### H. PM2 Logs Verification

```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 logs graduation-photos-backend --lines 50 --nostream"
```

**Expected Output:**
```
✅ Database connected successfully
🚀 Server running on port 5000
📍 Environment: production
🔗 Health check: http://localhost:5000/health
```

**Check log files exist:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "ls -lh /home/ubuntu/graduation-photos-backend/logs/"
```

**Expected Output:**
```
pm2-combined.log
pm2-error.log
pm2-out.log
```

---

## ✅ SUCCESSFUL DEPLOYMENT INDICATORS

1. **PM2 Status**: `online` with 0 restarts
2. **Health Endpoint**: Returns `{"status":"ok"}`
3. **Database**: Prisma can execute queries
4. **S3 Access**: No "Access Denied" errors
5. **Logs**: Show "Database connected" and "Server running"
6. **Port 5000**: Listening and accessible publicly
7. **Process**: Running with tsx, not crashing

---

## ❌ BROKEN DEPLOYMENT INDICATORS

### 1. PM2 Status Shows "errored" or "stopped"
```bash
pm2 logs graduation-photos-backend --err --lines 100
```
**Common causes:**
- Missing dependencies
- Database connection failed
- Port already in use
- Syntax errors in code

### 2. Health Endpoint Returns 502/503/Connection Refused
**Causes:**
- Backend not running
- Port 5000 not open in security group
- Process crashed

**Fix:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 restart graduation-photos-backend"
```

### 3. Database Connection Errors
**Error in logs:**
```
ECONNREFUSED
Access denied for user
Unknown database
```

**Check:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "cat /home/ubuntu/graduation-photos-backend/.env | grep DATABASE_URL"
```

**Verify RDS security group allows EC2:**
```bash
aws ec2 describe-security-groups --group-ids sg-0eb59e269c4ab622c --region eu-central-1
```

### 4. S3 Access Denied Errors
**Error in logs:**
```
AccessDenied
Forbidden
```

**Check IAM role:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "curl -s http://169.254.169.254/latest/meta-data/iam/security-credentials/graduation-photos-ec2-role"
```

**Verify IAM policy:**
```bash
aws iam list-attached-role-policies --role-name graduation-photos-ec2-role --region eu-central-1
```

### 5. High Restart Count (↺ > 5)
**Indicates:** Process keeps crashing

**Check:**
```bash
pm2 logs graduation-photos-backend --err --lines 200
```

**Common causes:**
- Uncaught exceptions
- Memory leaks
- Missing environment variables

### 6. Port 5000 Not Listening
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "sudo lsof -i :5000"
```

**If empty:**
- Process not running
- Wrong port in .env
- Process crashed on startup

---

## 🔧 QUICK TROUBLESHOOTING COMMANDS

**Restart backend:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 restart graduation-photos-backend"
```

**View real-time logs:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 logs graduation-photos-backend"
```

**Check PM2 info:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 info graduation-photos-backend"
```

**Monitor resources:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 monit"
```

**Stop backend:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "pm2 stop graduation-photos-backend"
```

**Delete and restart:**
```bash
ssh -i C:\Users\savva\.ssh\graduation-photos-key ubuntu@35.157.73.20 "cd /home/ubuntu/graduation-photos-backend && pm2 delete graduation-photos-backend && pm2 start ecosystem.config.js && pm2 save"
```

---

## 📊 CURRENT DEPLOYMENT STATUS

**Date:** 2026-03-21
**Server IP:** 35.157.73.20
**Region:** eu-central-1
**Status:** ✅ LIVE AND OPERATIONAL

**Verified:**
- ✅ Node.js v20.20.1
- ✅ PM2 running with ecosystem.config.js
- ✅ Database connected
- ✅ Health endpoint responding
- ✅ S3 IAM access working
- ✅ CloudFront configured
- ✅ Logs directory created
- ✅ Auto-restart on reboot enabled

**Endpoints:**
- Health: http://35.157.73.20:5000/health
- API: http://35.157.73.20:5000/api
- CDN: https://d3rpiudmq0drd6.cloudfront.net
