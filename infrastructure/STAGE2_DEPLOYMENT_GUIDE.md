# Stage 2 AWS Infrastructure Deployment Guide

## Overview
This guide covers the deployment of Stage 2 infrastructure fixes for CloudFront signed URLs and proper S3 integration.

## Prerequisites
- Terraform installed locally
- AWS CLI configured
- SSH access to EC2 instance
- Private key file: `~/.ssh/graduation-photos-key.pem`

---

## Part 1: Generate CloudFront RSA Key Pair

### Step 1.1: Generate Keys Locally
```bash
# Navigate to terraform directory
cd infrastructure/terraform

# Generate RSA key pair (2048-bit)
openssl genrsa -out cloudfront-private-key.pem 2048

# Extract public key
openssl rsa -pubout -in cloudfront-private-key.pem -out cloudfront-public-key.pem

# Verify keys were created
ls -lh cloudfront-*.pem
```

### Step 1.2: Update terraform.tfvars with Public Key
```bash
# Display public key content
cat cloudfront-public-key.pem

# Copy the entire output (including BEGIN/END lines)
# Paste into terraform.tfvars, replacing the placeholder cloudfront_public_key value
```

**IMPORTANT**: Keep `cloudfront-private-key.pem` secure. Never commit it to git.

---

## Part 2: Apply Terraform Changes

### Step 2.1: Review Changes
```bash
cd infrastructure/terraform

# Initialize terraform (if needed)
terraform init

# Review what will change
terraform plan

# Expected changes:
# + aws_cloudfront_public_key.main
# + aws_cloudfront_key_group.main
# ~ aws_cloudfront_distribution.main (modified - cache behaviors)
```

### Step 2.2: Apply Infrastructure Updates
```bash
# Apply changes
terraform apply

# Type 'yes' when prompted

# Wait for CloudFront distribution update (5-15 minutes)
```

### Step 2.3: Capture Outputs
```bash
# Get CloudFront key pair ID
terraform output cloudfront_key_pair_id

# Get CloudFront domain
terraform output cloudfront_domain

# Get EC2 IP
terraform output ec2_public_ip

# Save these values - you'll need them for backend configuration
```

**Example Output:**
```
cloudfront_key_pair_id = "K2ABCDEFGHIJKL"
cloudfront_domain = "d3rpiudmq0drd6.cloudfront.net"
ec2_public_ip = "3.123.45.67"
```

---

## Part 3: Deploy Private Key to EC2

### Step 3.1: Copy Private Key to EC2
```bash
# From your local machine (in infrastructure/terraform directory)
EC2_IP=$(terraform output -raw ec2_public_ip)

# Copy private key to EC2
scp -i ~/.ssh/graduation-photos-key.pem \
    cloudfront-private-key.pem \
    ubuntu@${EC2_IP}:/home/ubuntu/

# Verify upload
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@${EC2_IP} "ls -lh /home/ubuntu/cloudfront-private-key.pem"
```

### Step 3.2: Move Key to Secure Location on EC2
```bash
# SSH to EC2
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@${EC2_IP}

# Create keys directory
sudo mkdir -p /opt/graduation-photos/keys

# Move private key
sudo mv /home/ubuntu/cloudfront-private-key.pem /opt/graduation-photos/keys/

# Set secure permissions (read-only for owner)
sudo chmod 600 /opt/graduation-photos/keys/cloudfront-private-key.pem

# Set ownership to ubuntu user (app runs as ubuntu)
sudo chown ubuntu:ubuntu /opt/graduation-photos/keys/cloudfront-private-key.pem

# Verify
ls -lh /opt/graduation-photos/keys/
# Should show: -rw------- 1 ubuntu ubuntu 1.7K ... cloudfront-private-key.pem
```

---

## Part 4: Update Backend Environment Configuration

### Step 4.1: Update .env File on EC2
```bash
# Still on EC2 via SSH
cd /opt/graduation-photos/server

# Backup current .env
sudo cp .env .env.backup.$(date +%Y%m%d_%H%M%S)

# Edit .env file
sudo nano .env
```

### Step 4.2: Update These Environment Variables
```bash
# Storage Configuration
STORAGE_TYPE=s3

# AWS S3 Buckets (with -production suffix)
AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals-production
AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews-production
AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production
AWS_S3_BUCKET_SELFIES=graduation-photos-selfies-production

# CloudFront Configuration
AWS_CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net

# CloudFront Signed URLs (use values from terraform output)
CLOUDFRONT_KEY_PAIR_ID=K2ABCDEFGHIJKL
CLOUDFRONT_PRIVATE_KEY_PATH=/opt/graduation-photos/keys/cloudfront-private-key.pem
CLOUDFRONT_SIGNED_URL_EXPIRATION=3600
```

