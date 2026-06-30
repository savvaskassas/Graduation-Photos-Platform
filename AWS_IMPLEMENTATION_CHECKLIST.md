# AWS Integration Implementation Checklist

Use this checklist to ensure your AWS integration is properly set up for Stage 1 deployment.

## Prerequisites

- [ ] AWS account with appropriate permissions
- [ ] Node.js 18+ installed
- [ ] npm or yarn package manager
- [ ] Git repository initialized
- [ ] Configuration module completed (CONFIG.md)
- [ ] Database setup completed (PRISMA_SETUP.md)

## Phase 1: AWS Setup

### AWS Credentials (IAM Role)

- [ ] Created IAM role named `ec2-app-role` in AWS Console
- [ ] Role has S3 permissions for:
  - [ ] GetObject
  - [ ] PutObject
  - [ ] DeleteObject
  - [ ] ListBucket
- [ ] Role includes CloudFront permissions (for future signed URLs)
- [ ] Created instance profile `ec2-app-profile`
- [ ] IAM role attached to instance profile
- [ ] Instance profile will be/is attached to EC2 instance

**Security Check:**
- [ ] No AWS credentials in code or .env
- [ ] No (example: `AKIA...`, `aws_secret_access_key=`, etc.)
- [ ] Only IAM role credentials used

### S3 Buckets

- [ ] Created bucket: `S3_BUCKET_ORIGINALS`
- [ ] Created bucket: `S3_BUCKET_PREVIEWS`
- [ ] Created bucket: `S3_BUCKET_WATERMARKS`
- [ ] Created bucket: `S3_BUCKET_SELFIES`
- [ ] Bucket resources in AWS S3 console
- [ ] Bucket names noted (lowercase, region-specific)

**Security for buckets:**
- [ ] Block Public Access enabled on all buckets
- [ ] Versioning enabled (optional but recommended)
- [ ] Server-side encryption enabled (AES256)
- [ ] Access logging enabled (optional)

### CloudFront Distribution

- [ ] Created CloudFront distribution
- [ ] Origin set to one of S3 buckets (or create separate distribution per bucket)
- [ ] Origin Access Identity (OAI) configured
- [ ] OAI added to bucket policies to allow CloudFront access
- [ ] CloudFront domain obtained (e.g., `d123abc.cloudfront.net`)
- [ ] Custom domain configured (optional, uses CNAME)
- [ ] SSL/TLS certificate attached

## Phase 2: Dependencies

### Install AWS SDK

```bash
npm install @aws-sdk/client-s3
```

- [ ] AWS SDK v3 installed: `@aws-sdk/client-s3`
- [ ] Added to package.json dependencies
- [ ] No version conflicts with other packages

## Phase 3: Code Implementation

### Files in Place

- [ ] `src/lib/aws/s3.ts` - S3Client singleton
- [ ] `src/lib/aws/keys.ts` - Key generation utilities
- [ ] `src/lib/aws/cloudfront.ts` - CloudFront URL builder
- [ ] `src/lib/aws/index.ts` - Reusable exports
- [ ] `src/types/aws.ts` - Type definitions

**Verify exports:**
```bash
grep -l "export" src/lib/aws/*.ts
# Should list all 5 files
```

### Configuration

Configuration already includes AWS variables in:
- [ ] `src/types/config.ts` - AppConfig interface includes:
  - [ ] `awsRegion`
  - [ ] `s3Buckets` object
  - [ ] `cloudfrontDomain`
  - [ ] `signedUrlExpiration`

- [ ] `.env.example` includes:
  - [ ] `AWS_REGION`
  - [ ] `S3_BUCKET_ORIGINALS`
  - [ ] `S3_BUCKET_PREVIEWS`
  - [ ] `S3_BUCKET_WATERMARKS`
  - [ ] `S3_BUCKET_SELFIES`
  - [ ] `CLOUDFRONT_DOMAIN`
  - [ ] `SIGNED_URL_EXPIRATION`

- [ ] Actual `.env` file:
  - [ ] Copied from `.env.example`
  - [ ] Filled with actual AWS values
  - [ ] Never committed to git
  - [ ] Permissions set to 600 (`chmod 600 .env`)

## Phase 4: TypeScript & Imports

### Type Checking

