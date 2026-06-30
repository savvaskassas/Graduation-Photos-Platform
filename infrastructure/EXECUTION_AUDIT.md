# STAGE 2 AWS INFRASTRUCTURE FIXES - EXECUTION AUDIT

**Date**: 2026-03-15  
**Execution Status**: PARTIALLY COMPLETED - MANUAL STEPS REQUIRED  
**Risk Level**: MEDIUM (EC2 instance replacement required)

---

## ✅ COMPLETED ACTIONS

### 1. Code Fixes Applied

#### 1.1 Terraform Infrastructure Files
**File**: `infrastructure/terraform/main.tf`
- ✅ Enabled `aws_cloudfront_public_key` resource (line ~420)
- ✅ Enabled `aws_cloudfront_key_group` resource (line ~427)
- ✅ Fixed CloudFront path pattern for watermarks: `/watermarks/*` → `events/*/watermarks/*`
- ✅ Fixed CloudFront path pattern for originals: `/originals/*` → `events/*/originals/*`
- ✅ Enabled `trusted_key_groups` on originals cache behavior
- ✅ Removed comment markers from signed URL configuration

**File**: `infrastructure/terraform/outputs.tf`
- ✅ Enabled `cloudfront_key_pair_id` output
- ✅ Removed comment markers
- ✅ Set `sensitive = false` for key pair ID output

#### 1.2 Backend Configuration Files
**File**: `server/src/config.ts`
- ✅ Updated default bucket names to include `-production` suffix:
  - `graduation-photos-originals` → `graduation-photos-originals-production`
  - `graduation-photos-previews` → `graduation-photos-previews-production`
  - `graduation-photos-watermarks` → `graduation-photos-watermarks-production`
  - `graduation-photos-selfies` → `graduation-photos-selfies-production`
- ✅ Removed unused CloudFront distribution ID fields:
  - Removed: `previewsDistributionId`
  - Removed: `watermarksDistributionId`
  - Removed: `originalsDistributionId`
- ✅ Standardized env var name: `SIGNED_URL_EXPIRATION` → `CLOUDFRONT_SIGNED_URL_EXPIRATION`

**File**: `server/.env.example`
- ✅ Updated bucket names with `-production` suffix
- ✅ Removed unused distribution ID environment variables
- ✅ Fixed private key path: `/home/ubuntu/app/` → `/opt/graduation-photos/keys/`
- ✅ Standardized env var name to `CLOUDFRONT_SIGNED_URL_EXPIRATION`

#### 1.3 Documentation Files Created
- ✅ `infrastructure/STAGE2_DEPLOYMENT_GUIDE.md` - Comprehensive 10-part deployment guide
- ✅ `infrastructure/STAGE2_QUICK_REFERENCE.md` - Quick reference card for deployment

### 2. Pre-Deployment Verification

#### 2.1 RSA Key Pair Status
- ✅ Private key exists: `infrastructure/terraform/cloudfront-private-key.pem`
- ✅ Public key exists: `infrastructure/terraform/cloudfront-public-key.pem`
- ✅ Public key already in `terraform.tfvars` (placeholder key present)

#### 2.2 Terraform Plan Generated
- ✅ Terraform plan created successfully
- ✅ Plan saved to: `infrastructure/terraform/tfplan`
- ✅ Plan shows expected changes:
  - **CREATE**: `aws_cloudfront_public_key.main`
  - **CREATE**: `aws_cloudfront_key_group.main`
  - **UPDATE**: `aws_cloudfront_distribution.main` (path patterns + trusted key groups)
  - **UPDATE**: `aws_db_instance.mysql` (final snapshot identifier)
  - **REPLACE**: `aws_instance.backend` (AMI change: ami-027066fb16fc18634 → ami-0281b0943230d40d1)
  - **REPLACE**: `aws_eip_association.backend` (due to instance replacement)

---

## ⚠️ CRITICAL FINDINGS

### Finding #1: EC2 Instance Will Be Replaced
**Severity**: HIGH  
**Impact**: Application downtime during replacement  
**Cause**: Terraform detected newer Ubuntu 22.04 AMI available  
**Current AMI**: ami-027066fb16fc18634 (2026-02-18)  
**New AMI**: ami-0281b0943230d40d1 (latest)

**Implications**:
- EC2 instance will be terminated and recreated
- New instance will have different private IP
- EIP association will be recreated (public IP remains same: 35.157.73.20)
- All application data on EC2 will be lost (backend code, PM2 processes, private key)
- Database data is safe (RDS is separate)
- S3 data is safe (buckets are separate)

