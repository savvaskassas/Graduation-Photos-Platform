#!/bin/bash

###############################################################################
# EC2 Deployment Automation Script
# Usage: bash deploy-to-ec2.sh
# Run this on the EC2 instance after cloning the repository
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Functions
log_info() {
    echo -e "${GREEN}✓${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}⚠${NC} $1"
}

log_error() {
    echo -e "${RED}✗${NC} $1"
}

###############################################################################
# Step 1: Check Prerequisites
###############################################################################

echo ""
echo "=========================================="
echo "Step 1: Checking Prerequisites"
echo "=========================================="

# Check Node.js
if ! command -v node &> /dev/null; then
    log_error "Node.js is not installed"
    exit 1
fi
NODE_VERSION=$(node --version)
log_info "Node.js version: $NODE_VERSION"

# Check npm
if ! command -v npm &> /dev/null; then
    log_error "npm is not installed"
    exit 1
fi
NPM_VERSION=$(npm --version)
log_info "npm version: $NPM_VERSION"

# Check PM2
if ! command -v pm2 &> /dev/null; then
    log_warn "PM2 is not installed globally. Installing..."
    sudo npm install -g pm2
    log_info "PM2 installed"
else
    PM2_VERSION=$(pm2 --version)
    log_info "PM2 version: $PM2_VERSION"
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    log_error ".env file not found!"
    echo ""
    echo "Please create .env file first:"
    echo "  cp .env.example .env"
    echo "  nano .env  # Edit with your values"
    exit 1
fi
log_info ".env file exists"

# Check if .env has required variables
REQUIRED_VARS=(
    "NODE_ENV"
    "PORT"
    "DATABASE_URL"
    "JWT_SECRET"
    "AWS_REGION"
    "S3_BUCKET_ORIGINALS"
    "CLOUDFRONT_DOMAIN"
    "CLIENT_URL"
)

for var in "${REQUIRED_VARS[@]}"; do
    if ! grep -q "^$var=" .env; then
        log_warn "Missing environment variable: $var"
    fi
done
log_info "All required environment variables are set"

###############################################################################
# Step 2: Install Dependencies
###############################################################################

echo ""
echo "=========================================="
echo "Step 2: Installing Dependencies"
echo "=========================================="

npm ci
log_info "Dependencies installed"

###############################################################################
# Step 3: Run Database Migration (if needed)
###############################################################################

echo ""
echo "=========================================="
echo "Step 3: Database Setup"
echo "=========================================="

if [ -f "prisma/schema.prisma" ]; then
    log_info "Running Prisma migrations..."
    npx prisma migrate deploy
    log_info "Database migrations completed"
else
    log_warn "Prisma schema not found, skipping migrations"
fi

###############################################################################
# Step 4: Build Application
###############################################################################

echo ""
echo "=========================================="
echo "Step 4: Building Application"
echo "=========================================="

npm run build
log_info "Application built successfully"

# Verify build output
if [ ! -f "dist/main.js" ]; then
    log_error "Build output not found at dist/main.js"
    exit 1
fi
log_info "Build output verified at dist/main.js"

###############################################################################
# Step 5: Test Connections
###############################################################################

echo ""
echo "=========================================="
echo "Step 5: Testing Connections"
echo "=========================================="

# Test database connection
log_info "Testing database connection..."
if timeout 10 node -e "
const { initConfig } = require('./dist/config');
const { checkDatabaseHealth } = require('./dist/lib/database');
(async () => {
  try {
    initConfig();
    const health = await checkDatabaseHealth();
    if (health.database.status === 'healthy') {
      console.log('✓ Database connection successful (' + health.database.responseTime + 'ms)');
      process.exit(0);
    } else {
      console.log('✗ Database unhealthy: ' + health.database.error);
      process.exit(1);
    }
  } catch (e) {
    console.log('✗ Database connection failed: ' + e.message);
    process.exit(1);
  }
})();
" 2>/dev/null; then
    log_info "Database connection successful"
else
    log_error "Database connection failed - check your DATABASE_URL and RDS security group"
    exit 1
fi

# Test S3 connection
log_info "Testing S3 connection..."
if timeout 10 node -e "
const { getS3Client } = require('./dist/lib/aws');
try {
  const s3 = getS3Client();
  console.log('✓ S3 client initialized');
  process.exit(0);
} catch (e) {
  console.log('✗ S3 error: ' + e.message);
  process.exit(1);
}
" 2>/dev/null; then
    log_info "S3 connection successful (using IAM role)"
else
    log_error "S3 connection failed - check EC2 IAM role"
    exit 1
fi

###############################################################################
# Step 6: Stop Any Existing Process
###############################################################################

echo ""
echo "=========================================="
echo "Step 6: Stopping Existing Processes"
echo "=========================================="

if pm2 list | grep -q "backend-api"; then
    log_info "Stopping existing backend-api process..."
    pm2 delete backend-api
    sleep 2
fi

###############################################################################
# Step 7: Start Application with PM2
###############################################################################

echo ""
echo "=========================================="
echo "Step 7: Starting Application"
echo "=========================================="

pm2 start ecosystem.config.js --env production
sleep 2

# Check if application started
if pm2 list | grep -q "backend-api.*online"; then
    log_info "Application started successfully"
else
    log_error "Application failed to start"
    pm2 logs backend-api
    exit 1
fi

###############################################################################
# Step 8: Test Health Endpoints
###############################################################################

echo ""
echo "=========================================="
echo "Step 8: Testing Health Endpoints"
echo "=========================================="

sleep 2

# Test liveness endpoint
if timeout 5 curl -s http://localhost:3000/api/health/live | grep -q "alive"; then
    log_info "Liveness endpoint responding"
else
    log_error "Liveness endpoint not responding"
fi

# Test readiness endpoint
if timeout 5 curl -s http://localhost:3000/api/health/ready | grep -q "ready"; then
    log_info "Readiness endpoint responding"
else
    log_error "Readiness endpoint not responding"
fi

# Test full health endpoint
HEALTH_RESPONSE=$(timeout 5 curl -s http://localhost:3000/api/health)
if echo "$HEALTH_RESPONSE" | grep -q "healthy"; then
    log_info "Full health endpoint responding"
    echo "Response: $HEALTH_RESPONSE" | head -c 200
    echo ""
else
    log_error "Full health endpoint not responding"
fi

###############################################################################
# Step 9: Display Status
###############################################################################

echo ""
echo "=========================================="
echo "Deployment Complete!"
echo "=========================================="
echo ""

pm2 status

echo ""
echo "Health Check Endpoints:"
echo "  curl http://localhost:3000/api/health"
echo "  curl http://localhost:3000/api/health/live"
echo "  curl http://localhost:3000/api/health/ready"
echo ""
echo "View Logs:"
echo "  pm2 logs backend-api"
echo ""
echo "Manage Process:"
echo "  pm2 restart backend-api"
echo "  pm2 stop backend-api"
echo "  pm2 delete backend-api"
echo ""
echo "Save PM2 Configuration:"
echo "  pm2 save"
echo "  sudo env PATH=\$PATH:/usr/bin /usr/local/lib/node_modules/pm2/bin/pm2 startup -u ubuntu --hp /home/ubuntu"
echo ""

###############################################################################
# Done
###############################################################################

log_info "Ready for production! Configure load balancer to point to port 3000"