```bash
npm run type-check
```

- [ ] No TypeScript errors
- [ ] All AWS types are recognized:
  - [ ] `S3BucketType`
  - [ ] `S3UploadResponse`
  - [ ] `AWSError`
  - [ ] etc.

### Import Verification

Test that imports work:

```bash
node -e "
const { getS3Client } = require('./dist/lib/aws');
console.log('✓ S3 imports work');
"
```

- [ ] `src/lib/aws/index.ts` properly exports all functions
- [ ] Can import: `generateS3Key`, `buildCloudFrontUrl`, etc.
- [ ] Can import: `getS3Client`, `disconnectS3`
- [ ] Can import types: `S3BucketType`, `AWSError`, etc.

## Phase 5: Testing & Validation

### Local Development Testing

With local `.env`:

```bash
npm run build
```

- [ ] Build succeeds without errors
- [ ] No missing imports
- [ ] No type errors

```bash
npm run dev
```

- [ ] Application starts without errors
- [ ] No credential errors in logs
- [ ] Config validates AWS variables

### S3 Connection Test

In a test script:

```typescript
import { getS3Client } from './lib/aws';
import { ListBucketsCommand } from '@aws-sdk/client-s3';

const s3 = getS3Client();
const result = await s3.send(new ListBucketsCommand({}));
console.log('Buckets:', result.Buckets?.map(b => b.Name));
```

- [ ] Can create S3 client without errors
- [ ] Can execute S3 commands
- [ ] Buckets are listed

### Key Generation Testing

```typescript
import { generateS3Key, parseS3Key } from './lib/aws';

const key = generateS3Key('originals', 'user123', 'photo.jpg');
console.log('Generated:', key);

const parsed = parseS3Key(key);
console.log('Parsed:', parsed);
```

- [ ] Keys generated with correct format
- [ ] Keys include date folder
- [ ] Keys include bucket type
- [ ] Keys include user ID
- [ ] Keys include UUID
- [ ] Keys include extension
- [ ] Keys can be parsed back

### CloudFront URL Testing

```typescript
import { buildCloudFrontUrl, extractS3KeyFromUrl } from './lib/aws';

const key = '2024-03/originals/user123/uuid.jpg';
const url = buildCloudFrontUrl(key);
console.log('URL:', url);

const extracted = extractS3KeyFromUrl(url);
console.log('Extracted key:', extracted);
```

- [ ] URLs build correctly
- [ ] URLs include CloudFront domain
- [ ] URLs include S3 key
- [ ] URLs can be extracted back to key

## Phase 6: EC2 Deployment

### Instance Preparation

- [ ] EC2 instance created (Ubuntu 22.04 recommended)
- [ ] Instance has IAM role `ec2-app-profile` attached
- [ ] Instance can reach S3 (security group configured)
- [ ] Instance has Monitoring enabled (optional)

**Verify IAM role on instance:**

```bash
# From EC2 instance
curl http://169.254.169.254/latest/meta-data/iam/info
# Should show role is attached
```

### Application Deployment

- [ ] Application code pushed to repository
- [ ] `.env` file created on instance (never in git)
- [ ] AWS variables set correctly (.env or systemd)
- [ ] Application built: `npm run build`
- [ ] Systemd service configured (see EC2_DEPLOYMENT.md)

```bash
# Test from instance
sudo systemctl start backend
sudo systemctl status backend
```

- [ ] Service starts without errors
- [ ] No credential errors in logs
- [ ] Application is running

### Health Check on EC2

```bash
# From EC2 instance
curl http://localhost:3000/health

# Should return 200 with healthy status
```

- [ ] Health endpoint works
- [ ] Database status shows healthy
- [ ] No AWS errors in response

## Phase 7: Documentation

### For Other Developers

- [ ] README includes AWS setup section
- [ ] `.env.example` is up to date
- [ ] AWS_INTEGRATION.md reviewed
- [ ] AWS_IAM_SETUP.md reviewed
- [ ] AWS_QUICK_REFERENCE.md available
- [ ] Code comments explain AWS usage

### For Operations

- [ ] EC2_DEPLOYMENT.md reviewed
- [ ] CloudWatch metrics set up (optional)
- [ ] CloudTrail enabled for auditing (optional)
- [ ] Backup strategy documented
- [ ] Cost estimate documented