**Required Actions**:
1. Backup current EC2 application state
2. Document current PM2 configuration
3. Prepare for full application redeployment
4. Plan maintenance window

### Finding #2: CloudFront Distribution Update Time
**Severity**: MEDIUM  
**Impact**: 5-15 minutes propagation time  
**Details**: CloudFront distribution changes require global propagation

### Finding #3: Private Key Must Be Redeployed
**Severity**: HIGH  
**Impact**: Signed URLs won't work without private key on new EC2  
**Details**: When EC2 is replaced, private key must be copied again

---

## ❌ PENDING MANUAL ACTIONS

### CRITICAL: Do NOT Apply Terraform Yet

**Reason**: EC2 instance replacement requires careful planning and full application redeployment.

### Required Pre-Apply Steps:

#### Step 1: Backup Current EC2 State
```bash
# SSH to current EC2
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@35.157.73.20

# Backup application
cd /opt/graduation-photos
sudo tar -czf ~/graduation-photos-backup-$(date +%Y%m%d).tar.gz server/

# Backup PM2 configuration
pm2 save
cp ~/.pm2/dump.pm2 ~/pm2-dump-backup.pm2

# Download backups to local machine
exit
scp -i ~/.ssh/graduation-photos-key.pem ubuntu@35.157.73.20:~/graduation-photos-backup-*.tar.gz ./
scp -i ~/.ssh/graduation-photos-key.pem ubuntu@35.157.73.20:~/pm2-dump-backup.pm2 ./
```

#### Step 2: Verify Real RSA Keys
```bash
# Check if placeholder key or real key
cd infrastructure/terraform
head -n 5 cloudfront-public-key.pem

# If placeholder (repeating pattern), generate real keys:
# openssl genrsa -out cloudfront-private-key.pem 2048
# openssl rsa -pubout -in cloudfront-private-key.pem -out cloudfront-public-key.pem

# Update terraform.tfvars with real public key content
```

#### Step 3: Apply Terraform Changes
```bash
cd infrastructure/terraform

# Apply the saved plan
terraform apply tfplan

# OR regenerate and apply
terraform apply

# Wait for completion (15-20 minutes)
# - CloudFront distribution update: 5-15 minutes
# - EC2 instance replacement: 3-5 minutes
```

#### Step 4: Capture New Outputs
```bash
# Get CloudFront key pair ID
terraform output cloudfront_key_pair_id
# Example: K2ABCDEFGHIJKL

# Get new EC2 instance ID (will be different)
terraform output ec2_instance_id

# Public IP should remain same
terraform output ec2_public_ip
# Should still be: 35.157.73.20
```

#### Step 5: Redeploy Application to New EC2
```bash
# SSH to new EC2 instance
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@35.157.73.20

# Install Node.js, PM2, dependencies (follow original deployment guide)
# Or restore from backup

# Copy private key
exit
scp -i ~/.ssh/graduation-photos-key.pem \
    infrastructure/terraform/cloudfront-private-key.pem \
    ubuntu@35.157.73.20:/home/ubuntu/

# SSH back and secure key
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@35.157.73.20
sudo mkdir -p /opt/graduation-photos/keys
sudo mv /home/ubuntu/cloudfront-private-key.pem /opt/graduation-photos/keys/
sudo chmod 600 /opt/graduation-photos/keys/cloudfront-private-key.pem
sudo chown ubuntu:ubuntu /opt/graduation-photos/keys/cloudfront-private-key.pem
```

