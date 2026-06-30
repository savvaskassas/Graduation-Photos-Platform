# CloudFront Signed URLs Setup Guide

## Overview

CloudFront signed URLs are required for secure paid photo downloads. This prevents unauthorized access to original photos while allowing time-limited access after purchase.

## Step 1: Generate CloudFront Key Pair

```bash
# Generate private key (2048-bit RSA)
openssl genrsa -out cloudfront-private-key.pem 2048

# Generate public key from private key
openssl rsa -pubout -in cloudfront-private-key.pem -out cloudfront-public-key.pem

# Verify keys were created
ls -lh cloudfront-*.pem
```

**IMPORTANT:** 
- Keep `cloudfront-private-key.pem` SECURE and NEVER commit to git
- You'll use `cloudfront-public-key.pem` in Terraform
- You'll upload `cloudfront-private-key.pem` to EC2

## Step 2: Add Public Key to terraform.tfvars

```bash
# Copy the public key content
cat cloudfront-public-key.pem
```

Edit `infrastructure/terraform/terraform.tfvars`:

```hcl
cloudfront_public_key = <<-EOT
-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA... (your actual key)
-----END PUBLIC KEY-----
EOT
```

## Step 3: Deploy Infrastructure

```bash
cd infrastructure/terraform
terraform apply
```

Terraform will:
- Create CloudFront public key resource
- Create CloudFront key group
- Configure originals origin to require signed URLs
- Output the key pair ID

## Step 4: Upload Private Key to EC2

```bash
# Get EC2 IP
EC2_IP=$(terraform output -raw ec2_public_ip)

# Upload private key
scp -i ~/.ssh/graduation-photos-key.pem \
    cloudfront-private-key.pem \
    ubuntu@$EC2_IP:/home/ubuntu/app/cloudfront-private-key.pem

# Set correct permissions
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@$EC2_IP \
    'chmod 600 /home/ubuntu/app/cloudfront-private-key.pem'
```

## Step 5: Verify Configuration

```bash
# SSH to server
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@$EC2_IP

# Check .env has CloudFront variables
grep CLOUDFRONT /home/ubuntu/app/.env

# Should show:
# CLOUDFRONT_DOMAIN=d1234567890abc.cloudfront.net
# CLOUDFRONT_KEY_PAIR_ID=K1234567890ABC
# CLOUDFRONT_PRIVATE_KEY_PATH=/home/ubuntu/app/cloudfront-private-key.pem

# Check private key exists
ls -lh /home/ubuntu/app/cloudfront-private-key.pem
```

## Step 6: Backend Implementation

### Install AWS SDK CloudFront Signer

```bash
cd server
npm install @aws-sdk/cloudfront-signer
```

### Create Signed URL Utility

Create `server/src/utils/cloudfront.ts`:

```typescript
import { getSignedUrl } from '@aws-sdk/cloudfront-signer';
import { readFileSync } from 'fs';

const CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN!;
const KEY_PAIR_ID = process.env.CLOUDFRONT_KEY_PAIR_ID!;
const PRIVATE_KEY_PATH = process.env.CLOUDFRONT_PRIVATE_KEY_PATH!;
const EXPIRATION_SECONDS = parseInt(process.env.SIGNED_URL_EXPIRATION || '3600');

// Load private key once at startup
let privateKey: string;
try {
  privateKey = readFileSync(PRIVATE_KEY_PATH, 'utf8');
} catch (error) {
  console.error('Failed to load CloudFront private key:', error);
  throw new Error('CloudFront private key not found');
}

export function generateSignedDownloadUrl(photoKey: string): string {
  const url = `https://${CLOUDFRONT_DOMAIN}/originals/${photoKey}`;
  const expirationTime = new Date(Date.now() + EXPIRATION_SECONDS * 1000);

  return getSignedUrl({
    url,
    keyPairId: KEY_PAIR_ID,
    privateKey,
    dateLessThan: expirationTime.toISOString(),
  });
}

export function generateSignedDownloadUrls(photoKeys: string[]): string[] {
  return photoKeys.map(key => generateSignedDownloadUrl(key));
}
```

### Use in Purchase Endpoint

```typescript
import { generateSignedDownloadUrl } from '../utils/cloudfront';