## Phase 8: Security Review

### Code Security

- [ ] No hardcoded AWS credentials anywhere
- [ ] No AWS keys in error messages
- [ ] S3 keys do not leak user information
- [ ] File extensions validated
- [ ] File size validated
- [ ] Content-type validated

### AWS Security

- [ ] IAM role has least privilege
- [ ] S3 buckets are private (not public)
- [ ] CloudFront uses OAI (not public S3)
- [ ] Bucket policies restrict to CloudFront only
- [ ] Encryption enabled on buckets
- [ ] Versioning enabled for recovery
- [ ] MFA delete disabled (unless needed)

### Application Security

- [ ] Request validation in routes
- [ ] Error messages don't leak AWS details
- [ ] Rate limiting on upload endpoints (future)
- [ ] Virus scanning on uploads (future)
- [ ] Signed URLs for downloads (future)

## Phase 9: Monitoring & Logging

### Application Logs

```bash
sudo journalctl -u backend | grep -i aws
```

- [ ] No errors on startup
- [ ] No credential warnings
- [ ] S3 operations logged (if dev mode)
- [ ] No sensitive info in logs

### CloudWatch (Optional)

- [ ] S3 Request Count metric visible
- [ ] S3 Error Rate metric visible
- [ ] CloudFront Cache Hit Rate monitored
- [ ] Alarms set for errors

### Cost Monitoring

- [ ] AWS Billing dashboard configured
- [ ] Cost alerts enabled (budget set)
- [ ] Tracked:
  - [ ] S3 storage cost
  - [ ] S3 request cost
  - [ ] CloudFront data transfer
  - [ ] Data transfer out of AWS

## Phase 10: Verification & Sign-Off

### End-to-End Test

```bash
# On local development
curl -X POST http://localhost:3000/api/files/upload \
  -F "file=@test.jpg" \
  -F "userId=test-user" \
  -F "bucketType=originals"

# Should return CloudFront URL
```

- [ ] Can upload files locally
- [ ] Gets valid CloudFront URL back
- [ ] Can access URL in browser
- [ ] File is in S3 bucket

### Production Test (on EC2)

```bash
# On EC2 instance
curl -X POST http://localhost:3000/api/files/upload \
  -F "file=@test.jpg" \
  -F "userId=test-user" \
  -F "bucketType=originals"

# Should return CloudFront URL
```

- [ ] Can upload files on EC2
- [ ] Gets valid CloudFront URL back
- [ ] Can access URL from browser
- [ ] File appears in S3 bucket through AWS Console

### Rollback Plan

- [ ] Previous version is tagged in git
- [ ] Database rollback strategy (if needed)
- [ ] Can revert IAM policy if needed
- [ ] Have S3 bucket backups

## Sign-Off

- [ ] All checklist items complete ✓
- [ ] Code reviewed for security
- [ ] Documentation updated
- [ ] Team trained on AWS setup
- [ ] Monitoring configured
- [ ] Ready for production deployment

---

## Quick Verification Commands

Run these to verify everything is set up:

```bash
# Check imports
grep -r "from '../lib/aws'" src/ | wc -l

# Check AWS variables in config
grep -i "aws" .env | wc -l
# Should be at least 5 variables

# Check TypeScript compiles
npm run type-check

# Check no credentials in code
grep -r "AKIA\|aws_secret" src/ 2>/dev/null | wc -l
# Should be 0

# Check S3 types exist
grep -r "S3BucketType\|S3UploadResponse" src/ | wc -l
# Should be > 0

# Build and verify
npm run build
echo "Build successful"

# Test S3 client loads
node -e "console.log(require('./dist/lib/aws'))" | grep -i s3client
```

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| "NoCredentialsError" at startup | Verify IAM role attached to EC2 instance |
| "AccessDenied" on S3 operations | Check IAM role includes required S3 permissions |
| "NoSuchBucket" error | Verify bucket names match exactly in .env |
| CloudFront URL returns 403 | Check OAI is configured and bucket policy updated |
| Type errors on imports | Regenerate types: `npm run db:generate` |
| File upload fails | Check uploadMaxSize config vs actual file size |

---

**Status:** Ready for Stage 1 deployment when all items are checked ✓
