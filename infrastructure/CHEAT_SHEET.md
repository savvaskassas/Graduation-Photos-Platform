# AWS Deployment Cheat Sheet

## Initial Setup (One-Time)

```bash
# 1. Generate SSH key
ssh-keygen -t rsa -b 4096 -f ~/.ssh/graduation-photos-key
chmod 400 ~/.ssh/graduation-photos-key

# 2. Configure AWS CLI
aws configure
# Enter: Access Key, Secret Key, Region: eu-central-1

# 3. Setup Terraform
cd infrastructure/terraform
cp terraform.tfvars.example terraform.tfvars
nano terraform.tfvars  # Edit with your values

# 4. Deploy infrastructure
terraform init
terraform plan
terraform apply  # Type 'yes' to confirm

# 5. Save outputs
terraform output -raw ec2_public_ip > ../../ec2-ip.txt
terraform output -raw rds_endpoint > ../../rds-endpoint.txt
terraform output -raw cloudfront_domain > ../../cloudfront-domain.txt
```

## Deploy Backend Application

```bash
cd infrastructure/scripts
chmod +x deploy-backend.sh
./deploy-backend.sh $(cat ../../ec2-ip.txt) ~/.ssh/graduation-photos-key
```

## Common Commands

```bash
# SSH to server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt)

# Check PM2 status
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt) 'pm2 status'

# View logs
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt) 'pm2 logs'

# Restart app
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt) 'pm2 restart graduation-photos-backend'

# Test API
curl http://$(cat ec2-ip.txt):5000/api/health

# Check S3 buckets
aws s3 ls s3://graduation-photos-originals-production/
aws s3 ls s3://graduation-photos-previews-production/
aws s3 ls s3://graduation-photos-watermarks-production/

# Connect to database (from EC2)
mysql -h $(terraform output -raw rds_address) -u admin -p graduation_photos
```

## Terraform Commands

```bash
cd infrastructure/terraform

# Show current state
terraform show

# List resources
terraform state list

# Get specific output
terraform output ec2_public_ip

# Refresh state
terraform refresh

# Plan changes
terraform plan

# Apply changes
terraform apply

# Destroy everything
terraform destroy
```

## Update Environment Variables

```bash
# SSH to server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt)

# Edit .env
nano /home/ubuntu/app/.env

# Restart app
pm2 restart graduation-photos-backend

# Exit
exit
```

## Setup Nginx (Optional)

```bash
# SSH to server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt)

# Install Nginx
sudo apt-get update
sudo apt-get install -y nginx

# Create config (see NGINX_CONFIG.md for content)
sudo nano /etc/nginx/sites-available/graduation-photos

# Enable site
sudo ln -s /etc/nginx/sites-available/graduation-photos /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default

# Test and restart
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx
```

## Setup SSL (Optional)

```bash
# SSH to server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt)

# Install Certbot
sudo apt-get install -y certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d api.yourdomain.com

# Test renewal
sudo certbot renew --dry-run
```

## Monitoring

```bash
# Check EC2 instance
aws ec2 describe-instances --instance-ids $(terraform output -raw ec2_instance_id)

# Check RDS status
aws rds describe-db-instances --db-instance-identifier graduation-photos-mysql

# Check CloudFront distribution
aws cloudfront get-distribution --id $(terraform output -raw cloudfront_distribution_id)

# View CloudWatch logs
aws logs tail /aws/rds/instance/graduation-photos-mysql/error --follow
```

## Cost Monitoring

```bash
# Current month costs
aws ce get-cost-and-usage \
    --time-period Start=$(date +%Y-%m-01),End=$(date +%Y-%m-%d) \
    --granularity MONTHLY \
    --metrics BlendedCost

# By service
aws ce get-cost-and-usage \
    --time-period Start=$(date +%Y-%m-01),End=$(date +%Y-%m-%d) \
    --granularity MONTHLY \
    --metrics BlendedCost \
    --group-by Type=DIMENSION,Key=SERVICE
```

## Backup Database

```bash
# SSH to server
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt)

# Create backup
mysqldump -h $(cat rds-endpoint.txt | cut -d: -f1) \
    -u admin -p graduation_photos > backup-$(date +%Y%m%d).sql

# Download backup
exit
scp -i ~/.ssh/graduation-photos-key \
    ubuntu@$(cat ec2-ip.txt):~/backup-*.sql \
    ./backups/
```

## Troubleshooting

```bash
# Check if EC2 is running
aws ec2 describe-instance-status --instance-ids $(terraform output -raw ec2_instance_id)

# Check security groups
aws ec2 describe-security-groups --group-ids $(terraform output -raw ec2_security_group_id)

# Check IAM role
aws iam get-role --role-name graduation-photos-ec2-role

# Check S3 bucket policy
aws s3api get-bucket-policy --bucket graduation-photos-originals-production

# Test database connection from EC2
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt) \
    'mysql -h $(cat rds-endpoint.txt | cut -d: -f1) -u admin -p -e "SELECT 1"'
```

## Emergency Procedures

```bash
# Stop application
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt) 'pm2 stop graduation-photos-backend'

# Start application
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt) 'pm2 start graduation-photos-backend'

# Restart EC2 instance
aws ec2 reboot-instances --instance-ids $(terraform output -raw ec2_instance_id)

# Create RDS snapshot
aws rds create-db-snapshot \
    --db-instance-identifier graduation-photos-mysql \
    --db-snapshot-identifier graduation-photos-snapshot-$(date +%Y%m%d-%H%M%S)

# Rollback deployment
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(cat ec2-ip.txt) << 'EOF'
cd /home/ubuntu/app
# Find latest backup
BACKUP=$(ls -t backup-*.tar.gz | head -1)
tar -xzf $BACKUP
pm2 restart graduation-photos-backend
EOF
```

## Cleanup

```bash
# Destroy all infrastructure
cd infrastructure/terraform
terraform destroy  # Type 'yes' to confirm

# Delete S3 buckets manually if needed
aws s3 rm s3://graduation-photos-originals-production --recursive
aws s3 rb s3://graduation-photos-originals-production
aws s3 rm s3://graduation-photos-previews-production --recursive
aws s3 rb s3://graduation-photos-previews-production
aws s3 rm s3://graduation-photos-watermarks-production --recursive
aws s3 rb s3://graduation-photos-watermarks-production
```

## Quick Links

- AWS Console: https://console.aws.amazon.com/
- EC2 Dashboard: https://eu-central-1.console.aws.amazon.com/ec2/
- RDS Dashboard: https://eu-central-1.console.aws.amazon.com/rds/
- S3 Dashboard: https://s3.console.aws.amazon.com/s3/
- CloudFront Dashboard: https://console.aws.amazon.com/cloudfront/
- IAM Dashboard: https://console.aws.amazon.com/iam/

## Environment Variables Reference

```bash
PORT=5000
NODE_ENV=production
DATABASE_URL="mysql://admin:PASSWORD@RDS_ENDPOINT:3306/graduation_photos"
JWT_SECRET="your-jwt-secret"
JWT_EXPIRES_IN=7d
AWS_REGION=eu-central-1
S3_BUCKET_ORIGINALS=graduation-photos-originals-production
S3_BUCKET_PREVIEWS=graduation-photos-previews-production
S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production
CLOUDFRONT_DOMAIN=d1234567890abc.cloudfront.net
CLIENT_URL=https://yourdomain.com
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
```
