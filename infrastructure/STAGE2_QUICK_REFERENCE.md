# Stage 2 Deployment Quick Reference

## Critical Files Updated
- ✅ `infrastructure/terraform/main.tf` - Enabled signed URLs, fixed path patterns
- ✅ `infrastructure/terraform/outputs.tf` - Added key pair ID output
- ✅ `server/src/config.ts` - Fixed bucket name defaults, removed unused fields
- ✅ `server/.env.example` - Updated with production bucket names

## Manual Steps Required (In Order)

### 1. Generate RSA Keys (Local)
```bash
cd infrastructure/terraform
openssl genrsa -out cloudfront-private-key.pem 2048
openssl rsa -pubout -in cloudfront-private-key.pem -out cloudfront-public-key.pem
```

### 2. Update terraform.tfvars
Copy content of `cloudfront-public-key.pem` into `terraform.tfvars` under `cloudfront_public_key`

### 3. Apply Terraform
```bash
terraform plan
terraform apply
# Wait 5-15 minutes for CloudFront propagation
```

### 4. Get Outputs
```bash
terraform output cloudfront_key_pair_id  # Save this!
terraform output ec2_public_ip
```

### 5. Deploy Private Key to EC2
```bash
EC2_IP=$(terraform output -raw ec2_public_ip)
scp -i ~/.ssh/graduation-photos-key.pem cloudfront-private-key.pem ubuntu@${EC2_IP}:/home/ubuntu/
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@${EC2_IP}
sudo mkdir -p /opt/graduation-photos/keys
sudo mv /home/ubuntu/cloudfront-private-key.pem /opt/graduation-photos/keys/
sudo chmod 600 /opt/graduation-photos/keys/cloudfront-private-key.pem
sudo chown ubuntu:ubuntu /opt/graduation-photos/keys/cloudfront-private-key.pem
```

### 6. Update Backend .env on EC2
```bash
cd /opt/graduation-photos/server
sudo nano .env
```

Update these lines:
```bash
STORAGE_TYPE=s3
AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals-production
AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews-production
AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production
AWS_S3_BUCKET_SELFIES=graduation-photos-selfies-production
AWS_CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net
CLOUDFRONT_KEY_PAIR_ID=<FROM_TERRAFORM_OUTPUT>
CLOUDFRONT_PRIVATE_KEY_PATH=/opt/graduation-photos/keys/cloudfront-private-key.pem
CLOUDFRONT_SIGNED_URL_EXPIRATION=3600
```

### 7. Restart Backend
```bash
pm2 restart graduation-photos-backend
pm2 logs graduation-photos-backend --lines 50
```

Look for: `CloudFront signer initialized successfully`

## Quick Verification

### Test S3 Upload
```bash
# Upload photo via API - should create objects in S3
aws s3 ls s3://graduation-photos-originals-production/events/ --recursive
```

### Test CloudFront Public Access (Previews)
```bash
curl -I https://d3rpiudmq0drd6.cloudfront.net/events/EVENT_ID/previews/PHOTO_ID.jpg
# Expected: 200 OK
```

### Test CloudFront Signed URLs (Originals)
```bash
# Via API - requires PAID order
curl -X POST http://EC2_IP:5000/api/downloads/photo/PHOTO_ID/signed-url \
  -H "Authorization: Bearer TOKEN"
# Expected: signedUrl with Signature and Key-Pair-Id parameters
```

### Test Unsigned Access Blocked (Originals)
```bash
curl -I https://d3rpiudmq0drd6.cloudfront.net/events/EVENT_ID/originals/PHOTO_ID.jpg
# Expected: 403 Forbidden (signature required)
```

## Key Changes Summary

### CloudFront Path Patterns (FIXED)
- ❌ Old: `/watermarks/*`, `/originals/*`
- ✅ New: `events/*/watermarks/*`, `events/*/originals/*`

### S3 Bucket Names (FIXED)
- ❌ Old: `graduation-photos-originals`
- ✅ New: `graduation-photos-originals-production`

### CloudFront Signed URLs (ENABLED)
- ✅ Public key uploaded to CloudFront
- ✅ Key group created and trusted
- ✅ Originals cache behavior requires signatures
- ✅ Backend configured with key pair ID and private key

### Backend Config (SIMPLIFIED)
- ❌ Removed: `AWS_CLOUDFRONT_PREVIEWS_DISTRIBUTION_ID`
- ❌ Removed: `AWS_CLOUDFRONT_WATERMARKS_DISTRIBUTION_ID`
- ❌ Removed: `AWS_CLOUDFRONT_ORIGINALS_DISTRIBUTION_ID`
- ✅ Single distribution with multiple origins

## Troubleshooting Quick Fixes

### "CloudFront signing not configured"
```bash
# Check env vars
grep CLOUDFRONT /opt/graduation-photos/server/.env
# Check private key exists
ls -lh /opt/graduation-photos/keys/cloudfront-private-key.pem
# Restart
pm2 restart graduation-photos-backend
```

### "Bucket not found"
```bash
# Verify bucket names have -production suffix
grep AWS_S3_BUCKET /opt/graduation-photos/server/.env
```

### CloudFront 403 on previews
```bash
# Wait for CloudFront propagation (up to 15 minutes)
# Check distribution status
aws cloudfront get-distribution --id E8EC85HTB4IE0 --query 'Distribution.Status'
```

## Security Checklist
- [ ] Private key has 600 permissions
- [ ] Private key NOT in git
- [ ] Originals require signed URLs
- [ ] Authorization enforced before URL generation
- [ ] Signed URLs expire after 1 hour
- [ ] Public access blocked on all S3 buckets

## Rollback
```bash
# Restore .env
sudo cp /opt/graduation-photos/server/.env.backup.TIMESTAMP .env
pm2 restart graduation-photos-backend

# Revert Terraform
cd infrastructure/terraform
git checkout main.tf outputs.tf
terraform apply
```

---

**Full details**: See `STAGE2_DEPLOYMENT_GUIDE.md`
