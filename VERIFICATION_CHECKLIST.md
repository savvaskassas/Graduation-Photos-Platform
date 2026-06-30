# Phase 4-6 Verification Checklist

Use this checklist to verify that Phases 4-6 are correctly set up and working.

## Prerequisites Setup

### MySQL
- [ ] MySQL 8.0+ is installed and running
- [ ] Database `graduation_photos` exists
- [ ] Connection works (test with `mysql -u root -p`)

### Redis
- [ ] Redis 6.0+ is installed
- [ ] Redis service is running
- [ ] Connection works (test with `redis-cli ping` → should return PONG)

### Python
- [ ] Python 3.11+ is installed
- [ ] pip is working (`pip --version`)

### Node.js
- [ ] Node.js 18+ is installed
- [ ] npm is working (`npm --version`)

## Backend Setup

### Environment Configuration
- [ ] `server/.env` file exists
- [ ] `DATABASE_URL` is set correctly
- [ ] `JWT_SECRET` is set
- [ ] `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` are set
- [ ] `STORAGE_TYPE=local` is set
- [ ] `UPLOAD_DIR=uploads` is set
- [ ] `FACE_SERVICE_URL=http://localhost:8000` is set
- [ ] `MAX_FILE_SIZE=10485760` is set
- [ ] `MAX_FILES_PER_UPLOAD=20` is set

### Dependencies
- [ ] `cd server && npm install` completed successfully
- [ ] `bull` package installed
- [ ] `ioredis` package installed
- [ ] `multer` package installed
- [ ] `sharp` package installed
- [ ] `form-data` package installed
- [ ] `uuid` package installed

### Database Schema
- [ ] `npx prisma generate` completed
- [ ] `npx prisma db push` completed
- [ ] Photo table exists (check in Prisma Studio)
- [ ] FaceDetection table exists
- [ ] CustomerFaceProfile table exists
- [ ] ProcessingStatus enum exists

### File Structure
- [ ] `server/src/modules/photos/` directory exists
- [ ] `server/src/modules/face-processing/` directory exists
- [ ] `server/src/modules/customer-face-profile/` directory exists
- [ ] `server/src/services/storage/` directory exists
- [ ] `server/src/queues/` directory exists
- [ ] `server/src/workers/` directory exists
- [ ] `server/uploads/` directory exists (will be created on first upload)

### Server Start
- [ ] `npm run dev` starts without errors
- [ ] Server runs on http://localhost:5000
- [ ] Health check works: `curl http://localhost:5000/health`
- [ ] Console shows "Server started successfully"

### Worker Start
- [ ] `npm run dev:worker` starts without errors (separate terminal)
- [ ] Worker connects to Redis
- [ ] Console shows "Worker started, waiting for jobs"
- [ ] No connection errors in console

## Python Face Service Setup

### Virtual Environment
- [ ] `cd face-service` works
- [ ] Virtual environment created: `python -m venv venv`
- [ ] Virtual environment activated: `venv\Scripts\activate` (Windows) or `source venv/bin/activate` (Linux/Mac)
- [ ] Terminal prompt shows `(venv)`

### Dependencies
- [ ] `pip install -r requirements.txt` completed
- [ ] `fastapi` installed
- [ ] `uvicorn` installed
- [ ] `insightface` installed
- [ ] `opencv-python` installed
- [ ] `pillow` installed
- [ ] No installation errors

### Model Download (First Run)
- [ ] InsightFace models downloaded (~150MB)
- [ ] Models stored in `~/.insightface/models/`
- [ ] buffalo_l model available

### Service Start
- [ ] `uvicorn app.main:app --reload` starts without errors
- [ ] Service runs on http://localhost:8000
- [ ] Health check works: `curl http://localhost:8000/health` → returns `{"status":"healthy"}`
- [ ] Root endpoint works: `curl http://localhost:8000/` → returns service info
- [ ] Console shows "Application startup complete"

## Frontend Setup

### Dependencies
- [ ] `cd client && npm install` completed
- [ ] No dependency errors

### Environment
- [ ] `client/.env` file exists
- [ ] `VITE_API_URL=http://localhost:5000/api` is set

### New Files
- [ ] `client/src/pages/EventPhotosPage.tsx` exists
- [ ] `client/src/pages/UploadSelfiePage.tsx` exists
- [ ] `client/src/api/photos.ts` exists
- [ ] `client/src/api/customerFaceProfile.ts` exists