// After successful payment
router.post('/purchases/:photoId/download', authenticateUser, async (req, res) => {
  const { photoId } = req.params;
  const userId = req.user.id;

  // Verify user purchased this photo
  const purchase = await prisma.purchase.findFirst({
    where: {
      userId,
      photoId,
      status: 'completed'
    },
    include: {
      photo: true
    }
  });

  if (!purchase) {
    return res.status(403).json({ error: 'Photo not purchased' });
  }

  // Generate signed URL (valid for 1 hour)
  const downloadUrl = generateSignedDownloadUrl(purchase.photo.originalKey);

  res.json({
    downloadUrl,
    expiresIn: 3600,
    expiresAt: new Date(Date.now() + 3600000).toISOString()
  });
});
```

## Security Notes

1. **Private Key Storage**
   - Never commit private key to git
   - Store on EC2 with 600 permissions
   - Consider AWS Secrets Manager for production

2. **Signed URL Expiration**
   - Default: 1 hour (3600 seconds)
   - Adjust based on download size and user experience
   - Shorter = more secure, longer = better UX

3. **Key Rotation**
   - Rotate keys periodically (every 6-12 months)
   - Generate new key pair
   - Update Terraform and redeploy
   - Old URLs will stop working

4. **Access Control**
   - Always verify purchase before generating signed URL
   - Log all download URL generations
   - Monitor for abuse

## Testing

### Test Signed URL Generation

```bash
# SSH to server
ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@$EC2_IP

# Test with Node.js
node << 'EOF'
const { getSignedUrl } = require('@aws-sdk/cloudfront-signer');
const fs = require('fs');

const privateKey = fs.readFileSync('/home/ubuntu/app/cloudfront-private-key.pem', 'utf8');
const url = 'https://YOUR_CLOUDFRONT_DOMAIN/originals/test-photo.jpg';

const signedUrl = getSignedUrl({
  url,
  keyPairId: 'YOUR_KEY_PAIR_ID',
  privateKey,
  dateLessThan: new Date(Date.now() + 3600000).toISOString()
});

console.log('Signed URL:', signedUrl);
EOF
```

### Test Download

```bash
# Upload test photo to originals bucket
aws s3 cp test-photo.jpg s3://graduation-photos-originals-production/test-photo.jpg

# Try accessing without signed URL (should fail)
curl -I https://YOUR_CLOUDFRONT_DOMAIN/originals/test-photo.jpg
# Should return 403 Forbidden

# Try accessing with signed URL (should work)
curl -I "SIGNED_URL_FROM_ABOVE"
# Should return 200 OK
```

## Troubleshooting

### "Access Denied" on Signed URL

1. Check key pair ID matches:
   ```bash
   terraform output cloudfront_key_pair_id
   grep CLOUDFRONT_KEY_PAIR_ID /home/ubuntu/app/.env
   ```

2. Verify private key is correct:
   ```bash
   openssl rsa -in /home/ubuntu/app/cloudfront-private-key.pem -check
   ```

3. Check URL expiration hasn't passed

### "Invalid Signature"

1. Ensure public/private keys match:
   ```bash
   # Extract public key from private key
   openssl rsa -in cloudfront-private-key.pem -pubout
   
   # Compare with public key used in Terraform
   cat cloudfront-public-key.pem
   ```

2. Verify no extra whitespace in key files

### Private Key Not Found

```bash
# Check file exists
ls -lh /home/ubuntu/app/cloudfront-private-key.pem

# Check permissions
stat /home/ubuntu/app/cloudfront-private-key.pem

# Check .env points to correct path
grep CLOUDFRONT_PRIVATE_KEY_PATH /home/ubuntu/app/.env
```

## Production Checklist

- [ ] Private key generated and secured
- [ ] Public key added to terraform.tfvars
- [ ] Terraform applied successfully
- [ ] Private key uploaded to EC2
- [ ] Private key permissions set to 600
- [ ] Environment variables verified
- [ ] Backend code implemented
- [ ] Signed URL generation tested
- [ ] Download access tested
- [ ] Purchase verification implemented
- [ ] Logging configured
- [ ] Key rotation schedule planned

---

**Security Reminder:** The private key is the most sensitive piece of this setup. Treat it like a password. Never expose it publicly.
