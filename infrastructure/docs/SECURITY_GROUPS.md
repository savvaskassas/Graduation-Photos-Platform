# Security Groups Configuration

## EC2 Backend Security Group

**Name:** `graduation-photos-ec2-sg`

### Inbound Rules

| Type  | Protocol | Port Range | Source          | Description        |
|-------|----------|------------|-----------------|--------------------|
| SSH   | TCP      | 22         | 0.0.0.0/0       | SSH access         |
| HTTP  | TCP      | 80         | 0.0.0.0/0       | HTTP access        |
| HTTPS | TCP      | 443        | 0.0.0.0/0       | HTTPS access       |
| Custom| TCP      | 5000       | 0.0.0.0/0       | Backend API        |

### Outbound Rules

| Type        | Protocol | Port Range | Destination | Description           |
|-------------|----------|------------|-------------|-----------------------|
| All traffic | All      | All        | 0.0.0.0/0   | All outbound traffic  |

**Security Note:** In production, restrict SSH (port 22) to your specific IP address or VPN range.

---

## RDS MySQL Security Group

**Name:** `graduation-photos-rds-sg`

### Inbound Rules

| Type  | Protocol | Port Range | Source                      | Description              |
|-------|----------|------------|-----------------------------|--------------------------|
| MySQL | TCP      | 3306       | graduation-photos-ec2-sg    | MySQL access from EC2    |

### Outbound Rules

| Type        | Protocol | Port Range | Destination | Description           |
|-------------|----------|------------|-------------|-----------------------|
| All traffic | All      | All        | 0.0.0.0/0   | All outbound traffic  |

**Security Note:** RDS is only accessible from the EC2 instance, not from the internet.

---

## Network Architecture

```
Internet
   │
   ├─── Port 22 (SSH) ────────────┐
   ├─── Port 80 (HTTP) ───────────┤
   ├─── Port 443 (HTTPS) ─────────┼──► EC2 Instance (Public Subnet)
   └─── Port 5000 (API) ──────────┘         │
                                             │ Port 3306 (MySQL)
                                             ▼
                                    RDS MySQL (Private Subnet)
```

---

## S3 Bucket Policies

### Public Access Block (All Buckets)
- Block public ACLs: **Enabled**
- Block public policy: **Enabled**
- Ignore public ACLs: **Enabled**
- Restrict public buckets: **Enabled**

### CloudFront Access
Only CloudFront can access preview and watermark buckets via Origin Access Identity (OAI).

---

## IAM Role: EC2 Instance Role

**Role Name:** `graduation-photos-ec2-role`

**Trust Policy:**
```json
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
```

**Attached Policies:**
- `graduation-photos-s3-access-policy` (Custom)

---

## Best Practices Applied

1. **Least Privilege:** EC2 only has access to specific S3 buckets
2. **Network Isolation:** RDS in private subnet, not internet-accessible
3. **Encryption:** 
   - RDS storage encrypted at rest
   - EBS volumes encrypted
   - S3 versioning enabled for originals
4. **Backup:** RDS automated backups with 7-day retention
5. **Monitoring:** CloudWatch logs enabled for RDS
6. **Access Control:** SSH key-based authentication only
