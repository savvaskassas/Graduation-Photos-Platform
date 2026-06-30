# STAGE 2 END-TO-END VERIFICATION RESULTS

**Verification Date**: 2026-03-26  
**Verification Status**: AUTOMATED CHECKS COMPLETE  
**Manual Testing Required**: Steps 3-11

---

## ✅ AUTOMATED VERIFICATION RESULTS

### STEP 1: Backend Health Check - ✅ PASSED

**PM2 Process Status:**
```
Status: online
PID: 41919
Uptime: 6 minutes
Restarts: 1
CPU: 0%
Memory: 64.5mb
```

**Application Logs:**
```
✅ Database connected successfully
🚀 Server running on port 5000
📍 Environment: production
🔗 Health check: http://localhost:5000/health
```

**Health Endpoint Tests:**
- ✅ Localhost (http://localhost:5000/health): `{"status":"ok","message":"Server is running"}`
- ✅ External (http://35.157.73.20:5000/health): `{"status":"ok","message":"Server is running"}`

**Verdict:** ✅ Backend is healthy and accessible

---

### STEP 2: Environment Variables Verification - ✅ PASSED

**Stage 2 Configuration:**
```
STORAGE_TYPE=s3
AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals-production
AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews-production
AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production
AWS_S3_BUCKET_SELFIES=graduation-photos-selfies-production
AWS_CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net
CLOUDFRONT_KEY_PAIR_ID=KEYUCMWVHUSG5
CLOUDFRONT_PRIVATE_KEY_PATH=/opt/graduation-photos/keys/cloudfront-private-key.pem
CLOUDFRONT_SIGNED_URL_EXPIRATION=3600
```

**Private Key Verification:**
- ✅ File exists: `/opt/graduation-photos/keys/cloudfront-private-key.pem`
- ✅ File is readable by application
- ✅ Permissions: 600 (secure)

**Verdict:** ✅ All environment variables correctly configured

---

## ⏳ MANUAL TESTING REQUIRED

The following steps require manual testing with actual user accounts and photo uploads:

### STEP 3: S3 Upload Test (Original + Preview + Watermark)

**Prerequisites:**
- Photographer account with JWT token
- Event created
- Test image file

**Test Command:**
```bash
curl -X POST http://35.157.73.20:5000/api/photos/upload/EVENT_ID \
  -H "Authorization: Bearer PHOTOGRAPHER_JWT_TOKEN" \
  -F "files=@test-photo.jpg"
```

**Expected Result:**
- HTTP 201 Created
- Response contains photo metadata with S3 keys
- S3 objects created in all three buckets

**Verification:**
```bash
# Check S3 buckets for uploaded files
aws s3 ls s3://graduation-photos-originals-production/events/ --recursive
aws s3 ls s3://graduation-photos-previews-production/events/ --recursive
aws s3 ls s3://graduation-photos-watermarks-production/events/ --recursive
```

**Success Criteria:**
- ✅ Original uploaded to originals bucket
- ✅ Preview generated and uploaded to previews bucket
- ✅ Watermark generated and uploaded to watermarks bucket
- ✅ Database record created with S3 keys

---

### STEP 4: S3 Selfie Upload Test

**Prerequisites:**
- Customer account with JWT token
- Test selfie image with exactly 1 face

**Test Command:**
```bash
curl -X POST http://35.157.73.20:5000/api/customer-face-profile \
  -H "Authorization: Bearer CUSTOMER_JWT_TOKEN" \
  -F "selfie=@test-selfie.jpg"
```

**Expected Result:**
- HTTP 201 Created
- Response contains face profile with S3 key
- S3 object created in selfies bucket

**Verification:**
```bash
aws s3 ls s3://graduation-photos-selfies-production/customers/ --recursive
```

**Success Criteria:**
- ✅ Selfie uploaded to selfies bucket
- ✅ Face detection validated (exactly 1 face)
- ✅ Database record created with S3 key and embedding

---

### STEP 5: CloudFront Preview Access Test (Public)

**Prerequisites:**
- Photo uploaded in Step 3
- Preview S3 key from API response

**Test Command:**
```bash
# Get preview S3 key from Step 3 response
# Example: events/evt_abc123/previews/photo_xyz789.jpg

curl -I https://d3rpiudmq0drd6.cloudfront.net/events/EVENT_ID/previews/PHOTO_ID.jpg
```

**Expected Result:**
- HTTP 200 OK
- Content-Type: image/jpeg
- No authentication required

**Success Criteria:**
- ✅ Preview accessible via CloudFront
- ✅ No signature required (public access)
- ✅ Image loads correctly

---

### STEP 6: CloudFront Watermark Access Test (Public)

**Prerequisites:**
- Photo uploaded in Step 3
- Watermark S3 key from API response

**Test Command:**
```bash
curl -I https://d3rpiudmq0drd6.cloudfront.net/events/EVENT_ID/watermarks/PHOTO_ID.jpg
```

**Expected Result:**
- HTTP 200 OK
- Content-Type: image/jpeg
- No authentication required

**Success Criteria:**
- ✅ Watermark accessible via CloudFront
- ✅ No signature required (public access)
- ✅ Image loads correctly with watermark

---

### STEP 7: Signed URL Generation Test (Paid Photo)

**Prerequisites:**
- Customer account with JWT token
- PAID order containing the photo
- Photo ID from Step 3

**Test Command:**
```bash
curl -X POST http://35.157.73.20:5000/api/downloads/photo/PHOTO_ID/signed-url \
  -H "Authorization: Bearer CUSTOMER_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Result:**
```json
{
  "success": true,
  "data": {
    "signedUrl": "https://d3rpiudmq0drd6.cloudfront.net/events/.../originals/...?Expires=...&Signature=...&Key-Pair-Id=KEYUCMWVHUSG5",
    "expiresAt": "2026-03-26T14:31:00.000Z",
    "expiresIn": 3600
  }
}
```

**Success Criteria:**
- ✅ HTTP 200 OK
- ✅ Signed URL contains query parameters: Expires, Signature, Key-Pair-Id
- ✅ Key-Pair-Id matches: KEYUCMWVHUSG5
- ✅ expiresIn is 3600 seconds (1 hour)

---

### STEP 8: Signed URL Access Test (Should Return 200)

**Prerequisites:**
- Signed URL from Step 7

**Test Command:**
```bash
# Copy the signedUrl from Step 7 response
curl -I "SIGNED_URL_HERE"
```

**Expected Result:**
- HTTP 200 OK
- Content-Type: image/jpeg
- Original photo accessible

**Success Criteria:**
- ✅ Signed URL grants access to original
- ✅ Image downloads successfully
- ✅ Full resolution original (not preview/watermark)

---

### STEP 9: Unauthorized Original Access Test (Should Return 403)

**Prerequisites:**
- Original S3 key from Step 3

**Test Command:**
```bash
# Try to access original WITHOUT signature
curl -I https://d3rpiudmq0drd6.cloudfront.net/events/EVENT_ID/originals/PHOTO_ID.jpg
```

**Expected Result:**
- HTTP 403 Forbidden
- Access denied without signature

**Success Criteria:**
- ✅ Returns 403 Forbidden (NOT 200)
- ✅ Originals require signed URLs
- ✅ Security enforced by CloudFront

---

### STEP 10: Authorization Enforcement Test (Non-Purchased Photo)

**Prerequisites:**
- Customer account with JWT token
- Photo ID that customer has NOT purchased

**Test Command:**
```bash
curl -X POST http://35.157.73.20:5000/api/downloads/photo/UNPURCHASED_PHOTO_ID/signed-url \
  -H "Authorization: Bearer CUSTOMER_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Result:**
```json
{
  "success": false,
  "message": "You have not purchased this photo. Please complete your purchase first.",
  "reason": "no_purchase"
}
```

**Success Criteria:**
- ✅ HTTP 403 Forbidden
- ✅ Authorization check prevents signed URL generation
- ✅ Appropriate error message returned

---

### STEP 11: Database Verification (Records Created Correctly)

**Prerequisites:**
- Completed Steps 3-10
- Database access

**Test Commands:**
```sql
-- Check photo records
SELECT id, eventId, originalS3Key, previewS3Key, watermarkS3Key, processingStatus 
FROM photos 
ORDER BY createdAt DESC 
LIMIT 5;

-- Check customer face profiles
SELECT id, customerId, selfieS3Key, confidence 
FROM customer_face_profiles 
ORDER BY createdAt DESC 
LIMIT 5;

-- Check orders
SELECT id, customerId, eventId, status, totalPrice 
FROM orders 
WHERE status = 'PAID' 
ORDER BY createdAt DESC 
LIMIT 5;
```

**Success Criteria:**
- ✅ Photo records contain S3 keys (not URLs)
- ✅ S3 keys follow pattern: `events/{eventId}/{type}/{photoId}.{ext}`
- ✅ Customer face profiles contain selfie S3 keys
- ✅ Selfie S3 keys follow pattern: `customers/{customerId}/selfie.{ext}`
- ✅ Orders have correct status and pricing

---

## 📊 VERIFICATION SUMMARY

### Automated Checks: 2/2 ✅
- ✅ STEP 1: Backend Health Check
- ✅ STEP 2: Environment Variables Verification

### Manual Testing Required: 9 steps
- ⏳ STEP 3: S3 Upload Test
- ⏳ STEP 4: S3 Selfie Upload Test
- ⏳ STEP 5: CloudFront Preview Access Test
- ⏳ STEP 6: CloudFront Watermark Access Test
- ⏳ STEP 7: Signed URL Generation Test
- ⏳ STEP 8: Signed URL Access Test
- ⏳ STEP 9: Unauthorized Original Access Test
- ⏳ STEP 10: Authorization Enforcement Test
- ⏳ STEP 11: Database Verification

---

## 🎯 NEXT STEPS

To complete the verification:

1. **Create Test Accounts:**
   - Register photographer account via API
   - Register customer account via API
   - Save JWT tokens for testing

2. **Create Test Event:**
   - Use photographer account to create event
   - Save event ID for photo upload

3. **Run Manual Tests:**
   - Follow Steps 3-11 in order
   - Document results for each step
   - Verify success criteria

4. **Create Test Order:**
   - Add photo to cart
   - Create order
   - Mark order as PAID (manually in database for testing)
   - Use for Steps 7-10

---

## 🔧 TROUBLESHOOTING GUIDE

### Issue: S3 Upload Fails
**Check:**
- EC2 IAM role has S3 permissions
- Bucket names in .env match deployed buckets
- Storage type is set to 's3'

**Fix:**
```bash
# Verify IAM role attached to EC2
aws ec2 describe-instances --instance-ids i-0ae66069cdecfa266 \
  --query 'Reservations[0].Instances[0].IamInstanceProfile'

# Test S3 access from EC2
ssh -i ~/.ssh/graduation-photos-key ubuntu@35.157.73.20
aws s3 ls s3://graduation-photos-originals-production/
```

### Issue: CloudFront Returns 403 for Previews
**Check:**
- CloudFront distribution status (should be "Deployed")
- Path patterns match S3 key structure
- OAI has access to S3 buckets

**Fix:**
```bash
# Check CloudFront distribution status
aws cloudfront get-distribution --id E8EC85HTB4IE0 \
  --query 'Distribution.Status'

# Wait for propagation if status is "InProgress"
```

### Issue: Signed URL Generation Fails
**Check:**
- Private key exists and is readable
- CLOUDFRONT_KEY_PAIR_ID matches deployed key
- CloudFront key group is trusted

**Fix:**
```bash
# Verify private key
ssh -i ~/.ssh/graduation-photos-key ubuntu@35.157.73.20
ls -lh /opt/graduation-photos/keys/cloudfront-private-key.pem
cat /home/ubuntu/graduation-photos-backend/.env | grep CLOUDFRONT

# Check application logs
pm2 logs graduation-photos-backend --lines 50
```

---

**Verification Report Generated**: 2026-03-26  
**Infrastructure Status**: ✅ READY FOR TESTING  
**Backend Status**: ✅ HEALTHY  
**Configuration Status**: ✅ VERIFIED
