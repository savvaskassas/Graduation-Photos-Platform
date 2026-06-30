-- AlterTable
ALTER TABLE `customer_face_profiles` ADD COLUMN `processedAt` DATETIME(3) NULL,
    ADD COLUMN `processingError` TEXT NULL,
    ADD COLUMN `processingStatus` ENUM('PENDING', 'UPLOADED', 'PROCESSING', 'WATERMARKED', 'PROCESSED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    MODIFY `confidence` DOUBLE NULL,
    MODIFY `embeddingRef` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `photos` ADD COLUMN `processedAt` DATETIME(3) NULL,
    ADD COLUMN `processingError` TEXT NULL;
