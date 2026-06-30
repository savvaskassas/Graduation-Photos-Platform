# AWS Infrastructure for Graduation Photos Platform

Complete production-ready AWS infrastructure setup for the Graduation Photos Platform using Terraform.

## 📋 Overview

This infrastructure setup provides:

- **EC2 t3.small** instance running Ubuntu 22.04 with Node.js and PM2
- **RDS MySQL db.t3.micro** in private subnet with automated backups
- **3 S3 buckets** for originals, previews, and watermarked images
- **CloudFront CDN** for fast image delivery
- **VPC** with public and private subnets
- **Security Groups** with least privilege access
- **IAM Roles** for secure AWS service access
- **Elastic IP** for stable backend endpoint

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Internet                             │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
         ┌───────────────┐
         │  CloudFront   │ (CDN for images)
         │  Distribution │
         └───────┬───────┘
                 │
    ┏━━━━━━━━━━━┻━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
    ┃           VPC (eu-central-1)                   ┃
    ┃                                                 ┃
    ┃  ┌─────────────────┐      ┌─────────────────┐ ┃
    ┃  │  Public Subnet  │      │ Private Subnet  │ ┃
    ┃  │                 │      │                 │ ┃
    ┃  │  ┌──────────┐   │      │  ┌──────────┐  │ ┃
    ┃  │  │   EC2    │   │      │  │   RDS    │  │ ┃
    ┃  │  │ Backend  │───┼──────┼─▶│  MySQL   │  │ ┃
    ┃  │  │ Node.js  │   │      │  └──────────┘  │ ┃
    ┃  │  │   PM2    │   │      │                 │ ┃
    ┃  │  └────┬─────┘   │      └─────────────────┘ ┃
    ┃  │       │         │                          ┃
    ┃  └───────┼─────────┘                          ┃
    ┃          │                                     ┃
    ┗━━━━━━━━━━┿━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
               │
               ▼
       ┌───────────────┐
       │  S3 Buckets   │
       │  - originals  │
       │  - previews   │
       │  - watermarks │
       └───────────────┘
```

## 📁 Directory Structure

```
infrastructure/
├── terraform/
│   ├── main.tf                    # Main Terraform configuration
│   ├── variables.tf               # Variable definitions
│   ├── outputs.tf                 # Output values
│   ├── user-data.sh              # EC2 initialization script
│   ├── terraform.tfvars.example  # Example variables file
│   └── terraform.tfvars          # Your actual variables (gitignored)
├── scripts/
│   └── deploy-backend.sh         # Backend deployment script
├── pm2/
│   └── ecosystem.config.js       # PM2 configuration
├── config/
│   └── .env.production.example   # Production environment template
├── iam/
│   └── ec2-s3-policy.json        # IAM policy document
└── docs/
    ├── DEPLOYMENT_GUIDE.md       # Step-by-step deployment guide
    ├── SECURITY_GROUPS.md        # Security configuration details
    ├── NGINX_CONFIG.md           # Nginx reverse proxy setup
    └── AWS_CLI_COMMANDS.md       # Alternative AWS CLI approach
```

## 🚀 Quick Start

### 1. Prerequisites

- AWS Account with admin access
- AWS CLI installed and configured
- Terraform v1.0+ installed
- SSH key pair generated
- Node.js v18+ installed locally

### 2. Generate SSH Key

```bash
ssh-keygen -t rsa -b 4096 -f ~/.ssh/graduation-photos-key
chmod 400 ~/.ssh/graduation-photos-key
```

### 3. Configure Variables

```bash
cd infrastructure/terraform
cp terraform.tfvars.example terraform.tfvars
nano terraform.tfvars
```

Update with your values:
- `db_password`: Strong database password
- `jwt_secret`: Random JWT secret (32+ characters)
- `ssh_public_key`: Your SSH public key content

### 4. Deploy Infrastructure

```bash
# Initialize Terraform
terraform init

# Preview changes
terraform plan

