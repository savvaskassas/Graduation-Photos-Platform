# Graduation Photos Platform - Complete Setup Guide

## Overview

This guide covers setting up all components of the graduation photos platform, including the new Phases 4-6 features (Photo Upload, Face Detection, and Customer Face Profile).

## Architecture

- **Frontend**: React + Vite + TypeScript
- **Backend**: Node.js + Express + TypeScript + Prisma + MySQL
- **Face Service**: Python + FastAPI + InsightFace
- **Queue System**: Bull + Redis
- **Storage**: Local filesystem (extensible to cloud)

## Prerequisites

- Node.js 18+ and npm
- MySQL 8.0+
- Redis 6.0+
- Python 3.11+
- Git

## Part 1: Database Setup

### 1. Install and Start MySQL

```bash
# Windows (already installed)
# Ensure MySQL service is running

# Verify MySQL is running
mysql --version
```

### 2. Create Database

```bash
mysql -u root -p

CREATE DATABASE graduation_photos;
EXIT;
```

### 3. Configure Database Connection

Update `server/.env`:
```env
DATABASE_URL="mysql://root:your_password@localhost:3306/graduation_photos"
```

## Part 2: Redis Setup (Required for Phases 4-6)

### Install Redis on Windows

**Option 1: Using WSL (Recommended)**
```bash
# Install WSL if not already installed
wsl --install

# In WSL terminal:
sudo apt-get update
sudo apt-get install redis-server
sudo service redis-server start

# Verify Redis is running
redis-cli ping
# Should return: PONG
```

**Option 2: Using Redis for Windows**
1. Download from: https://github.com/microsoftarchive/redis/releases
2. Install and start Redis service
3. Verify with `redis-cli ping`

### Configure Redis

Update `server/.env`:
```env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

## Part 3: Backend Setup

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Configure Environment

Create `server/.env` from `server/.env.example`:

```env
# Server
PORT=5000

# Database
DATABASE_URL="mysql://root:your_password@localhost:3306/graduation_photos"

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# Redis (for job queue)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Storage
STORAGE_TYPE=local
UPLOAD_DIR=uploads

# Face Detection Service
FACE_SERVICE_URL=http://localhost:8000

# File Upload Limits
MAX_FILE_SIZE=10485760
MAX_FILES_PER_UPLOAD=20
```

### 3. Run Database Migrations

```bash
cd server
npx prisma generate
npx prisma db push
```

### 4. Start the Server

```bash
# Terminal 1: Main API server
npm run dev

# Terminal 2: Background worker (for photo processing)
npm run dev:worker
```

The backend will run at `http://localhost:5000`

## Part 4: Python Face Service Setup

### 1. Create Virtual Environment

```bash
cd face-service

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate

# Linux/Mac:
source venv/bin/activate
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

**Note**: First run will download InsightFace models (~150MB). This may take a few minutes.

### 3. Start the Face Service

```bash
# Development mode with auto-reload
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Production mode
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

The face service will run at `http://localhost:8000`

Test the service:
```bash
curl http://localhost:8000/health
# Should return: {"status":"healthy"}
```

## Part 5: Frontend Setup

### 1. Install Dependencies

```bash
cd client
npm install
```

### 2. Configure Environment

Create `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Start the Frontend

```bash
npm run dev
```

The frontend will run at `http://localhost:5173`

## Part 6: Testing the Complete System

### 1. Create Accounts

1. Navigate to `http://localhost:5173/register`
2. Create a photographer account:
   - Full Name: John Photographer
   - Email: john@example.com
   - Password: your_password
   - Role: Photographer

3. Create a customer account:
   - Full Name: Jane Customer
   - Email: jane@example.com
   - Password: your_password
   - Role: Customer

### 2. Test Photographer Flow

1. Login as photographer
2. Create a new event:
   - Navigate to "Events" → "Create Event"
   - Fill in event details (university, department, date, location)
   - Submit

