# AWS Deployment Guide - Step by Step

## Prerequisites

1. **AWS Account** with appropriate permissions
2. **AWS CLI** installed and configured
3. **Terraform** v1.0+ installed
4. **SSH key pair** generated
5. **Node.js** v18+ installed locally

---

## Step 1: Generate SSH Key Pair

```bash
# Generate SSH key pair
ssh-keygen -t rsa -b 4096 -f ~/.ssh/graduation-photos-key -C "graduation-photos-deploy"

# Set correct permissions
chmod 400 ~/.ssh/graduation-photos-key

# Get public key content
cat ~/.ssh/graduation-photos-key.pub
```

Copy the public key output for the next step.

---

## Step 2: Configure Terraform Variables

```bash
cd infrastructure/terraform

# Copy example file
cp terraform.tfvars.example terraform.tfvars

# Edit with your values
nano terraform.tfvars
```

**terraform.tfvars content:**
```hcl
aws_region        = "eu-central-1"
project_name      = "graduation-photos"
environment       = "production"
ec2_instance_type = "t3.small"
db_instance_class = "db.t3.micro"
db_name           = "graduation_photos"
db_username       = "admin"
db_password       = "YourStrongPassword123!@#"
jwt_secret        = "your-random-jwt-secret-min-32-characters-long"
ssh_public_key    = "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQC... (paste your public key)"
```

**Generate strong secrets:**
```bash
# Generate JWT secret
openssl rand -base64 32

# Generate DB password
openssl rand -base64 24
```

---

## Step 3: Configure AWS CLI

```bash
# Configure AWS credentials
aws configure

# Enter:
# AWS Access Key ID: YOUR_ACCESS_KEY
# AWS Secret Access Key: YOUR_SECRET_KEY
# Default region: eu-central-1
# Default output format: json

# Verify configuration
aws sts get-caller-identity
```

---

## Step 4: Initialize Terraform

```bash
cd infrastructure/terraform

# Initialize Terraform
terraform init

# Validate configuration
terraform validate

# Preview changes
terraform plan
```

---

## Step 5: Deploy Infrastructure

```bash
# Apply Terraform configuration
terraform apply

# Review the plan and type 'yes' to confirm
```

**This will create:**
- VPC with public and private subnets
- EC2 instance (Ubuntu 22.04)
- RDS MySQL database
- 3 S3 buckets (originals, previews, watermarks)
- CloudFront distribution
- Security groups
- IAM roles and policies
- Elastic IP

**Deployment time:** ~10-15 minutes

---

## Step 6: Save Terraform Outputs

```bash
# Get all outputs
terraform output

# Save specific outputs
terraform output -raw ec2_public_ip > ../../ec2-ip.txt
terraform output -raw rds_endpoint > ../../rds-endpoint.txt
terraform output -raw cloudfront_domain > ../../cloudfront-domain.txt

# Display SSH command
terraform output ssh_command
```

---

## Step 7: Verify EC2 Instance

```bash
# Get EC2 IP
EC2_IP=$(terraform output -raw ec2_public_ip)

# Wait for instance to be ready (2-3 minutes)
sleep 180

# SSH into instance
ssh -i ~/.ssh/graduation-photos-key ubuntu@$EC2_IP

# Check Node.js installation
node --version

# Check PM2 installation
pm2 --version

# Check .env file
cat /home/ubuntu/app/.env

# Exit SSH
exit
```

---

## Step 8: Prepare Backend for Deployment

```bash
cd ../../server

# Update package.json with build script (if not present)
# Ensure you have:
# "scripts": {
#   "build": "tsc",
#   "start": "node dist/server.js"
# }

# Test build locally
npm install
npm run build

# Verify dist/ folder exists
ls -la dist/
```

---

## Step 9: Copy PM2 Config to Server

```bash
# Get EC2 IP
EC2_IP=$(cat ../ec2-ip.txt)

# Copy PM2 ecosystem config
scp -i ~/.ssh/graduation-photos-key \
    ../infrastructure/pm2/ecosystem.config.js \
    ubuntu@$EC2_IP:/home/ubuntu/app/
```

---

## Step 10: Deploy Backend Application

```bash
cd ../infrastructure/scripts

# Make deploy script executable
chmod +x deploy-backend.sh

# Run deployment
./deploy-backend.sh $(cat ../../ec2-ip.txt) ~/.ssh/graduation-photos-key
```

**The script will:**
1. Build backend locally
2. Create deployment package
3. Upload to EC2
4. Install dependencies
5. Run Prisma migrations
6. Start application with PM2

---

## Step 11: Verify Deployment

```bash
# SSH into server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ../../ec2-ip.txt)

# Check PM2 status
pm2 status

# Check logs
pm2 logs graduation-photos-backend --lines 50

# Test API endpoint
curl http://localhost:5000/api/health

# Exit SSH
exit

# Test from your machine
curl http://$(cat ../../ec2-ip.txt):5000/api/health
```

---

## Step 12: Update Backend Environment Variables

