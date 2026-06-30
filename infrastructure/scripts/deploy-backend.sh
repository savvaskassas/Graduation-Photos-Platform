#!/bin/bash
set -e

# Configuration
SERVER_IP="$1"
SSH_KEY="$2"
PROJECT_DIR="/home/ubuntu/graduation-photos-backend"
HEALTH_CHECK_URL="http://${SERVER_IP}:5000/health"
MAX_HEALTH_CHECK_ATTEMPTS=30
HEALTH_CHECK_INTERVAL=2

if [ -z "$SERVER_IP" ] || [ -z "$SSH_KEY" ]; then
    echo "Usage: ./deploy-backend.sh <SERVER_IP> <SSH_KEY_PATH>"
    echo "Example: ./deploy-backend.sh 3.123.45.67 ~/.ssh/graduation-photos-key.pem"
    exit 1
fi

echo "🚀 Starting deployment to $SERVER_IP..."

# Validate SSH key exists
if [ ! -f "$SSH_KEY" ]; then
    echo "❌ Error: SSH key not found at $SSH_KEY"
    exit 1
fi

# Validate SSH key permissions
if [ "$(stat -c %a "$SSH_KEY" 2>/dev/null || stat -f %A "$SSH_KEY" 2>/dev/null)" != "400" ]; then
    echo "⚠️  Warning: SSH key permissions should be 400. Run: chmod 400 $SSH_KEY"
fi

# Build locally
echo "📦 Building backend locally..."
cd ../../server

# Validate package.json exists
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found in server directory"
    exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Note: We use tsx in production, so no build step needed
echo "✅ Using tsx for TypeScript execution (no build required)"

# Validate prisma directory exists
if [ ! -d "prisma" ]; then
    echo "⚠️  Warning: prisma/ directory not found - migrations may fail"
fi

# Create deployment package
echo "📦 Creating deployment package..."
tar -czf ../backend-deploy.tar.gz \
    --exclude=node_modules \
    --exclude=dist \
    --exclude=.env \
    --exclude=.git \
    * 2>/dev/null || tar -czf ../backend-deploy.tar.gz \
    --exclude=node_modules \
    --exclude=dist \
    --exclude=.env \
    *

cd ..

# Validate deployment package was created
if [ ! -f "backend-deploy.tar.gz" ]; then
    echo "❌ Error: Failed to create deployment package"
    exit 1
fi

echo "📦 Package size: $(du -h backend-deploy.tar.gz | cut -f1)"

# Upload to server
echo "📤 Uploading to server..."
scp -i "$SSH_KEY" -o StrictHostKeyChecking=no backend-deploy.tar.gz ubuntu@$SERVER_IP:/tmp/

# Deploy on server
echo "🔧 Deploying on server..."
ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no ubuntu@$SERVER_IP << 'ENDSSH'
set -e

cd /home/ubuntu/graduation-photos-backend

# Validate .env file exists
if [ ! -f ".env" ]; then
    echo "❌ Error: .env file not found at /home/ubuntu/graduation-photos-backend/.env"
    echo "Please create .env file before deploying."
    exit 1
fi

# Validate required environment variables
echo "🔍 Validating environment variables..."
required_vars=("DATABASE_URL" "JWT_SECRET" "AWS_REGION" "S3_BUCKET_ORIGINALS")
for var in "${required_vars[@]}"; do
    if ! grep -q "^${var}=" .env; then
        echo "❌ Error: Required environment variable $var not found in .env"
        exit 1
    fi
done

# Backup current deployment
if [ -d "src" ]; then
    echo "📦 Backing up current deployment..."
    backup_name="backup-$(date +%Y%m%d-%H%M%S).tar.gz"
    tar -czf "$backup_name" --exclude=node_modules src/ package.json prisma/ 2>/dev/null || true
    echo "✅ Backup created: $backup_name"
    
    # Keep only last 5 backups
    ls -t backup-*.tar.gz 2>/dev/null | tail -n +6 | xargs rm -f 2>/dev/null || true