**IMPORTANT**: Replace `K2ABCDEFGHIJKL` with your actual key pair ID from `terraform output cloudfront_key_pair_id`

### Step 4.3: Save and Exit
```bash
# In nano: Ctrl+O (save), Enter, Ctrl+X (exit)

# Verify changes
grep -E "STORAGE_TYPE|AWS_S3_BUCKET|CLOUDFRONT" .env
```

---

## Part 5: Restart Backend Application

### Step 5.1: Restart PM2 Process
```bash
# Still on EC2
pm2 restart graduation-photos-backend

# Check status
pm2 status

# Check logs for any errors
pm2 logs graduation-photos-backend --lines 50
```

### Step 5.2: Verify CloudFront Signer Initialization
```bash
# Look for this log message
pm2 logs graduation-photos-backend --lines 100 | grep -i "cloudfront"

# Expected output:
# "CloudFront signer initialized successfully"

# If you see "CloudFront signing not configured", check:
# 1. CLOUDFRONT_KEY_PAIR_ID is set
# 2. CLOUDFRONT_PRIVATE_KEY_PATH points to correct file
# 3. Private key file exists and is readable
```

---

## Part 6: Verification Steps

### Step 6.1: Test S3 Upload (Photographer Flow)
```bash
# From your local machine, test photo upload via API
# This should upload to S3 buckets with -production suffix

curl -X POST http://${EC2_IP}:5000/api/photos/upload/EVENT_ID \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "files=@test-photo.jpg"

# Expected: Success response with photo metadata
```

### Step 6.2: Verify S3 Objects Created
```bash
# Check if objects were created in S3
aws s3 ls s3://graduation-photos-originals-production/events/ --recursive
aws s3 ls s3://graduation-photos-previews-production/events/ --recursive
aws s3 ls s3://graduation-photos-watermarks-production/events/ --recursive

# Expected: See uploaded files with correct key structure:
# events/{eventId}/originals/{photoId}.jpg
# events/{eventId}/previews/{photoId}.jpg
# events/{eventId}/watermarks/{photoId}.jpg
```

### Step 6.3: Test CloudFront Public URLs (Preview/Watermark)
```bash
# Get a preview S3 key from database or API response
# Example: events/evt_abc123/previews/photo_xyz789.jpg

# Test CloudFront URL
curl -I https://d3rpiudmq0drd6.cloudfront.net/events/evt_abc123/previews/photo_xyz789.jpg

# Expected: HTTP 200 OK
# If 403 Forbidden: Check CloudFront path patterns
# If 404 Not Found: Check S3 key exists
```

### Step 6.4: Test CloudFront Signed URLs (Originals)
```bash
# From your local machine, test signed URL generation
# This requires a PAID order for the photo

curl -X POST http://${EC2_IP}:5000/api/downloads/photo/PHOTO_ID/signed-url \
  -H "Authorization: Bearer CUSTOMER_JWT_TOKEN" \
  -H "Content-Type: application/json"

# Expected response:
# {
#   "success": true,
#   "data": {
#     "signedUrl": "https://d3rpiudmq0drd6.cloudfront.net/events/.../originals/...?Expires=...&Signature=...&Key-Pair-Id=K2ABC...",
#     "expiresAt": "2024-01-15T12:00:00.000Z",
#     "expiresIn": 3600
#   }
# }
```

### Step 6.5: Test Signed URL Access
```bash
# Copy the signedUrl from previous response
# Test access (should work)
curl -I "SIGNED_URL_HERE"

# Expected: HTTP 200 OK

# Test without signature (should fail)
curl -I https://d3rpiudmq0drd6.cloudfront.net/events/evt_abc123/originals/photo_xyz789.jpg

# Expected: HTTP 403 Forbidden (signature required)
```

### Step 6.6: Verify Authorization Enforcement
```bash
# Try to get signed URL without purchase (should fail)
curl -X POST http://${EC2_IP}:5000/api/downloads/photo/UNPURCHASED_PHOTO_ID/signed-url \
  -H "Authorization: Bearer CUSTOMER_JWT_TOKEN"

# Expected:
# {
#   "success": false,
#   "message": "You have not purchased this photo. Please complete your purchase first.",
#   "reason": "no_purchase"
# }
```