# Deploy
terraform apply
```

### 5. Deploy Backend Application

```bash
cd ../scripts
chmod +x deploy-backend.sh
./deploy-backend.sh $(terraform output -raw ec2_public_ip) ~/.ssh/graduation-photos-key
```

## 📖 Detailed Documentation

- **[DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md)** - Complete step-by-step deployment instructions
- **[SECURITY_GROUPS.md](docs/SECURITY_GROUPS.md)** - Security configuration and best practices
- **[NGINX_CONFIG.md](docs/NGINX_CONFIG.md)** - Nginx reverse proxy setup with SSL
- **[AWS_CLI_COMMANDS.md](docs/AWS_CLI_COMMANDS.md)** - Alternative deployment using AWS CLI

## 💰 Estimated Costs (EU-Central-1)

| Service | Configuration | Monthly Cost |
|---------|--------------|--------------|
| EC2 t3.small | 24/7 | ~$15 |
| RDS db.t3.micro | 24/7 | ~$15 |
| S3 Storage | 100GB | ~$2.50 |
| CloudFront | 100GB transfer | ~$8.50 |
| Data Transfer | 100GB out | ~$9 |
| **Total** | | **~$50/month** |

## 🔒 Security Features

- ✅ RDS in private subnet (not internet-accessible)
- ✅ S3 buckets with public access blocked
- ✅ IAM roles with least privilege
- ✅ Security groups with minimal ports open
- ✅ Encrypted EBS volumes
- ✅ Encrypted RDS storage
- ✅ S3 versioning for originals
- ✅ CloudFront with OAI for S3 access
- ✅ Automated RDS backups (7-day retention)

## 📊 Terraform Outputs

After deployment, Terraform provides:

```bash
terraform output ec2_public_ip        # EC2 public IP address
terraform output rds_endpoint         # RDS MySQL endpoint
terraform output s3_bucket_originals  # S3 bucket for originals
terraform output s3_bucket_previews   # S3 bucket for previews
terraform output s3_bucket_watermarks # S3 bucket for watermarks
terraform output cloudfront_domain    # CloudFront distribution domain
terraform output ssh_command          # SSH command to connect
```

## 🔧 Management Commands

### SSH to EC2
```bash
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(terraform output -raw ec2_public_ip)
```

### Check Application Status
```bash
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(terraform output -raw ec2_public_ip) 'pm2 status'
```

### View Logs
```bash
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(terraform output -raw ec2_public_ip) 'pm2 logs'
```

### Restart Application
```bash
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(terraform output -raw ec2_public_ip) 'pm2 restart graduation-photos-backend'
```

### Connect to Database
```bash
# From EC2 instance
mysql -h $(terraform output -raw rds_address) -u admin -p graduation_photos
```

## 🔄 Deployment Workflow

1. **Initial Setup** (one-time)
   - Configure AWS credentials
   - Generate SSH keys
   - Set Terraform variables
   - Run `terraform apply`

2. **Application Deployment** (repeatable)
   - Build backend locally
   - Run deployment script
   - Script handles upload, migration, and PM2 restart

3. **Updates**
   - Modify code
   - Run deployment script again
   - Zero-downtime deployment with PM2

## 🧹 Cleanup

To destroy all infrastructure:

```bash
cd infrastructure/terraform
terraform destroy
```

**Warning:** This deletes everything including databases and S3 data. Backup first!

## 🐛 Troubleshooting

### Cannot SSH to EC2
- Check security group allows your IP
- Verify SSH key permissions: `chmod 400 ~/.ssh/graduation-photos-key`
- Wait 2-3 minutes after instance creation

### Backend Not Starting
```bash
ssh -i ~/.ssh/graduation-photos-key ubuntu@$(terraform output -raw ec2_public_ip)
pm2 logs graduation-photos-backend
cat /home/ubuntu/logs/pm2-error.log
```

### Database Connection Failed
- Verify RDS is in "available" state
- Check security group allows EC2 to RDS on port 3306
- Verify DATABASE_URL in .env file

### S3 Access Denied
- Check IAM role is attached to EC2
- Verify IAM policy includes S3 bucket ARNs
- Check bucket names match in .env file

## 📚 Additional Resources

- [Terraform AWS Provider Docs](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)
- [AWS EC2 Documentation](https://docs.aws.amazon.com/ec2/)
- [AWS RDS Documentation](https://docs.aws.amazon.com/rds/)
- [AWS S3 Documentation](https://docs.aws.amazon.com/s3/)
- [PM2 Documentation](https://pm2.keymetrics.io/docs/)

## 🤝 Support

For issues:
1. Check [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) troubleshooting section
2. Review CloudWatch logs in AWS Console
3. Check PM2 logs on EC2 instance
4. Verify Terraform state: `terraform show`

## 📝 Next Steps

After infrastructure is deployed:

1. ✅ Setup custom domain with Route 53
2. ✅ Configure SSL with Let's Encrypt
3. ✅ Setup Nginx reverse proxy
4. ✅ Configure Stripe webhooks
5. ✅ Deploy frontend application
6. ✅ Setup CloudWatch alarms
7. ✅ Configure CI/CD pipeline
8. ✅ Setup monitoring and logging

---

**Built for production-ready MVP deployment on AWS** 🚀