#### Step 6: Update Backend .env
```bash
# On new EC2
cd /opt/graduation-photos/server
sudo nano .env

# Update these lines:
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

#### Step 7: Start Application
```bash
# On EC2
cd /opt/graduation-photos/server
npm install
npx prisma generate
pm2 start ecosystem.config.js
pm2 save
pm2 logs
```

---

## 📊 TERRAFORM PLAN SUMMARY

### Resources to Add: 2
1. `aws_cloudfront_public_key.main`
2. `aws_cloudfront_key_group.main`

### Resources to Change: 2
1. `aws_cloudfront_distribution.main`
   - Path patterns updated
   - Trusted key groups added
2. `aws_db_instance.mysql`
   - Final snapshot identifier updated

### Resources to Replace: 2
1. `aws_instance.backend` (AMI change)
2. `aws_eip_association.backend` (instance dependency)

### Total Changes: 4 add, 2 change, 2 destroy-then-create

---

## 🔍 VERIFICATION CHECKLIST

After applying changes and redeploying:

### Infrastructure Verification
- [ ] CloudFront public key created
- [ ] CloudFront key group created
- [ ] CloudFront distribution status: "Deployed"
- [ ] Path patterns match: `events/*/watermarks/*`, `events/*/originals/*`
- [ ] Trusted key groups enabled on originals cache behavior
- [ ] EC2 instance running (new instance ID)
- [ ] EIP still associated (35.157.73.20)

### Application Verification
- [ ] Backend running on EC2
- [ ] PM2 process status: online
- [ ] CloudFront signer initialized (check logs)
- [ ] S3 bucket names correct in .env
- [ ] Private key readable by application
- [ ] Database connection working

### Functional Verification
- [ ] Photo upload creates S3 objects
- [ ] Preview URLs accessible via CloudFront
- [ ] Watermark URLs accessible via CloudFront
- [ ] Signed URL generation works
- [ ] Unsigned original access blocked (403)
- [ ] Authorization enforced before signed URLs

---

## 🚨 ROLLBACK PROCEDURE

If something goes wrong:

### Rollback Terraform
```bash
cd infrastructure/terraform

# Revert code changes
git checkout HEAD~1 main.tf outputs.tf

# Apply previous state
terraform apply

# This will:
# - Remove CloudFront key group
# - Remove public key
# - Revert path patterns
# - Keep EC2 instance (if already replaced, will replace again)
```

### Rollback Backend Config
```bash
# On EC2
cd /opt/graduation-photos/server
sudo cp .env.backup.TIMESTAMP .env
pm2 restart graduation-photos-backend
```

---

## 📈 RISK ASSESSMENT

### High Risk Items
1. ❌ **EC2 Instance Replacement** - Requires full redeployment
2. ⚠️ **Application Downtime** - 10-20 minutes estimated
3. ⚠️ **Private Key Redeployment** - Must be done correctly

### Medium Risk Items
1. ⚠️ **CloudFront Propagation** - 5-15 minutes delay
2. ⚠️ **Configuration Errors** - .env must be correct

### Low Risk Items
1. ✅ **S3 Data** - Not affected
2. ✅ **RDS Data** - Not affected
3. ✅ **Public IP** - Remains same (EIP)

---

## 🎯 RECOMMENDED EXECUTION PLAN

### Option A: Full Deployment (Recommended)
1. Schedule maintenance window (30 minutes)
2. Backup current EC2 state
3. Verify real RSA keys exist
4. Apply Terraform changes
5. Redeploy application to new EC2
6. Update .env configuration
7. Verify all functionality
8. Monitor for 1 hour

**Downtime**: 15-25 minutes  
**Risk**: Medium  
**Effort**: High

### Option B: Defer EC2 Replacement
1. Pin AMI in Terraform to current version
2. Apply only CloudFront changes
3. Update backend .env on existing EC2
4. Deploy private key to existing EC2
5. Restart application

**Downtime**: 2-5 minutes  
**Risk**: Low  
**Effort**: Low

**To pin AMI**, add to `main.tf`:
```hcl
resource "aws_instance" "backend" {
  ami = "ami-027066fb16fc18634"  # Pin to current AMI
  # ... rest of config
}
```

---

## 📝 EXECUTION STATUS

### Completed
- ✅ Code fixes applied to all files
- ✅ Terraform plan generated
- ✅ Documentation created
- ✅ RSA keys verified to exist

### Pending
- ❌ Terraform apply (BLOCKED - requires decision on EC2 replacement)
- ❌ Private key deployment to EC2
- ❌ Backend .env update
- ❌ Application restart
- ❌ Functional verification

### Blocked By
- **Decision Required**: Accept EC2 replacement or pin AMI?
- **Maintenance Window**: Schedule downtime if replacing EC2
- **Backup**: Create EC2 backup before proceeding

---

## 🔐 SECURITY NOTES

- ✅ Private key exists locally (not committed to git)
- ✅ Public key ready for CloudFront
- ⚠️ Private key must be deployed securely to EC2
- ⚠️ Private key permissions must be 600
- ✅ Originals will require signed URLs after deployment
- ✅ Authorization checks in place

---

## 📞 NEXT STEPS

1. **DECIDE**: Accept EC2 replacement or pin AMI?
2. **SCHEDULE**: Maintenance window if replacing EC2
3. **BACKUP**: Current EC2 state
4. **EXECUTE**: Follow deployment guide
5. **VERIFY**: All functionality working
6. **MONITOR**: Application stability

---

**END OF AUDIT**

**Prepared By**: Amazon Q  
**Date**: 2026-03-15  
**Status**: AWAITING MANUAL EXECUTION
