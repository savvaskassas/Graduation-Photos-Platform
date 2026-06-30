# AWS CLI Deployment Commands (Alternative to Terraform)

If you prefer AWS CLI over Terraform, use these commands:

## 1. Create VPC

```bash
# Create VPC
VPC_ID=$(aws ec2 create-vpc \
    --cidr-block 10.0.0.0/16 \
    --region eu-central-1 \
    --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=graduation-photos-vpc}]' \
    --query 'Vpc.VpcId' \
    --output text)

echo "VPC ID: $VPC_ID"

# Enable DNS hostnames
aws ec2 modify-vpc-attribute \
    --vpc-id $VPC_ID \
    --enable-dns-hostnames

# Create Internet Gateway
IGW_ID=$(aws ec2 create-internet-gateway \
    --region eu-central-1 \
    --tag-specifications 'ResourceType=internet-gateway,Tags=[{Key=Name,Value=graduation-photos-igw}]' \
    --query 'InternetGateway.InternetGatewayId' \
    --output text)

echo "IGW ID: $IGW_ID"

# Attach IGW to VPC
aws ec2 attach-internet-gateway \
    --vpc-id $VPC_ID \
    --internet-gateway-id $IGW_ID
```

## 2. Create Subnets

```bash
# Create Public Subnet
PUBLIC_SUBNET_ID=$(aws ec2 create-subnet \
    --vpc-id $VPC_ID \
    --cidr-block 10.0.1.0/24 \
    --availability-zone eu-central-1a \
    --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=graduation-photos-public-subnet}]' \
    --query 'Subnet.SubnetId' \
    --output text)

echo "Public Subnet ID: $PUBLIC_SUBNET_ID"

# Create Private Subnet 1
PRIVATE_SUBNET_1_ID=$(aws ec2 create-subnet \
    --vpc-id $VPC_ID \
    --cidr-block 10.0.2.0/24 \
    --availability-zone eu-central-1a \
    --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=graduation-photos-private-subnet-1}]' \
    --query 'Subnet.SubnetId' \
    --output text)

echo "Private Subnet 1 ID: $PRIVATE_SUBNET_1_ID"

# Create Private Subnet 2
PRIVATE_SUBNET_2_ID=$(aws ec2 create-subnet \
    --vpc-id $VPC_ID \
    --cidr-block 10.0.3.0/24 \
    --availability-zone eu-central-1b \
    --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=graduation-photos-private-subnet-2}]' \
    --query 'Subnet.SubnetId' \
    --output text)

echo "Private Subnet 2 ID: $PRIVATE_SUBNET_2_ID"

# Enable auto-assign public IP on public subnet
aws ec2 modify-subnet-attribute \
    --subnet-id $PUBLIC_SUBNET_ID \
    --map-public-ip-on-launch
```

## 3. Create Route Table

```bash
# Create Route Table
ROUTE_TABLE_ID=$(aws ec2 create-route-table \
    --vpc-id $VPC_ID \
    --tag-specifications 'ResourceType=route-table,Tags=[{Key=Name,Value=graduation-photos-public-rt}]' \
    --query 'RouteTable.RouteTableId' \
    --output text)

echo "Route Table ID: $ROUTE_TABLE_ID"

# Create route to Internet Gateway
aws ec2 create-route \
    --route-table-id $ROUTE_TABLE_ID \
    --destination-cidr-block 0.0.0.0/0 \
    --gateway-id $IGW_ID

# Associate route table with public subnet
aws ec2 associate-route-table \
    --subnet-id $PUBLIC_SUBNET_ID \
    --route-table-id $ROUTE_TABLE_ID
```

## 4. Create Security Groups

```bash
# Create EC2 Security Group
EC2_SG_ID=$(aws ec2 create-security-group \
    --group-name graduation-photos-ec2-sg \
    --description "Security group for EC2 backend server" \
    --vpc-id $VPC_ID \
    --query 'GroupId' \
    --output text)

echo "EC2 Security Group ID: $EC2_SG_ID"

# Add inbound rules to EC2 SG
aws ec2 authorize-security-group-ingress --group-id $EC2_SG_ID --protocol tcp --port 22 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $EC2_SG_ID --protocol tcp --port 80 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $EC2_SG_ID --protocol tcp --port 443 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $EC2_SG_ID --protocol tcp --port 5000 --cidr 0.0.0.0/0

# Create RDS Security Group
RDS_SG_ID=$(aws ec2 create-security-group \
    --group-name graduation-photos-rds-sg \
    --description "Security group for RDS MySQL" \
    --vpc-id $VPC_ID \
    --query 'GroupId' \
    --output text)

echo "RDS Security Group ID: $RDS_SG_ID"

# Add inbound rule to RDS SG (from EC2 SG only)
aws ec2 authorize-security-group-ingress \
    --group-id $RDS_SG_ID \
    --protocol tcp \
    --port 3306 \
    --source-group $EC2_SG_ID
```