---

## Part 7: Troubleshooting

### Issue: "CloudFront signing not configured"
**Cause**: Environment variables not set or private key not found

**Fix**:
```bash
# On EC2, verify env vars
grep CLOUDFRONT /opt/graduation-photos/server/.env

# Verify private key exists
ls -lh /opt/graduation-photos/keys/cloudfront-private-key.pem

# Verify key is readable
sudo -u ubuntu cat /opt/graduation-photos/keys/cloudfront-private-key.pem | head -n 1
# Should show: -----BEGIN RSA PRIVATE KEY-----

# Restart backend
pm2 restart graduation-photos-backend
```

### Issue: "Bucket not found" errors
**Cause**: Backend using wrong bucket names

**Fix**:
```bash
# Verify bucket names in .env match deployed buckets
grep AWS_S3_BUCKET /opt/graduation-photos/server/.env

# Should show -production suffix:
# AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals-production
# AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews-production
# AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production
# AWS_S3_BUCKET_SELFIES=graduation-photos-selfies-production
```

### Issue: CloudFront returns 403 for previews/watermarks
**Cause**: Path pattern mismatch or OAI permissions

**Fix**:
```bash
# Verify CloudFront distribution updated
aws cloudfront get-distribution --id E8EC85HTB4IE0 \
  --query 'Distribution.DistributionConfig.CacheBehaviors.Items[*].PathPattern'

# Should show:
# [
#   "events/*/watermarks/*",
#   "events/*/originals/*"
# ]

# If not updated, wait for CloudFront propagation (up to 15 minutes)
```

### Issue: Signed URLs return 403
**Cause**: Key pair not trusted or signature invalid

**Fix**:
```bash
# Verify key group is trusted
aws cloudfront get-distribution --id E8EC85HTB4IE0 \
  --query 'Distribution.DistributionConfig.CacheBehaviors.Items[?PathPattern==`events/*/originals/*`].TrustedKeyGroups'

# Should show key group ID

# Verify key pair ID matches
grep CLOUDFRONT_KEY_PAIR_ID /opt/graduation-photos/server/.env
terraform output cloudfront_key_pair_id

# These must match exactly
```

---

## Part 8: Security Checklist

- [ ] Private key stored securely on EC2 (`/opt/graduation-photos/keys/`)
- [ ] Private key has 600 permissions (read-only for owner)
- [ ] Private key NOT committed to git
- [ ] Public key uploaded to CloudFront via Terraform
- [ ] Originals bucket has public access blocked
- [ ] Originals cache behavior requires signed URLs
- [ ] Authorization checks enforced before signed URL generation
- [ ] Signed URLs expire after 1 hour (configurable)
- [ ] EC2 IAM role has minimal required S3 permissions
- [ ] RDS in private subnets (not publicly accessible)

---

## Part 9: Rollback Procedure (If Needed)

### If something goes wrong:

```bash
# On EC2, restore previous .env
cd /opt/graduation-photos/server
sudo cp .env.backup.TIMESTAMP .env
pm2 restart graduation-photos-backend

# Revert Terraform changes
cd infrastructure/terraform
git checkout main.tf outputs.tf
terraform apply

# This will:
# - Remove key group
# - Remove public key
# - Disable signed URLs on originals
# - Revert path patterns
```

---

## Part 10: Post-Deployment Monitoring

### Monitor CloudFront Metrics
```bash
# Check CloudFront requests
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name Requests \
  --dimensions Name=DistributionId,Value=E8EC85HTB4IE0 \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Sum
```

### Monitor S3 Storage
```bash
# Check S3 bucket sizes
aws s3 ls s3://graduation-photos-originals-production --recursive --summarize
aws s3 ls s3://graduation-photos-previews-production --recursive --summarize
aws s3 ls s3://graduation-photos-watermarks-production --recursive --summarize
```

### Monitor Backend Logs
```bash
# On EC2
pm2 logs graduation-photos-backend --lines 100

# Look for:
# - S3 upload success/failures
# - CloudFront signed URL generation
# - Authorization checks
# - Any errors
```

---

## Summary

After completing this guide, you will have:

✅ CloudFront signed URLs fully enabled for originals
✅ Correct path patterns matching backend S3 key structure
✅ Backend configured with correct production bucket names
✅ Private key securely deployed to EC2
✅ Authorization enforced before original downloads
✅ Public previews/watermarks accessible via CloudFront
✅ Private originals accessible only via signed URLs

**Stage 2 AWS infrastructure is now production-ready!**