### Routes
- [ ] Routes file updated with new imports
- [ ] `/dashboard/events/:eventId/photos` route added
- [ ] `/dashboard/my-profile` route added
- [ ] EventDetailPage links to "Manage Photos"
- [ ] DashboardPage (customer) links to "My Face Profile"

### Start
- [ ] `npm run dev` starts without errors
- [ ] Frontend runs on http://localhost:5173
- [ ] No console errors in browser
- [ ] Application loads successfully

## Functional Testing

### User Accounts
- [ ] Photographer account created and can login
- [ ] Customer account created and can login

### Photo Upload (Photographer Role)

#### Navigation
- [ ] Can access /dashboard/events
- [ ] Can view an event details page
- [ ] "Manage Photos" button visible
- [ ] Clicking "Manage Photos" opens photo page

#### Upload Interface
- [ ] Upload area displays correctly
- [ ] Drag & drop highlight works
- [ ] File input opens on click
- [ ] "Browse" button works

#### Single Photo Upload
- [ ] Can select a single photo
- [ ] File name displays
- [ ] "Upload" button appears
- [ ] Upload progress bar shows
- [ ] Upload completes successfully
- [ ] Photo appears in grid
- [ ] Status shows "UPLOADED" initially
- [ ] Preview image displays correctly

#### Multiple Photo Upload
- [ ] Can select multiple photos (try 5)
- [ ] All file names display
- [ ] Upload progress tracks correctly
- [ ] All photos appear in grid
- [ ] Each has correct preview

#### Processing Pipeline
- [ ] Worker picks up job (check worker terminal)
- [ ] Status changes to "PROCESSING"
- [ ] Face service processes photo (check face service terminal)
- [ ] Status changes to "PROCESSED" (refresh page if needed)
- [ ] Face count appears (if faces detected)
- [ ] If no faces: count shows 0

#### Validation
- [ ] Non-image files rejected
- [ ] Files over 10MB rejected
- [ ] Error messages display correctly
- [ ] Can upload up to 20 files at once

#### Delete
- [ ] Hover on photo shows delete button
- [ ] Click delete shows confirmation
- [ ] Confirm deletes photo
- [ ] Photo removed from grid
- [ ] File removed from uploads directory

#### Authorization
- [ ] Non-photographer cannot access photo page
- [ ] Cannot delete other photographer's photos

### Customer Face Profile (Customer Role)

#### Navigation
- [ ] Dashboard shows "My Face Profile" card
- [ ] Clicking opens selfie upload page

#### Upload Interface
- [ ] Upload area displays
- [ ] Requirements checklist visible
- [ ] "Click to upload" works
- [ ] File input accepts images only

#### Selfie Upload - Valid
- [ ] Select selfie with 1 face
- [ ] Preview displays
- [ ] File info shows (name, size)
- [ ] "Upload" button enabled
- [ ] Upload completes
- [ ] Success message shows
- [ ] Profile displays with confidence score
- [ ] Photo preview shows

#### Selfie Upload - Invalid
- [ ] Upload photo with 0 faces → rejected with error
- [ ] Upload photo with 2+ faces → rejected with error
- [ ] Non-image file → rejected
- [ ] File over 10MB → rejected

#### Profile Management
- [ ] Profile displays current selfie
- [ ] Upload date shows
- [ ] Confidence percentage shows
- [ ] "Delete" button visible

#### Profile Replacement
- [ ] Upload new selfie
- [ ] Old profile replaced
- [ ] New photo displays
- [ ] Old file cleaned up (check uploads/selfies/)

#### Profile Deletion
- [ ] Click "Delete"
- [ ] Confirmation modal appears
- [ ] Confirm deletes profile
- [ ] Success message shows
- [ ] Upload interface returns
- [ ] File removed from directory

#### Authorization
- [ ] Non-customer cannot access profile page
- [ ] Cannot access other customer's profile

## Database Verification

### Prisma Studio
- [ ] `npx prisma studio` opens GUI
- [ ] Photo table has records
- [ ] FaceDetection table has records (after processing)
- [ ] CustomerFaceProfile table has records (after selfie upload)

