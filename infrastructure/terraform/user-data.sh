#!/bin/bash
set -e

# Update system
apt-get update
apt-get upgrade -y

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# Install PM2 globally
npm install -g pm2

# Install Git
apt-get install -y git

# Install build essentials
apt-get install -y build-essential

# Create app directory
mkdir -p /home/ubuntu/app
chown ubuntu:ubuntu /home/ubuntu/app

# Create .env file
cat > /home/ubuntu/app/.env << 'EOF'
PORT=5000
NODE_ENV=production

DATABASE_URL="mysql://${db_username}:${db_password}@${db_host}:3306/${db_name}"

JWT_SECRET=${jwt_secret}
JWT_EXPIRES_IN=7d

# AWS Configuration - Credentials NOT needed, EC2 uses IAM role
AWS_REGION=${aws_region}
S3_BUCKET_ORIGINALS=${s3_bucket_originals}
S3_BUCKET_PREVIEWS=${s3_bucket_previews}
S3_BUCKET_WATERMARKS=${s3_bucket_watermarks}
S3_BUCKET_SELFIES=${s3_bucket_selfies}

# CloudFront Configuration
CLOUDFRONT_DOMAIN=${cloudfront_domain}
CLOUDFRONT_KEY_PAIR_ID=${cloudfront_key_pair_id}
CLOUDFRONT_PRIVATE_KEY_PATH=/home/ubuntu/app/cloudfront-private-key.pem

# Signed URL Configuration
SIGNED_URL_EXPIRATION=3600

# Upload Configuration
UPLOAD_MAX_SIZE=52428800

CLIENT_URL=http://localhost:5173
EOF

chown ubuntu:ubuntu /home/ubuntu/app/.env
chmod 600 /home/ubuntu/app/.env

# Create placeholder for CloudFront private key
cat > /home/ubuntu/app/cloudfront-private-key.pem << 'EOF'
# REPLACE THIS WITH YOUR ACTUAL CLOUDFRONT PRIVATE KEY
# Generate with: openssl genrsa -out private_key.pem 2048
# Then upload the corresponding public key to CloudFront via Terraform
EOF

chown ubuntu:ubuntu /home/ubuntu/app/cloudfront-private-key.pem
chmod 600 /home/ubuntu/app/cloudfront-private-key.pem

# Setup PM2 to start on boot
env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu
systemctl enable pm2-ubuntu

echo "Server setup complete. Ready for application deployment."
echo "IMPORTANT: Upload your CloudFront private key to /home/ubuntu/app/cloudfront-private-key.pem"
