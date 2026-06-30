output "ec2_public_ip" {
  description = "Public IP of EC2 instance"
  value       = aws_eip.backend.public_ip
}

output "ec2_instance_id" {
  description = "EC2 instance ID"
  value       = aws_instance.backend.id
}

output "rds_endpoint" {
  description = "RDS MySQL endpoint"
  value       = aws_db_instance.mysql.endpoint
}

output "rds_address" {
  description = "RDS MySQL address"
  value       = aws_db_instance.mysql.address
}

output "s3_bucket_originals" {
  description = "S3 bucket for original photos"
  value       = aws_s3_bucket.originals.id
}

output "s3_bucket_previews" {
  description = "S3 bucket for preview images"
  value       = aws_s3_bucket.previews.id
}

output "s3_bucket_watermarks" {
  description = "S3 bucket for watermarked images"
  value       = aws_s3_bucket.watermarks.id
}

output "s3_bucket_selfies" {
  description = "S3 bucket for customer selfies"
  value       = aws_s3_bucket.selfies.id
}

output "cloudfront_domain" {
  description = "CloudFront distribution domain"
  value       = aws_cloudfront_distribution.main.domain_name
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID"
  value       = aws_cloudfront_distribution.main.id
}

output "cloudfront_key_pair_id" {
  description = "CloudFront key pair ID for signed URLs"
  value       = aws_cloudfront_public_key.main.id
  sensitive   = false
}

output "ssh_command" {
  description = "SSH command to connect to EC2"
  value       = "ssh -i ~/.ssh/${var.project_name}-key.pem ubuntu@${aws_eip.backend.public_ip}"
}