## 5. Create IAM Role for EC2

```bash
# Create trust policy file
cat > /tmp/ec2-trust-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "ec2.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

# Create IAM role
aws iam create-role \
    --role-name graduation-photos-ec2-role \
    --assume-role-policy-document file:///tmp/ec2-trust-policy.json

# Create S3 access policy
cat > /tmp/s3-access-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::graduation-photos-originals-production",
        "arn:aws:s3:::graduation-photos-originals-production/*",
        "arn:aws:s3:::graduation-photos-previews-production",
        "arn:aws:s3:::graduation-photos-previews-production/*",
        "arn:aws:s3:::graduation-photos-watermarks-production",
        "arn:aws:s3:::graduation-photos-watermarks-production/*"
      ]
    }
  ]
}
EOF

# Create and attach policy
aws iam put-role-policy \
    --role-name graduation-photos-ec2-role \
    --policy-name graduation-photos-s3-access \
    --policy-document file:///tmp/s3-access-policy.json

# Create instance profile
aws iam create-instance-profile \
    --instance-profile-name graduation-photos-ec2-profile

# Add role to instance profile
aws iam add-role-to-instance-profile \
    --instance-profile-name graduation-photos-ec2-profile \
    --role-name graduation-photos-ec2-role

# Wait for IAM propagation
sleep 10
```

## 6. Create S3 Buckets

```bash
# Create S3 buckets
aws s3api create-bucket \
    --bucket graduation-photos-originals-production \
    --region eu-central-1 \
    --create-bucket-configuration LocationConstraint=eu-central-1

aws s3api create-bucket \
    --bucket graduation-photos-previews-production \
    --region eu-central-1 \
    --create-bucket-configuration LocationConstraint=eu-central-1

aws s3api create-bucket \
    --bucket graduation-photos-watermarks-production \
    --region eu-central-1 \
    --create-bucket-configuration LocationConstraint=eu-central-1

# Block public access
for bucket in graduation-photos-originals-production graduation-photos-previews-production graduation-photos-watermarks-production; do
    aws s3api put-public-access-block \
        --bucket $bucket \
        --public-access-block-configuration \
        "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
done

# Enable versioning on originals
aws s3api put-bucket-versioning \
    --bucket graduation-photos-originals-production \
    --versioning-configuration Status=Enabled

# Add CORS to previews and watermarks
cat > /tmp/cors.json << 'EOF'
{
  "CORSRules": [
    {
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "HEAD"],
      "AllowedOrigins": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
EOF

aws s3api put-bucket-cors --bucket graduation-photos-previews-production --cors-configuration file:///tmp/cors.json
aws s3api put-bucket-cors --bucket graduation-photos-watermarks-production --cors-configuration file:///tmp/cors.json
```

## 7. Create RDS MySQL

```bash
# Create DB subnet group
aws rds create-db-subnet-group \
    --db-subnet-group-name graduation-photos-db-subnet-group \
    --db-subnet-group-description "Subnet group for graduation photos RDS" \
    --subnet-ids $PRIVATE_SUBNET_1_ID $PRIVATE_SUBNET_2_ID

# Create RDS instance
aws rds create-db-instance \
    --db-instance-identifier graduation-photos-mysql \
    --db-instance-class db.t3.micro \
    --engine mysql \
    --engine-version 8.0 \
    --master-username admin \
    --master-user-password "YOUR_STRONG_PASSWORD_HERE" \
    --allocated-storage 20 \
    --storage-type gp3 \
    --storage-encrypted \
    --db-name graduation_photos \
    --vpc-security-group-ids $RDS_SG_ID \
    --db-subnet-group-name graduation-photos-db-subnet-group \
    --backup-retention-period 7 \
    --preferred-backup-window "03:00-04:00" \
    --preferred-maintenance-window "mon:04:00-mon:05:00" \
    --enable-cloudwatch-logs-exports error general slowquery \
    --no-publicly-accessible

echo "RDS instance creation started. This will take 10-15 minutes..."

# Wait for RDS to be available
aws rds wait db-instance-available --db-instance-identifier graduation-photos-mysql

# Get RDS endpoint
RDS_ENDPOINT=$(aws rds describe-db-instances \
    --db-instance-identifier graduation-photos-mysql \
    --query 'DBInstances[0].Endpoint.Address' \
    --output text)

echo "RDS Endpoint: $RDS_ENDPOINT"
```