3. Upload photos:
   - Click on your event
   - Click "Manage Photos"
   - Drag and drop photos or click to browse
   - Upload photos (supports multiple files)
   - Wait for upload to complete

4. Monitor processing:
   - Photos will show "UPLOADED" status initially
   - Background worker picks up the job
   - Face service processes the photo
   - Status changes to "PROCESSING" → "PROCESSED"
   - Face count appears under each photo

### 3. Test Customer Flow

1. Login as customer
2. Upload selfie:
   - Navigate to "My Face Profile"
   - Upload a clear selfie (only one face should be visible)
   - System validates the photo has exactly one face
   - Face embedding is extracted and stored

3. View profile:
   - Your selfie is displayed
   - Confidence score is shown
   - Can delete and re-upload if needed

## Monitoring and Debugging

### Check Backend Logs

```bash
# In server directory
npm run dev
# Watch for errors in console
```

### Check Worker Logs

```bash
# In server directory
npm run dev:worker
# Watch for job processing logs
```

### Check Face Service Logs

```bash
# In face-service directory with venv activated
uvicorn app.main:app --reload
# Watch for processing requests
```

### Check Redis Queue

```bash
redis-cli

# List all queues
KEYS *

# Check queue length
LLEN bull:photo-processing:wait

# Monitor queue in real-time
MONITOR
```

### Check Database

```bash
# In server directory
npx prisma studio
# Opens GUI at http://localhost:5555
```

## Common Issues

### Issue: Redis connection failed

**Solution**: Ensure Redis is running
```bash
# WSL
sudo service redis-server start

# Windows
net start Redis
```

### Issue: Face service models not downloading

**Solution**: 
1. Check internet connection
2. Manually download models from InsightFace GitHub
3. Place in `~/.insightface/models/`

### Issue: Photos not processing

**Checklist**:
1. Is worker running? (`npm run dev:worker`)
2. Is Redis running? (`redis-cli ping`)
3. Is face service running? (`curl http://localhost:8000/health`)
4. Check worker logs for errors

### Issue: Files not found after upload

**Solution**: Check that `server/uploads/` directory exists and has write permissions

### Issue: CORS errors in frontend

**Solution**: Verify `VITE_API_URL` in `client/.env` matches backend URL

## Production Deployment

### Environment Variables to Change

1. **JWT_SECRET**: Use a strong random secret
2. **DATABASE_URL**: Use production database
3. **REDIS_PASSWORD**: Set a strong password
4. **STORAGE_TYPE**: Consider switching to cloud storage (S3, Azure Blob)
5. **FACE_SERVICE_URL**: Update to production face service URL

### Recommended Hosting

- **Frontend**: Vercel, Netlify, or Cloudflare Pages
- **Backend**: Railway, Render, or DigitalOcean App Platform
- **Face Service**: Railway, Render (with Docker), or dedicated VM
- **Database**: PlanetScale, AWS RDS, or managed MySQL
- **Redis**: Redis Cloud, AWS ElastiCache, or Upstash
- **Storage**: AWS S3, Azure Blob Storage, or Cloudflare R2

### Security Checklist

- [ ] Change all default passwords and secrets
- [ ] Enable HTTPS
- [ ] Configure CORS properly (don't use `*` in production)
- [ ] Set up rate limiting
- [ ] Enable Redis authentication
- [ ] Configure firewall rules
- [ ] Set up backup for database
- [ ] Monitor logs and set up alerts
- [ ] Implement file upload virus scanning
- [ ] Add image optimization and CDN

## Next Steps

After completing Phases 1-6, consider implementing:

- **Phase 7**: Face matching and photo search for customers
- **Phase 8**: Shopping cart and payment system
- **Phase 9**: Photo watermarking and download management
- **Phase 10**: Admin dashboard and analytics
- **Phase 11**: Event browsing and public galleries
- **Phase 12**: Mobile app

## Support

For issues or questions:
1. Check logs in backend, worker, and face service
2. Verify all services are running
3. Check database and Redis connections
4. Review this documentation

---

Last Updated: Phase 4-6 Implementation