### Photo Records
- [ ] Photo has correct eventId
- [ ] originalUrl and previewUrl are set
- [ ] fileName, fileSize, mimeType correct
- [ ] width and height extracted
- [ ] processingStatus correct
- [ ] uploadedAt timestamp set

### FaceDetection Records
- [ ] Linked to correct photoId
- [ ] faceIndex increments (0, 1, 2...)
- [ ] x, y, width, height are numbers
- [ ] confidence between 0 and 1
- [ ] embeddingVector is JSON array of 512 numbers

### CustomerFaceProfile Records
- [ ] Linked to correct customerId
- [ ] photoUrl set correctly
- [ ] embeddingVector is JSON array
- [ ] confidence between 0 and 1
- [ ] Only 1 profile per customer (unique constraint)

## Redis Verification

### Queue Status
```bash
redis-cli
LLEN bull:photo-processing:wait     # Waiting jobs (should be 0 if processed)
LLEN bull:photo-processing:active   # Currently processing (0 or 1)
LLEN bull:photo-processing:completed # Completed jobs (should increase)
LLEN bull:photo-processing:failed   # Failed jobs (should be 0)
```

- [ ] Queues exist
- [ ] Jobs move through states correctly
- [ ] Failed count is 0 (or recovers with retry)

### Real-time Monitoring
```bash
redis-cli
MONITOR
```

- [ ] Shows activity when uploading photos
- [ ] Job data visible
- [ ] No errors in commands

## File System Verification

### Upload Directory Structure
```
server/uploads/
├── events/
│   └── {eventId}/
│       ├── original/
│       │   └── {uuid}.jpg
│       └── preview/
│           └── {uuid}_preview.jpg
└── selfies/
    └── {customerId}/
        └── selfie_{timestamp}.jpg
```

- [ ] `server/uploads/` directory created
- [ ] Event subdirectories created per event
- [ ] Original photos stored in `original/`
- [ ] Preview photos stored in `preview/`
- [ ] Selfies stored in `selfies/{customerId}/`
- [ ] Files have correct permissions (readable)

### File Sizes
- [ ] Original photos are full size
- [ ] Preview photos are smaller (~800x800 or proportional)
- [ ] Selfies stored as uploaded

## API Testing (Optional)

### Photos API
```bash
# Login first to get token
TOKEN="your-jwt-token"

# Upload photo
curl -X POST "http://localhost:5000/api/photos/{eventId}/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "photos=@test_photo.jpg"

# Get event photos
curl "http://localhost:5000/api/photos/event/{eventId}" \
  -H "Authorization: Bearer $TOKEN"

# Get single photo
curl "http://localhost:5000/api/photos/{photoId}" \
  -H "Authorization: Bearer $TOKEN"

# Delete photo
curl -X DELETE "http://localhost:5000/api/photos/{photoId}" \
  -H "Authorization: Bearer $TOKEN"
```

- [ ] Upload returns 200 with photo data
- [ ] Get event photos returns array
- [ ] Get single photo returns photo with face detections
- [ ] Delete returns 200

### Customer Face Profile API
```bash
# Upload selfie
curl -X POST "http://localhost:5000/api/customer-face-profile/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "selfie=@selfie.jpg"

# Get my profile
curl "http://localhost:5000/api/customer-face-profile/me" \
  -H "Authorization: Bearer $TOKEN"

# Delete profile
curl -X DELETE "http://localhost:5000/api/customer-face-profile/me" \
  -H "Authorization: Bearer $TOKEN"
```

- [ ] Upload returns 200 with profile data
- [ ] Get returns profile (or 404 if none)
- [ ] Delete returns 200

### Face Service API
```bash
# Health check
curl http://localhost:8000/health

# Process photo
curl -X POST "http://localhost:8000/process-photo" \
  -F "file=@test_photo.jpg"
```

- [ ] Health returns `{"status":"healthy"}`
- [ ] Process-photo returns face detection results
- [ ] Response has faces array
- [ ] Each face has boundingBox, confidence, embeddingVector

## Error Handling

### Backend Errors
- [ ] Invalid file type shows error message
- [ ] File too large shows error message
- [ ] Unauthorized access returns 401
- [ ] Forbidden access returns 403
- [ ] Not found returns 404

### Worker Errors
- [ ] Failed jobs retry (check logs)
- [ ] After 3 failures, job moves to failed queue
- [ ] Worker doesn't crash on errors