## 8. Create EC2 Key Pair

```bash
# Import your SSH public key
aws ec2 import-key-pair \
    --key-name graduation-photos-deployer-key \
    --public-key-material fileb://~/.ssh/graduation-photos-key.pub
```

## 9. Launch EC2 Instance

```bash
# Get latest Ubuntu 22.04 AMI
AMI_ID=$(aws ec2 describe-images \
    --owners 099720109477 \
    --filters "Name=name,Values=ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*" \
    --query 'sort_by(Images, &CreationDate)[-1].ImageId' \
    --output text)

echo "AMI ID: $AMI_ID"

# Create user data script
cat > /tmp/user-data.sh << 'EOF'
#!/bin/bash
set -e
apt-get update
apt-get upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs git build-essential
npm install -g pm2
mkdir -p /home/ubuntu/app
chown ubuntu:ubuntu /home/ubuntu/app
env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu
systemctl enable pm2-ubuntu
EOF

# Launch EC2 instance
INSTANCE_ID=$(aws ec2 run-instances \
    --image-id $AMI_ID \
    --instance-type t3.small \
    --key-name graduation-photos-deployer-key \
    --subnet-id $PUBLIC_SUBNET_ID \
    --security-group-ids $EC2_SG_ID \
    --iam-instance-profile Name=graduation-photos-ec2-profile \
    --block-device-mappings '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":30,"VolumeType":"gp3","DeleteOnTermination":true,"Encrypted":true}}]' \
    --user-data file:///tmp/user-data.sh \
    --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=graduation-photos-backend}]' \
    --query 'Instances[0].InstanceId' \
    --output text)

echo "Instance ID: $INSTANCE_ID"

# Wait for instance to be running
aws ec2 wait instance-running --instance-ids $INSTANCE_ID

# Allocate Elastic IP
ALLOCATION_ID=$(aws ec2 allocate-address \
    --domain vpc \
    --tag-specifications 'ResourceType=elastic-ip,Tags=[{Key=Name,Value=graduation-photos-backend-eip}]' \
    --query 'AllocationId' \
    --output text)

echo "Elastic IP Allocation ID: $ALLOCATION_ID"

# Associate Elastic IP with instance
aws ec2 associate-address \
    --instance-id $INSTANCE_ID \
    --allocation-id $ALLOCATION_ID

# Get public IP
PUBLIC_IP=$(aws ec2 describe-addresses \
    --allocation-ids $ALLOCATION_ID \
    --query 'Addresses[0].PublicIp' \
    --output text)

echo "Public IP: $PUBLIC_IP"
```

## 10. Create CloudFront Distribution

```bash
# Create Origin Access Identity
OAI_ID=$(aws cloudfront create-cloud-front-origin-access-identity \
    --cloud-front-origin-access-identity-config \
    CallerReference=$(date +%s),Comment="graduation-photos-oai" \
    --query 'CloudFrontOriginAccessIdentity.Id' \
    --output text)

echo "OAI ID: $OAI_ID"

# Get OAI ARN
OAI_ARN=$(aws cloudfront get-cloud-front-origin-access-identity \
    --id $OAI_ID \
    --query 'CloudFrontOriginAccessIdentity.S3CanonicalUserId' \
    --output text)

# Update S3 bucket policies for CloudFront access
cat > /tmp/bucket-policy-previews.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontAccess",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::cloudfront:user/CloudFront Origin Access Identity $OAI_ID"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::graduation-photos-previews-production/*"
    }
  ]
}
EOF

aws s3api put-bucket-policy \
    --bucket graduation-photos-previews-production \
    --policy file:///tmp/bucket-policy-previews.json

# Create CloudFront distribution (simplified)
# Note: Full CloudFront setup via CLI is complex. Consider using AWS Console or Terraform.
echo "CloudFront distribution creation is complex via CLI."
echo "Please create it via AWS Console or use Terraform."
```

