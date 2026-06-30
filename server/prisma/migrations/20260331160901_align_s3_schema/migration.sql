-- =====================================================================
-- Migration: 20260331160901_align_s3_schema
-- Purpose:   Align deployed MySQL DB with current server Prisma schema
--
-- Tables affected: photos, face_detections, customer_face_profiles,
--                  matches, orders, download_tokens
--
-- Approach:  RENAME COLUMN (data-preserving), nullable-first for new
--            NOT NULL columns, FK drops before renames, re-adds after.
--
-- Requires:  MySQL >= 8.0 (for RENAME COLUMN syntax)
--            If MySQL 5.7, replace each:
--              ALTER TABLE t RENAME COLUMN old TO new;
--            with:
--              ALTER TABLE t CHANGE COLUMN old new <full_def>;
-- =====================================================================


-- =========================================================
-- 1. PHOTOS TABLE
--    - urlOriginal  → originalS3Key   (rename, data preserved)
--    - urlPreview   → previewS3Key    (rename, data preserved)
--    - add uploaderId NOT NULL + FK + index
--    - add watermarkS3Key NULL
--    - add previewUrl NULL
--    - extend processingStatus enum with WATERMARKED
-- =========================================================

-- 1a. Rename urlOriginal → originalS3Key
ALTER TABLE `photos` RENAME COLUMN `urlOriginal` TO `originalS3Key`;

-- 1b. Rename urlPreview → previewS3Key
ALTER TABLE `photos` RENAME COLUMN `urlPreview` TO `previewS3Key`;

-- 1c. Add uploaderId as NULLABLE first (prevents failure if rows exist)
ALTER TABLE `photos` ADD COLUMN `uploaderId` VARCHAR(191) NULL;

-- 1d. Back-populate uploaderId from event photographer
--     Every photo belongs to an event; every event has a photographerId.
UPDATE `photos` p
  JOIN `events` e ON p.`eventId` = e.`id`
  SET p.`uploaderId` = e.`photographerId`
  WHERE p.`uploaderId` IS NULL;

-- 1e. Now enforce NOT NULL (safe: all rows populated above)
ALTER TABLE `photos` MODIFY COLUMN `uploaderId` VARCHAR(191) NOT NULL;

-- 1f. Add watermarkS3Key (nullable, matches schema)
ALTER TABLE `photos` ADD COLUMN `watermarkS3Key` VARCHAR(191) NULL;

-- 1g. Add previewUrl (nullable, matches schema)
ALTER TABLE `photos` ADD COLUMN `previewUrl` VARCHAR(191) NULL;

-- 1h. Add index on uploaderId
CREATE INDEX `photos_uploaderId_idx` ON `photos`(`uploaderId`);

-- 1i. Add FK: photos.uploaderId → users.id ON DELETE RESTRICT
ALTER TABLE `photos` ADD CONSTRAINT `photos_uploaderId_fkey`
  FOREIGN KEY (`uploaderId`) REFERENCES `users`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- 1j. Extend processingStatus enum to include WATERMARKED
--     Must list ALL values in the correct order. Existing data is preserved.
ALTER TABLE `photos` MODIFY COLUMN `processingStatus`
  ENUM('PENDING', 'UPLOADED', 'PROCESSING', 'WATERMARKED', 'PROCESSED', 'FAILED')
  NOT NULL DEFAULT 'UPLOADED';


-- =========================================================
-- 2. FACE_DETECTIONS TABLE
--    - add embeddingRef NOT NULL
--    - make embeddingVector nullable
--    - add UNIQUE(photoId, faceIndex)
-- =========================================================

-- 2a. Add embeddingRef as NULLABLE first
ALTER TABLE `face_detections` ADD COLUMN `embeddingRef` VARCHAR(191) NULL;

-- 2b. Back-populate embeddingRef for any existing rows
UPDATE `face_detections`
  SET `embeddingRef` = CONCAT('inline:', `id`)
  WHERE `embeddingRef` IS NULL;

-- 2c. Enforce NOT NULL
ALTER TABLE `face_detections` MODIFY COLUMN `embeddingRef` VARCHAR(191) NOT NULL;

-- 2d. Make embeddingVector nullable (was NOT NULL in deployed DB)
ALTER TABLE `face_detections` MODIFY COLUMN `embeddingVector` TEXT NULL;

-- 2e. Add unique constraint on (photoId, faceIndex)
--     Will fail if duplicate pairs exist — table should be empty.
ALTER TABLE `face_detections`
  ADD UNIQUE INDEX `face_detections_photoId_faceIndex_key`(`photoId`, `faceIndex`);


-- =========================================================
-- 3. CUSTOMER_FACE_PROFILES TABLE
--    - photoUrl → selfieS3Key (rename, data preserved)
--    - add selfiePreviewUrl NULL
--    - add embeddingRef NOT NULL
--    - add embeddingStorageType ENUM NOT NULL DEFAULT 'INLINE_TEXT'
--    - make embeddingVector nullable
--    - add INDEX(customerId)
-- =========================================================

-- 3a. Rename photoUrl → selfieS3Key
ALTER TABLE `customer_face_profiles` RENAME COLUMN `photoUrl` TO `selfieS3Key`;