```bash
# SSH into server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ../../ec2-ip.txt)

# Edit .env file
nano /home/ubuntu/app/.env

# Update CLIENT_URL with your frontend domain
# CLIENT_URL=https://yourdomain.com

# Add Stripe keys when ready
# STRIPE_SECRET_KEY=sk_live_xxxxx
# STRIPE_WEBHOOK_SECRET=whsec_xxxxx

# Restart PM2
pm2 restart graduation-photos-backend

# Exit
exit
```

---

## Step 13: Test S3 Upload

```bash
# SSH into server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ../../ec2-ip.txt)

# Test S3 access with AWS CLI
aws s3 ls s3://graduation-photos-originals-production/

# Should list bucket contents (empty initially)

# Exit
exit
```

---

## Step 14: Configure Domain (Optional)

### Option A: Use Elastic IP directly
```
API Endpoint: http://YOUR_EC2_IP:5000/api
```

### Option B: Configure custom domain
1. Go to Route 53 in AWS Console
2. Create hosted zone for your domain
3. Create A record pointing to Elastic IP
4. Update security group to allow traffic from your domain
5. Install and configure Nginx as reverse proxy
6. Setup SSL with Let's Encrypt

---

## Step 15: Setup Nginx Reverse Proxy (Recommended)

```bash
# SSH into server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ../../ec2-ip.txt)

# Install Nginx
sudo apt-get update
sudo apt-get install -y nginx

# Create Nginx config
sudo nano /etc/nginx/sites-available/graduation-photos

# Add configuration (see NGINX_CONFIG.md)

# Enable site
sudo ln -s /etc/nginx/sites-available/graduation-photos /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
sudo systemctl enable nginx

# Exit
exit
```

---

## Step 16: Setup SSL with Certbot (Production)

```bash
# SSH into server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ../../ec2-ip.txt)

# Install Certbot
sudo apt-get install -y certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d api.yourdomain.com

# Test auto-renewal
sudo certbot renew --dry-run

# Exit
exit
```

---

## Monitoring and Maintenance

### Check Application Status
```bash
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ../../ec2-ip.txt)
pm2 status
pm2 logs
```

### Check Database
```bash
# Connect to RDS from EC2
mysql -h $(cat ../../rds-endpoint.txt | cut -d: -f1) -u admin -p graduation_photos
```

### Check S3 Buckets
```bash
aws s3 ls s3://graduation-photos-originals-production/ --recursive
aws s3 ls s3://graduation-photos-previews-production/ --recursive
aws s3 ls s3://graduation-photos-watermarks-production/ --recursive
```

### Monitor Costs
```bash
# Check current month costs
aws ce get-cost-and-usage \
    --time-period Start=2024-01-01,End=2024-01-31 \
    --granularity MONTHLY \
    --metrics BlendedCost
```

---

## Estimated Monthly Costs (EU-Central-1)

| Service | Configuration | Estimated Cost |
|---------|--------------|----------------|
| EC2 t3.small | 24/7 running | ~$15/month |
| RDS db.t3.micro | 24/7 running | ~$15/month |
| S3 Storage | 100GB | ~$2.50/month |
| CloudFront | 100GB transfer | ~$8.50/month |
| Data Transfer | 100GB out | ~$9/month |
| **Total** | | **~$50/month** |

---

## Troubleshooting

### Cannot SSH to EC2
```bash
# Check security group allows your IP
aws ec2 describe-security-groups --group-ids sg-xxxxx

# Check instance is running
aws ec2 describe-instances --instance-ids i-xxxxx
```

### Backend not starting
```bash
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ../../ec2-ip.txt)
pm2 logs graduation-photos-backend
cat /home/ubuntu/logs/pm2-error.log
```

### Database connection failed
```bash
# Check RDS is available
aws rds describe-db-instances --db-instance-identifier graduation-photos-mysql

# Test connection from EC2
mysql -h RDS_ENDPOINT -u admin -p
```

### S3 access denied
```bash
# Check IAM role attached to EC2
aws ec2 describe-instances --instance-ids i-xxxxx --query 'Reservations[0].Instances[0].IamInstanceProfile'

# Check IAM role policies
aws iam list-attached-role-policies --role-name graduation-photos-ec2-role
```

---

## Cleanup (Destroy Infrastructure)

```bash
cd infrastructure/terraform

# Destroy all resources
terraform destroy

# Type 'yes' to confirm
```

**Warning:** This will delete all resources including databases and S3 buckets. Make backups first!

---

## Next Steps

1. ✅ Deploy frontend to S3 + CloudFront or Vercel
2. ✅ Configure custom domain with Route 53
3. ✅ Setup SSL certificates
4. ✅ Configure Stripe webhooks
5. ✅ Setup CloudWatch alarms
6. ✅ Configure automated backups
7. ✅ Setup CI/CD pipeline with GitHub Actions
8. ✅ Configure monitoring with CloudWatch or Datadog

---

## Support

For issues or questions:
1. Check CloudWatch logs
2. Review PM2 logs on EC2
3. Check RDS logs in AWS Console
4. Review Terraform state: `terraform show`