## 11. Save All IDs

```bash
# Save all resource IDs
cat > infrastructure-ids.txt << EOF
VPC_ID=$VPC_ID
IGW_ID=$IGW_ID
PUBLIC_SUBNET_ID=$PUBLIC_SUBNET_ID
PRIVATE_SUBNET_1_ID=$PRIVATE_SUBNET_1_ID
PRIVATE_SUBNET_2_ID=$PRIVATE_SUBNET_2_ID
ROUTE_TABLE_ID=$ROUTE_TABLE_ID
EC2_SG_ID=$EC2_SG_ID
RDS_SG_ID=$RDS_SG_ID
INSTANCE_ID=$INSTANCE_ID
ALLOCATION_ID=$ALLOCATION_ID
PUBLIC_IP=$PUBLIC_IP
RDS_ENDPOINT=$RDS_ENDPOINT
OAI_ID=$OAI_ID
EOF

echo "All resource IDs saved to infrastructure-ids.txt"
```

## 12. Cleanup Script

```bash
# To delete all resources (use with caution!)
cat > cleanup.sh << 'EOF'
#!/bin/bash
source infrastructure-ids.txt

# Terminate EC2
aws ec2 terminate-instances --instance-ids $INSTANCE_ID
aws ec2 wait instance-terminated --instance-ids $INSTANCE_ID

# Release Elastic IP
aws ec2 disassociate-address --association-id $(aws ec2 describe-addresses --allocation-ids $ALLOCATION_ID --query 'Addresses[0].AssociationId' --output text)
aws ec2 release-address --allocation-id $ALLOCATION_ID

# Delete RDS
aws rds delete-db-instance --db-instance-identifier graduation-photos-mysql --skip-final-snapshot
aws rds wait db-instance-deleted --db-instance-identifier graduation-photos-mysql

# Delete DB subnet group
aws rds delete-db-subnet-group --db-subnet-group-name graduation-photos-db-subnet-group

# Delete S3 buckets (empty first)
aws s3 rm s3://graduation-photos-originals-production --recursive
aws s3 rm s3://graduation-photos-previews-production --recursive
aws s3 rm s3://graduation-photos-watermarks-production --recursive
aws s3api delete-bucket --bucket graduation-photos-originals-production
aws s3api delete-bucket --bucket graduation-photos-previews-production
aws s3api delete-bucket --bucket graduation-photos-watermarks-production

# Delete security groups
aws ec2 delete-security-group --group-id $RDS_SG_ID
aws ec2 delete-security-group --group-id $EC2_SG_ID

# Delete route table
aws ec2 disassociate-route-table --association-id $(aws ec2 describe-route-tables --route-table-ids $ROUTE_TABLE_ID --query 'RouteTables[0].Associations[0].RouteTableAssociationId' --output text)
aws ec2 delete-route-table --route-table-id $ROUTE_TABLE_ID

# Delete subnets
aws ec2 delete-subnet --subnet-id $PUBLIC_SUBNET_ID
aws ec2 delete-subnet --subnet-id $PRIVATE_SUBNET_1_ID
aws ec2 delete-subnet --subnet-id $PRIVATE_SUBNET_2_ID

# Detach and delete IGW
aws ec2 detach-internet-gateway --internet-gateway-id $IGW_ID --vpc-id $VPC_ID
aws ec2 delete-internet-gateway --internet-gateway-id $IGW_ID

# Delete VPC
aws ec2 delete-vpc --vpc-id $VPC_ID

# Delete IAM resources
aws iam remove-role-from-instance-profile --instance-profile-name graduation-photos-ec2-profile --role-name graduation-photos-ec2-role
aws iam delete-instance-profile --instance-profile-name graduation-photos-ec2-profile
aws iam delete-role-policy --role-name graduation-photos-ec2-role --policy-name graduation-photos-s3-access
aws iam delete-role --role-name graduation-photos-ec2-role

echo "All resources deleted!"
EOF

chmod +x cleanup.sh
```

---

**Note:** AWS CLI approach is more manual and error-prone. Terraform is strongly recommended for production deployments.
