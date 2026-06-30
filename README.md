# Graduation Photos Platform

A production-ready platform that connects photographers and customers for graduation
ceremony photo discovery and sales. Photographers upload event galleries; customers
upload a single selfie and the system uses **AWS Rekognition** face matching to surface
every photo they appear in, then lets them buy and download the originals through a
secure, CloudFront-signed, Stripe-backed checkout flow.

## Contents

1. [Additional Assumptions and Deviations](#additional-assumptions-and-deviations)
2. [Technologies Used](#technologies-used)
3. [AWS Architecture (Deep Dive)](#aws-architecture-deep-dive)
4. [Description of Constructed Files](#description-of-constructed-files)
5. [Database Description](#database-description)
6. [System Execution Guide](#system-execution-guide)
7. [System Usage Guide (with examples)](#system-usage-guide-with-examples)
8. [References](#references)

---

## Additional Assumptions and Deviations

- The project is structured for both **local development** and **scalable AWS deployment**;
  the two are separated by a single `STORAGE_TYPE` switch (`local` vs `s3`).
- **AWS is the production backbone**: S3 for object storage, Rekognition for face
  matching, CloudFront for delivery + signed URLs, RDS MySQL for data, and EC2 for compute.
- The platform originally shipped with a **Python InsightFace micro-service** for face
  recognition (`/face-service`). It has since been **replaced by Amazon Rekognition**;
  the Python service is kept in the repo for reference and offline experimentation only.
- All credentials in production are provided via an **EC2 IAM role** (instance metadata) —
  there are **no hardcoded AWS access keys** anywhere in the codebase.
- Heavy work (preview generation, watermarking, face indexing, selfie processing) runs
  **asynchronously** in a separate **worker process** backed by **Redis (Bull queues)**,
  so HTTP uploads return immediately.
- Originals are **never** exposed publicly. They are only reachable through **time-limited
  CloudFront signed URLs** issued after a paid order (enforced with a `DownloadToken`).
- Authentication uses **JWT + bcrypt**. There is no third-party OAuth; accounts are
  email/password with `photographer`, `customer`, and `admin` roles.
- Payments use **Stripe Checkout**; the `admin` role exists in the schema for future
  platform-management features.
- Infrastructure is **reproducible via Terraform** (VPC, subnets, EC2, RDS, S3, CloudFront,
  IAM) and the application is run under **PM2** behind an **Nginx** reverse proxy.

---

## Technologies Used

### Backend (API)
- **Runtime:** Node.js 20, Express, TypeScript
- **Database:** MySQL 8 (Amazon RDS in production) with **Prisma ORM**
- **Authentication:** JWT (`jsonwebtoken`) + `bcrypt` password hashing
- **Validation:** Zod
- **Image processing:** Sharp (previews + watermarking)
- **Background jobs:** Bull queues on **Redis** (`ioredis`)
- **Uploads:** Multer (multipart form-data)
- **Payments:** Stripe (Checkout Sessions + webhooks)

### AWS (production cloud)
- **Amazon S3** — object storage (originals, previews, watermarks, selfies)
- **Amazon Rekognition** — server-side face detection, indexing, and search
- **Amazon CloudFront** — CDN for previews/watermarks + **signed URLs** for paid originals
- **Amazon RDS (MySQL)** — managed relational database in a private subnet
- **Amazon EC2** — backend + worker compute (Ubuntu 22.04, PM2)
- **AWS IAM** — least-privilege roles/policies, EC2 instance profile (keyless auth)
- **AWS SDK for JavaScript v3** — `@aws-sdk/client-s3`, `@aws-sdk/client-rekognition`,
  `@aws-sdk/client-cloudfront`, `@aws-sdk/cloudfront-signer`

### Frontend
- **Framework:** React 18 + TypeScript
- **Build tool:** Vite 5
- **Styling:** Tailwind CSS
- **Routing:** React Router v6
- **HTTP client:** Axios
- **State management:** React Context API

### Infrastructure & Tooling
- **Terraform** (HashiCorp AWS provider v5) — full infrastructure as code
- **PM2** — process manager (API + worker, boot persistence)
- **Nginx** — reverse proxy / TLS termination
- **Docker** — optional containerization for the legacy face-service
- **Git / npm** — version control and package management

### Legacy / Reference
- **Python 3.11, FastAPI, InsightFace (`buffalo_l`), OpenCV** — original face-detection
  micro-service, superseded by Amazon Rekognition

---

## AWS Architecture (Deep Dive)

This platform is **AWS-native**. The diagram below shows how a photo and a selfie travel
through the cloud.

```
                          ┌──────────────────────────┐
        Browser  ───────▶ │      CloudFront CDN       │  HTTPS, cached previews/watermarks
   (React + Vite)         │  + Signed URLs (originals)│  signed URLs for paid originals
                          └─────────────┬─────────────┘
                                        │ Origin Access Identity (OAI)
        ┌───────────────────────────────────────────────────────────────┐
        │                     VPC  (eu-central-1)                        │
        │                                                                │
        │   PUBLIC SUBNET                         PRIVATE SUBNETS        │
        │   ┌───────────────────────┐             ┌──────────────────┐  │
        │   │  EC2  (t3.small)      │   3306       │  RDS MySQL 8     │  │
        │   │  ┌─────────────────┐  │ ───────────▶ │  (db.t3.micro)   │  │
        │   │  │ Express API (PM2)│  │             └──────────────────┘  │
        │   │  ├─────────────────┤  │                                    │
        │   │  │ Worker (PM2)     │  │   Bull/Redis queues                │
        │   │  └────────┬────────┘  │                                    │
        │   └───────────┼───────────┘                                    │
        └───────────────┼────────────────────────────────────────────────┘
                        │  AWS SDK v3 (IAM role — no keys)
          ┌─────────────┼───────────────────────────┐
          ▼             ▼                            ▼
   ┌────────────┐  ┌──────────────────┐     ┌──────────────────────┐
   │ S3 Buckets │  │ Amazon Rekognition│     │  (CloudFront signer) │
   │ originals  │  │  1 collection per │     │  RSA key pair issues │
   │ previews   │  │  event:           │     │  time-limited URLs   │
   │ watermarks │  │  event-<eventId>  │     │  for originals       │
   │ selfies    │  └──────────────────┘     └──────────────────────┘
   └────────────┘
```

### 1. Amazon S3 — four-bucket model
Storage is split by sensitivity and lifecycle ([server/src/services/aws/s3.service.ts](server/src/services/aws/s3.service.ts)):

| Bucket | Contents | Exposure |
|--------|----------|----------|
| `…-originals-production` | Full-resolution paid photos | **Private**; only via signed URLs |
| `…-previews-production` | Low-res gallery previews | Public via CloudFront (OAI) |
| `…-watermarks-production` | Watermarked previews | Public via CloudFront (OAI) |
| `…-selfies-production` | Customer selfies (face matching) | Private |

All buckets enforce **SSE-AES256 encryption at rest**, **block all public access**,
and use **CORS**. Originals have **versioning enabled**; previews carry a **90-day
lifecycle expiry**. Object keys follow `events/<eventId>/<type>/<photoId>.jpg`
(see [server/src/services/aws/s3-keys.ts](server/src/services/aws/s3-keys.ts)).

### 2. Amazon Rekognition — face matching engine
One Rekognition **collection per event** (`event-<eventId>`), managed in
[server/src/services/aws/rekognition.service.ts](server/src/services/aws/rekognition.service.ts):

- **`IndexFaces`** — when a photographer's photo finishes processing, every detected face
  is indexed into the event collection (reading the image straight from S3, no download).
- **`DetectFaces`** — a quality gate on the customer's selfie (must contain exactly one
  good-quality face).
- **`SearchFacesByImage`** — the selfie is matched against the event collection; matches
  above the similarity threshold (default **80/100**) become `Match` rows.
- **`DeleteFaces` / `DeleteCollection`** — cleanup on photo/event deletion.

Rekognition reports similarity on a **0–100** scale; the app stores it as **0–1**.

### 3. Amazon CloudFront — delivery + paywall
- **Previews & watermarks** are served publicly through CloudFront using an
  **Origin Access Identity** (the buckets themselves stay private).
- **Originals** sit behind a **trusted key group**: they are only retrievable via a
  **CloudFront signed URL** generated by
  [server/src/services/aws/cloudfront-signer.ts](server/src/services/aws/cloudfront-signer.ts)
  using an RSA key pair. URLs expire (default **1 hour**) and are only issued after a
  **paid order** + valid `DownloadToken`.

### 4. AWS IAM — keyless, least privilege
The EC2 instance assumes an **IAM role** via an instance profile, so the AWS SDK
auto-loads credentials from instance metadata — **no access keys in code or `.env`**.
The policy ([infrastructure/iam/ec2-s3-policy.json](infrastructure/iam/ec2-s3-policy.json),
[infrastructure/iam/rekognition-policy.json](infrastructure/iam/rekognition-policy.json))
grants scoped S3 access per bucket, Rekognition collection operations, and
`cloudfront:CreateInvalidation`.

### 5. Async processing (Redis + worker)
Uploads enqueue Bull jobs ([server/src/queues/](server/src/queues/)) consumed by a
**dedicated worker** ([server/src/workers/photo-processing.worker.ts](server/src/workers/photo-processing.worker.ts)).
The photo pipeline is: **download original → Sharp preview → Sharp watermark → upload to S3
→ Rekognition index → mark `PROCESSED`**. The worker performs a Rekognition health probe
on startup so missing IAM permissions fail fast.

---

## Description of Constructed Files

### Backend (`/server`)

#### `/server/src/server.ts` & `app.ts`
- Express application bootstrap, CORS, JSON parsing, route mounting, and health check.
- `server.ts` connects Prisma and starts the HTTP listener with graceful shutdown.

#### `/server/src/config.ts`
- Central typed configuration: port, JWT, CORS origins, Redis, storage type, and the
  full **AWS block** (region, the four S3 bucket names, CloudFront domain, signing key).

#### `/server/src/lib/prisma.ts`
- Prisma client singleton used across all modules.

#### `/server/src/middlewares/`
- `authenticate.ts` — verifies JWT and attaches the user.
- `authorize.ts` — role-based access control (`photographer` / `customer` / `admin`).
- `errorHandler.ts` — centralized error + 404 handling.

#### `/server/src/modules/` (feature modules — each has controller / routes / service / validation)
- `auth/` — register, login, current-user.
- `events/` — photographer CRUD for events.
- `public-events/` — public, unauthenticated event browsing.
- `event-pricing/` — per-event pricing (single / pack / full gallery).
- `photos/` — photo upload + processing status.
- `customer-face-profile/` — selfie upload + face-profile lifecycle.
- `matches/` — a customer's matched photos for an event.
- `cart/`, `checkout/`, `orders/`, `payments/` — e-commerce (Stripe) flow.
- `downloads/` — issues CloudFront signed URLs for paid originals.
- `photographers/` — public photographer profiles.
- `face-processing/` — bridges photo processing to Rekognition indexing.

#### `/server/src/services/aws/`
- `s3.service.ts` — S3 upload/download/delete/exists (AWS SDK v3, SSE-AES256).
- `rekognition.service.ts` — collection create/delete, index, detect, search, delete faces.
- `cloudfront-signer.ts` — time-limited signed URLs for originals.
- `cloudfront-urls.ts` / `s3-keys.ts` — URL and object-key builders.

#### `/server/src/services/`
- `storage/` — pluggable storage (`local` vs `s3`) selected by `STORAGE_TYPE`.
- `image-processing.service.ts` — Sharp previews and watermarking.
- `photo-pipeline.service.ts` / `selfie-pipeline.service.ts` — end-to-end processing chains.
- `matching/matching.service.ts` — turns Rekognition search results into `Match` rows.
- `authorization/photo-download-authorization.service.ts` — verifies paid access.

#### `/server/src/queues/` & `/server/src/workers/`
- `queue.config.ts` — Bull + Redis configuration (retries, backoff).
- `photo-processing.queue.ts` / `selfie-processing.queue.ts` — job definitions.
- `photo-processing.worker.ts` — the worker process that runs both pipelines.

#### `/server/prisma/schema.prisma`
- The full data model (see [Database Description](#database-description)) and migrations.

### Frontend (`/client`)

#### `/client/src/App.tsx` & `main.tsx`
- Application root, providers, and React Router setup.

#### `/client/src/api/`
- Typed Axios clients per domain (`auth`, `events`, `photos`, `matches`, `cart`,
  `checkout`, `orders`, `downloads`, `pricing`, `photographers`, `customerFaceProfile`).

#### `/client/src/context/AuthContext.tsx`
- JWT/session state and the current authenticated user.

#### `/client/src/pages/`
- Photographer pages: events list/detail, create/edit event, upload photos.
- Customer pages: upload selfie, event matches, my photos, cart, checkout, orders.
- Public pages: photographer directory + profiles, public event view.

#### `/client/src/components/`
- Reusable UI kit (`ui/`), photo grid + preview modal, header/footer, protected routes.

### Legacy face-service (`/face-service`)
- `app/main.py` — FastAPI endpoints (`/health`, `/process-photo`).
- `app/services/face_service.py` — InsightFace detection + 512-d embeddings.
- **Superseded by Amazon Rekognition** — kept for reference only.

### Infrastructure (`/infrastructure`)
- `terraform/` — `main.tf`, `variables.tf`, `outputs.tf`, `user-data.sh` (full AWS stack).
- `iam/` — least-privilege policy documents.
- `pm2/ecosystem.config.js` — PM2 process definitions.
- `scripts/deploy-backend.sh` — build, upload, migrate, and restart on EC2.
- `docs/` — deployment, security-group, Nginx, CloudFront signed-URL, and CLI guides.

---

## Database Description

The system uses a **relational database (MySQL 8)** as the system of record, managed by
**Amazon RDS** in production and accessed through **Prisma ORM**. Large binary assets are
**not** stored in the database — they live in **Amazon S3**, with the database holding only
**S3 object keys** and metadata. Face vectors live inside **Amazon Rekognition collections**;
the database stores the Rekognition `FaceId` references.

### Core tables (Prisma models)

#### `users`
- `id` (CUID), `fullName`, `email` (unique), `password` (bcrypt hash)
- `role` (`photographer` | `customer` | `admin`), `profileImageUrl`
- Photographer profile fields: `displayName`, `studioName`, `bio`, `city`
- Timestamps: `createdAt`, `updatedAt`

#### `events`
- `id`, `title`, `university`, `department`, `date`, `location`, `description`, `coverImageUrl`
- Pricing: `singlePhotoPrice`, `fivePhotoPackPrice`, `fullGalleryPrice`, `currency` (EUR)
- **`rekognitionCollectionId`** — the per-event Rekognition collection
- `photographerId` (FK → users)

#### `photos`
- `eventId`, `uploaderId`
- **S3 keys:** `originalS3Key`, `previewS3Key`, `watermarkS3Key`, plus `previewUrl`
- Metadata: `fileName`, `mimeType`, `fileSize`, `width`, `height`
- `processingStatus` (`PENDING` → `UPLOADED` → `PROCESSING` → `WATERMARKED` → `PROCESSED` / `FAILED`)
- `processingError`, `processedAt`

#### `face_detections`
- Per-face bounding box (`boundingBoxX/Y/Width/Height`), `confidence`, `faceIndex`
- **`embeddingRef`** — the Rekognition `FaceId`
- Linked to `photos`

#### `customer_face_profiles`
- One per customer; `selfieS3Key`, `selfiePreviewUrl`
- `embeddingRef`, `embeddingStorageType` (`INLINE_TEXT` | `S3_OBJECT` | `VECTOR_DB`)
- `processingStatus`, `confidence`

#### `matches`
- Join between a customer (face profile) and a matched photo/face
- `similarityScore` (0–1), `isHidden`, unique per `(customerId, faceId)`

#### E-commerce: `carts`, `cart_items`, `orders`, `order_items`, `download_tokens`
- `orders.status`: `PENDING` → `CHECKOUT_CREATED` → `PAID` / `FAILED` / `CANCELLED` / `REFUNDED`
- Stripe references: `stripeCheckoutSessionId`, `stripePaymentIntentId`
- `download_tokens` — single-use, time-limited tokens that gate CloudFront signed-URL issuance

### External / cloud data stores
- **Amazon S3** — the actual photo/selfie binaries (keys referenced in `photos` / `customer_face_profiles`).
- **Amazon Rekognition** — server-side face vectors (referenced by `FaceId`).
- **Redis** — transient queue state for background jobs (not persistent data).

### Local development fallback
With `STORAGE_TYPE=local`, binaries are written to an `uploads/` directory and served
statically — letting you run the whole app **without any AWS account**, while Rekognition
features remain AWS-only.

---

## System Execution Guide

### Prerequisites Check

```bash
node --version    # Should be 18+ (20 recommended)
npm --version
mysql --version   # MySQL 8 (or a reachable RDS instance)
redis-server -v   # Redis (required for background jobs)
```

For full AWS features you also need an **AWS account**, the **AWS CLI** configured, and
**Terraform v1.0+**.

### Local Development

#### Step 1 — Clone
```bash
git clone <repository-url>
cd chinkoplinko
```

#### Step 2 — Database & Redis
```sql
CREATE DATABASE graduation_photos;
```
Start Redis locally (`redis-server`) — the worker and queues require it.

#### Step 3 — Backend API
```bash
cd server
npm install
cp .env.example .env
```
Edit `.env`:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="mysql://user:password@localhost:3306/graduation_photos"
JWT_SECRET=change-me
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# Use local disk in dev (no AWS needed for upload/preview/watermark)
STORAGE_TYPE=local
UPLOAD_DIR=uploads

# Redis (background jobs)
REDIS_HOST=localhost
REDIS_PORT=6379

# --- AWS (required for S3 storage + Rekognition face matching) ---
AWS_REGION=eu-central-1
AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals-production
AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews-production
AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production
AWS_S3_BUCKET_SELFIES=graduation-photos-selfies-production
AWS_CLOUDFRONT_DOMAIN=
CLOUDFRONT_KEY_PAIR_ID=
CLOUDFRONT_PRIVATE_KEY_PATH=
```
Generate the Prisma client, run migrations, then start the API **and** the worker
(two terminals):
```bash
npm run prisma:generate
npm run prisma:migrate
npm run dev          # API on http://localhost:5000
npm run dev:worker   # background worker (previews, watermarks, Rekognition)
```

#### Step 4 — Frontend
```bash
cd client
npm install
cp .env.example .env.local      # set VITE_API_URL=http://localhost:5000/api
npm run dev                     # http://localhost:5173
```

> **Note on AWS in dev:** With `STORAGE_TYPE=local` you can register, create events, upload
> photos, and see previews/watermarks **without AWS**. Face matching, selfie search, and
> signed downloads require real **S3 + Rekognition + CloudFront** (set `STORAGE_TYPE=s3`
> and provide AWS credentials, e.g. via `aws configure` or an attached IAM role).

### Production Deployment on AWS (Terraform)

#### Step 1 — Provision infrastructure
```bash
cd infrastructure/terraform
cp terraform.tfvars.example terraform.tfvars   # set db_password, jwt_secret, ssh_public_key, cloudfront_public_key
terraform init
terraform plan
terraform apply
```
This creates the **VPC**, **EC2 t3.small** (Ubuntu 22.04 + Node 20 + PM2), **RDS MySQL
db.t3.micro** (private subnet, encrypted, 7-day backups), the **four S3 buckets**
(encrypted, private, versioned/lifecycled), the **CloudFront distribution** (OAI for
previews/watermarks, trusted key group for originals), the **IAM role/instance profile**,
and an **Elastic IP**.

#### Step 2 — Inspect outputs
```bash
terraform output ec2_public_ip
terraform output rds_endpoint
terraform output cloudfront_domain
terraform output s3_bucket_originals
```

#### Step 3 — Deploy the application
```bash
cd ../scripts
chmod +x deploy-backend.sh
./deploy-backend.sh $(terraform output -raw ec2_public_ip) ~/.ssh/graduation-photos-key
```
The script builds the backend, uploads it, runs `prisma migrate deploy`, and (re)starts
the API + worker under **PM2**.

#### Step 4 — CloudFront signing key
Upload your RSA **private key** to `/home/ubuntu/app/cloudfront-private-key.pem` and set
`CLOUDFRONT_KEY_PAIR_ID` so paid-original signed URLs work.

### Troubleshooting Common Issues

**Background jobs never run / photos stuck in `UPLOADED`**
- Ensure **Redis** is running and `REDIS_HOST/PORT` are correct.
- Confirm the **worker** process is up (`npm run dev:worker` locally, or `pm2 status` on EC2).

**`AccessDenied` from S3 / Rekognition**
- In production, verify the **IAM role** is attached to the EC2 instance.
- Confirm bucket names and `AWS_REGION` match your environment.
- Rekognition collections are region-specific — use the same region as your S3 buckets.

**Signed URL errors on download**
- Check `CLOUDFRONT_KEY_PAIR_ID` and that the private key path exists and is readable.
- The CloudFront distribution's **trusted key group** must contain the matching public key.

**Database connection failures**
- Locally: ensure MySQL is running and `DATABASE_URL` is correct.
- On AWS: the RDS security group must allow port 3306 **only from the EC2 security group**.

### Stopping the Application
- **Local:** `CTRL+C` in each terminal (API, worker, frontend).
- **EC2:** `pm2 stop all` (or `pm2 delete all`).
- **Tear down AWS:** `terraform destroy` — **deletes RDS data and S3 contents; back up first.**

---

## System Usage Guide (with examples)

### Main Features

**1. Photographer — Event & Gallery Management**
- Register as a `photographer`, create an event (university, department, date, pricing).
- Upload photos; each upload is queued and processed asynchronously into **preview**,
  **watermark**, and **Rekognition-indexed** assets.

**2. Customer — Selfie Face Matching**
- Register as a `customer` and upload a single **selfie**.
- The selfie passes a Rekognition **quality gate** (exactly one clear face), then is
  **searched** against an event's collection. Every match becomes a discoverable photo.

**3. Photo Discovery**
- Customers browse a per-event **matches** grid showing watermarked previews of the photos
  they appear in, ranked by similarity.

**4. E-commerce (Stripe)**
- Add matched photos (or the full gallery) to a **cart**, **checkout** via Stripe, and on
  successful payment receive **download tokens**.

**5. Secure Downloads**
- Paid originals are delivered only through **time-limited CloudFront signed URLs**,
  authorized by a valid `DownloadToken` — originals are never publicly listable.

**6. Public Browsing**
- A public photographer directory and public event pages require no login.

### Example: end-to-end flow

```
Photographer                                  Customer
────────────                                  ────────
1. POST /api/auth/register (photographer)     1. POST /api/auth/register (customer)
2. POST /api/events                           2. POST /api/customer-face-profile (selfie)
3. POST /api/events/:id/pricing                  → Rekognition DetectFaces (quality gate)
4. POST /api/photos  (upload, multipart)      3. GET  /api/matches?eventId=...
   → queue → preview + watermark (S3)            → Rekognition SearchFacesByImage
   → Rekognition IndexFaces                   4. POST /api/cart  →  POST /api/checkout
                                              5. (Stripe pays)  →  GET /api/downloads/:token
                                                 → CloudFront signed URL (1h expiry)
```

### Key API Endpoints

| Area | Endpoint |
|------|----------|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Events (photographer) | `POST/GET/PUT/DELETE /api/events`, `…/my-events` |
| Public events | `GET /api/events` (unauthenticated) |
| Pricing | `GET/PUT /api/events/:id/pricing` |
| Photos | `POST /api/photos` (upload), `GET /api/photos/:id` |
| Face profile | `POST /api/customer-face-profile` (selfie) |
| Matches | `GET /api/matches` |
| Cart / Checkout | `POST /api/cart`, `POST /api/checkout` |
| Orders / Payments | `GET /api/orders`, `POST /api/payments/webhook` |
| Downloads | `GET /api/downloads/:token` (CloudFront signed URL) |
| Photographers | `GET /api/photographers`, `GET /api/photographers/:id` |

### Best Practices
- Run the **API and worker together** — without the worker, uploads never finish processing.
- Keep S3 and Rekognition in the **same AWS region** to minimize latency and avoid cross-region errors.
- Use **least-privilege IAM** (the provided policies) and never embed AWS keys in the app.
- Keep the CloudFront **signed-URL expiry short** (default 1h) and re-issue on demand.

---

## References

### AWS Services
1. **Amazon S3** — https://docs.aws.amazon.com/s3/ — object storage (originals, previews, watermarks, selfies)
2. **Amazon Rekognition** — https://docs.aws.amazon.com/rekognition/ — face detection, indexing, and search
3. **Amazon CloudFront** — https://docs.aws.amazon.com/cloudfront/ — CDN delivery + signed URLs
4. **Amazon RDS (MySQL)** — https://docs.aws.amazon.com/rds/ — managed relational database
5. **Amazon EC2** — https://docs.aws.amazon.com/ec2/ — backend + worker compute
6. **AWS IAM** — https://docs.aws.amazon.com/iam/ — roles, policies, instance profiles
7. **AWS SDK for JavaScript v3** — https://docs.aws.amazon.com/sdk-for-javascript/ — S3, Rekognition, CloudFront clients
8. **AWS CloudFront Signed URLs** — https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-signed-urls.html

### Infrastructure & DevOps
9. **Terraform AWS Provider** — https://registry.terraform.io/providers/hashicorp/aws/latest/docs
10. **PM2** — https://pm2.keymetrics.io/docs/
11. **Nginx** — https://nginx.org/en/docs/
12. **Docker** — https://docs.docker.com/

### Backend
13. **Node.js** — https://nodejs.org/
14. **Express** — https://expressjs.com/
15. **Prisma ORM** — https://www.prisma.io/docs
16. **TypeScript** — https://www.typescriptlang.org/docs/
17. **Zod** — https://zod.dev/
18. **Sharp** — https://sharp.pixelplumbing.com/
19. **Bull (queues)** — https://github.com/OptimalBits/bull
20. **Redis** — https://redis.io/docs/
21. **Stripe API** — https://stripe.com/docs/api
22. **jsonwebtoken** — https://github.com/auth0/node-jsonwebtoken
23. **bcrypt** — https://github.com/kelektiv/node.bcrypt.js

### Frontend
24. **React** — https://react.dev/
25. **Vite** — https://vitejs.dev/
26. **Tailwind CSS** — https://tailwindcss.com/docs
27. **React Router** — https://reactrouter.com/
28. **Axios** — https://axios-http.com/

### Legacy Face-Service (reference)
29. **FastAPI** — https://fastapi.tiangolo.com/
30. **InsightFace** — https://github.com/deepinsight/insightface
31. **OpenCV** — https://opencv.org/

### Standards
32. **OAuth 2.0 / JWT (RFC 7519)** — https://datatracker.ietf.org/doc/html/rfc7519
33. **REST API Design** — https://restfulapi.net/
34. **CORS** — https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
