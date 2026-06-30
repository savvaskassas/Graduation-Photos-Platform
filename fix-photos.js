// Fix photos that have previews+watermarks but are stuck in FAILED/UPLOADED status
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

async function fix() {
  // Fix FAILED photos that have previews (face detection was non-fatal)
  const fixed = await p.photo.updateMany({
    where: {
      processingStatus: { in: ["FAILED"] },
      previewS3Key: { not: null },
      watermarkS3Key: { not: null },
    },
    data: {
      processingStatus: "PROCESSED",
      processedAt: new Date(),
    },
  });
  console.log(`Fixed ${fixed.count} FAILED photos → PROCESSED`);

  // Also fix UPLOADED photos that have previews (old legacy)
  const fixed2 = await p.photo.updateMany({
    where: {
      processingStatus: "UPLOADED",
      previewS3Key: { not: null },
      watermarkS3Key: { not: null },
    },
    data: {
      processingStatus: "PROCESSED",
      processedAt: new Date(),
    },
  });
  console.log(`Fixed ${fixed2.count} UPLOADED photos → PROCESSED`);

  // Show final state
  const photos = await p.photo.findMany({
    select: { id: true, processingStatus: true, previewS3Key: true, watermarkS3Key: true }
  });
  console.log("\nAll photos now:");
  photos.forEach(ph => console.log(`  ${ph.id} → ${ph.processingStatus}`));
}

fix().finally(() => p.$disconnect());