### Face Service Errors
- [ ] Invalid file returns error response
- [ ] Service doesn't crash on bad input

## Performance Testing

### Upload Performance
- [ ] Single photo uploads in <5 seconds
- [ ] 10 photos upload in <30 seconds
- [ ] Progress updates smoothly
- [ ] UI doesn't freeze during upload

### Processing Performance
- [ ] Photo moves to PROCESSING within seconds
- [ ] Face detection completes in reasonable time (<30s per photo)
- [ ] Multiple photos process in parallel (if multiple workers)

### Storage Performance
- [ ] Preview generation is fast (<2s)
- [ ] Images load quickly in browser
- [ ] No significant disk I/O delay

## Security Testing

### Authentication
- [ ] Cannot access photo routes without token
- [ ] Cannot access profile routes without token
- [ ] Invalid token returns 401
- [ ] Expired token returns 401

### Authorization
- [ ] Photographer cannot access customer-only routes
- [ ] Customer cannot access photographer-only routes
- [ ] Cannot modify other user's data
- [ ] Cannot delete other user's photos

### File Upload Security
- [ ] Executable files rejected
- [ ] Scripts in filenames handled safely
- [ ] Path traversal attempts blocked
- [ ] File size limits enforced

## Logs Review

### Backend Logs (npm run dev)
- [ ] No error messages
- [ ] API requests logged
- [ ] File uploads logged
- [ ] Queue jobs logged

### Worker Logs (npm run dev:worker)
- [ ] Worker startup message
- [ ] Job processing messages
- [ ] Successful completions logged
- [ ] Face service calls logged
- [ ] Errors logged with stack traces

### Face Service Logs
- [ ] Startup message
- [ ] Model loading messages
- [ ] Request processing logged
- [ ] Face detection results logged
- [ ] No stack traces (unless actual error)

## Final Verification

### Complete Flow Test
1. [ ] Login as photographer
2. [ ] Create new event
3. [ ] Navigate to "Manage Photos"
4. [ ] Upload 3 photos with faces
5. [ ] Wait for processing to complete
6. [ ] Verify face counts display
7. [ ] Check database for face detections
8. [ ] Delete one photo
9. [ ] Logout

10. [ ] Login as customer
11. [ ] Navigate to "My Face Profile"
12. [ ] Upload valid selfie
13. [ ] Verify profile displays
14. [ ] Upload new selfie (replace)
15. [ ] Verify old one replaced
16. [ ] Delete profile
17. [ ] Logout

### All Services Running
- [ ] MySQL running
- [ ] Redis running
- [ ] Backend API running (npm run dev)
- [ ] Background worker running (npm run dev:worker)
- [ ] Face service running (uvicorn)
- [ ] Frontend running (npm run dev)

### Documentation Reviewed
- [ ] README.md reviewed
- [ ] SETUP_GUIDE.md reviewed
- [ ] PHASE_4_6_SETUP.md reviewed
- [ ] PHASE_4_6_IMPLEMENTATION.md reviewed
- [ ] face-service/README.md reviewed

---

## ✅ Sign-Off

- [ ] All backend tests passing
- [ ] All frontend tests passing
- [ ] All services healthy
- [ ] Database schema correct
- [ ] Files storing correctly
- [ ] Face detection working
- [ ] Customer profiles working
- [ ] No console errors
- [ ] No memory leaks observed
- [ ] Performance acceptable

**Phases 4-6 Status**: ✅ VERIFIED AND WORKING

**Signed off by**: _________________  
**Date**: _________________

---

## Troubleshooting Quick Reference

If something doesn't work, check:

1. **Photo upload fails**
   - Is backend running?
   - Check backend logs
   - Verify eventId exists
   - Check file size/type

2. **Processing stuck**
   - Is worker running?
   - Is Redis running?
   - Is face service running?
   - Check worker logs

3. **Face counting wrong**
   - Check face service logs
   - Verify InsightFace models downloaded
   - Try OpenCV fallback mode

4. **Selfie rejected**
   - Verify exactly 1 face in photo
   - Check face service response
   - Try better lighting/angle

5. **Files not found**
   - Check uploads/ directory exists
   - Verify file permissions
   - Check originalUrl in database

6. **Service won't start**
   - Check port not in use
   - Verify dependencies installed
   - Check .env configuration
   - Review error messages

---

**Use this checklist after setup to ensure everything works correctly!**