fi

# Extract new deployment
echo "📦 Extracting new deployment..."
tar -xzf /tmp/backend-deploy.tar.gz
rm /tmp/backend-deploy.tar.gz

# Install dependencies (production only)
echo "📦 Installing dependencies..."
npm ci --omit=dev || npm install --production

# Run Prisma migrations
if [ -d "prisma" ]; then
    echo "🗄️  Running database migrations..."
    npx prisma generate
    npx prisma migrate deploy
else
    echo "⚠️  Skipping migrations - prisma/ directory not found"
fi

# Create logs directory
mkdir -p /home/ubuntu/graduation-photos-backend/logs

# Check if PM2 ecosystem config exists
if [ ! -f "ecosystem.config.js" ]; then
    echo "⚠️  Warning: ecosystem.config.js not found, using direct PM2 start"
    # Restart PM2 with direct command
    echo "🔄 Restarting application..."
    if pm2 list | grep -q "graduation-photos-backend"; then
        pm2 restart graduation-photos-backend
    else
        pm2 start 'npx tsx src/server.ts' --name graduation-photos-backend --time
        pm2 save
    fi
else
    # Restart PM2 with ecosystem config
    echo "🔄 Restarting application with ecosystem.config.js..."
    if pm2 list | grep -q "graduation-photos-backend"; then
        pm2 delete graduation-photos-backend
    fi
    pm2 start ecosystem.config.js
    pm2 save
fi

echo "✅ Deployment complete!"
pm2 status
ENDSSH

# Wait a moment for app to start
echo "⏳ Waiting for application to start..."
sleep 5

# Health check
echo "🏥 Performing health check..."
attempt=1
while [ $attempt -le $MAX_HEALTH_CHECK_ATTEMPTS ]; do
    echo "Attempt $attempt/$MAX_HEALTH_CHECK_ATTEMPTS: Checking $HEALTH_CHECK_URL"
    
    if curl -f -s -o /dev/null -w "%{http_code}" "$HEALTH_CHECK_URL" | grep -q "200"; then
        echo "✅ Health check passed! Application is running."
        echo "🎉 Deployment successful!"
        echo ""
        echo "📊 Check status: ssh -i $SSH_KEY ubuntu@$SERVER_IP 'pm2 status'"
        echo "📋 View logs: ssh -i $SSH_KEY ubuntu@$SERVER_IP 'pm2 logs'"
        echo "🌐 API endpoint: http://$SERVER_IP:5000/api"
        
        # Cleanup
        rm backend-deploy.tar.gz 2>/dev/null || true
        exit 0
    fi
    
    attempt=$((attempt + 1))
    sleep $HEALTH_CHECK_INTERVAL
done

# Health check failed
echo "❌ Health check failed after $MAX_HEALTH_CHECK_ATTEMPTS attempts"
echo "🔍 Checking application logs..."
ssh -i "$SSH_KEY" ubuntu@$SERVER_IP 'pm2 logs graduation-photos-backend --lines 50 --nostream'

echo ""
echo "⚠️  Deployment completed but application may not be healthy"
echo "🔧 Troubleshooting steps:"
echo "  1. Check logs: ssh -i $SSH_KEY ubuntu@$SERVER_IP 'pm2 logs'"
echo "  2. Check PM2 status: ssh -i $SSH_KEY ubuntu@$SERVER_IP 'pm2 status'"
echo "  3. Check .env file: ssh -i $SSH_KEY ubuntu@$SERVER_IP 'cat /home/ubuntu/graduation-photos-backend/.env'"
echo "  4. Rollback if needed: ssh -i $SSH_KEY ubuntu@$SERVER_IP 'cd /home/ubuntu/graduation-photos-backend && tar -xzf backup-*.tar.gz && pm2 restart graduation-photos-backend'"

# Cleanup
rm backend-deploy.tar.gz 2>/dev/null || true
exit 1