-- 3b. Add selfiePreviewUrl
ALTER TABLE `customer_face_profiles` ADD COLUMN `selfiePreviewUrl` VARCHAR(191) NULL;

-- 3c. Add embeddingRef as NULLABLE first
ALTER TABLE `customer_face_profiles` ADD COLUMN `embeddingRef` VARCHAR(191) NULL;

-- 3d. Back-populate embeddingRef for existing rows
UPDATE `customer_face_profiles`
  SET `embeddingRef` = CONCAT('inline:', `id`)
  WHERE `embeddingRef` IS NULL;

-- 3e. Enforce NOT NULL
ALTER TABLE `customer_face_profiles` MODIFY COLUMN `embeddingRef` VARCHAR(191) NOT NULL;

-- 3f. Add embeddingStorageType enum column with default
ALTER TABLE `customer_face_profiles` ADD COLUMN `embeddingStorageType`
  ENUM('INLINE_TEXT', 'S3_OBJECT', 'VECTOR_DB') NOT NULL DEFAULT 'INLINE_TEXT';

-- 3g. Make embeddingVector nullable (was NOT NULL in deployed DB)
ALTER TABLE `customer_face_profiles` MODIFY COLUMN `embeddingVector` TEXT NULL;

-- 3h. Add index on customerId (deployed schema only had UNIQUE, not an explicit index)
CREATE INDEX `customer_face_profiles_customerId_idx` ON `customer_face_profiles`(`customerId`);


-- =========================================================
-- 4. MATCHES TABLE
--    - faceDetectionId → faceId (rename, data preserved)
--    - add customerFaceProfileId NULL + FK
--    - change unique constraint
--    - add index on customerFaceProfileId
-- =========================================================

-- 4a. Drop existing FK on faceDetectionId (must drop before rename)
ALTER TABLE `matches` DROP FOREIGN KEY `matches_faceDetectionId_fkey`;

-- 4b. Drop old unique constraint that references faceDetectionId
ALTER TABLE `matches` DROP INDEX `matches_customerId_photoId_faceDetectionId_key`;

-- 4c. Rename faceDetectionId → faceId
ALTER TABLE `matches` RENAME COLUMN `faceDetectionId` TO `faceId`;

-- 4d. Add customerFaceProfileId (nullable, matches schema)
ALTER TABLE `matches` ADD COLUMN `customerFaceProfileId` VARCHAR(191) NULL;

-- 4e. Re-add FK: matches.faceId → face_detections.id ON DELETE CASCADE
ALTER TABLE `matches` ADD CONSTRAINT `matches_faceId_fkey`
  FOREIGN KEY (`faceId`) REFERENCES `face_detections`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

-- 4f. Add FK: matches.customerFaceProfileId → customer_face_profiles.id ON DELETE SET NULL
ALTER TABLE `matches` ADD CONSTRAINT `matches_customerFaceProfileId_fkey`
  FOREIGN KEY (`customerFaceProfileId`) REFERENCES `customer_face_profiles`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 4g. Add new unique constraint (customerId, faceId)
ALTER TABLE `matches`
  ADD UNIQUE INDEX `matches_customerId_faceId_key`(`customerId`, `faceId`);

-- 4h. Add index on customerFaceProfileId
CREATE INDEX `matches_customerFaceProfileId_idx` ON `matches`(`customerFaceProfileId`);


-- =========================================================
-- 5. ORDERS TABLE
--    - add paidAt DATETIME NULL
-- =========================================================

ALTER TABLE `orders` ADD COLUMN `paidAt` DATETIME(3) NULL;


-- =========================================================
-- 6. DOWNLOAD_TOKENS TABLE
--    - add orderId NOT NULL + FK
--    - add orderItemId NULL + FK
--    - add indexes on orderId, orderItemId
-- =========================================================

-- 6a. Add orderId as NULLABLE first
ALTER TABLE `download_tokens` ADD COLUMN `orderId` VARCHAR(191) NULL;

-- 6b. Add orderItemId (nullable, matches schema)
ALTER TABLE `download_tokens` ADD COLUMN `orderItemId` VARCHAR(191) NULL;

-- 6c. Enforce orderId NOT NULL
--     PREREQUISITE: table must be empty, OR you must populate orderId
--     for all existing rows before running this statement.
--     If rows exist without a valid orderId, this line will fail.
--     In that case, comment out this ALTER and leave orderId nullable
--     until you can back-populate it.
ALTER TABLE `download_tokens` MODIFY COLUMN `orderId` VARCHAR(191) NOT NULL;

-- 6d. Add indexes
CREATE INDEX `download_tokens_orderId_idx` ON `download_tokens`(`orderId`);
CREATE INDEX `download_tokens_orderItemId_idx` ON `download_tokens`(`orderItemId`);

-- 6e. Add FK: download_tokens.orderId → orders.id ON DELETE CASCADE
ALTER TABLE `download_tokens` ADD CONSTRAINT `download_tokens_orderId_fkey`
  FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

-- 6f. Add FK: download_tokens.orderItemId → order_items.id ON DELETE SET NULL
ALTER TABLE `download_tokens` ADD CONSTRAINT `download_tokens_orderItemId_fkey`
  FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
