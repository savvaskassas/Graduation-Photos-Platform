// Rekognition Backfill
//
// 1. For every Event missing rekognitionCollectionId: create a Rek collection
//    (idempotent), persist the collection id.
// 2. For every Photo with processingStatus=PROCESSED: re-index its faces via
//    faceProcessingService.detectAndPersistFaces(photoId). This wipes the
//    old cosine-embedding Face rows and writes new rows with Rek FaceIds.
// 3. For every CustomerFaceProfile with processingStatus=PROCESSED: mark it
//    PENDING and re-enqueue for selfie processing (so the user does not have
//    to re-upload).
//
// Safe to re-run: face cleanup inside detectAndPersistFaces removes any
// stale Rek FaceIds before re-indexing.

require('dotenv/config');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Use the compiled output — matches PM2 runtime exactly.
const { rekognitionService } = require('./dist/services/aws/rekognition.service');
const { faceProcessingService } = require('./dist/modules/face-processing/face-processing.service');
const { addSelfieToProcessingQueue } = require('./dist/queues/selfie-processing.queue');

async function step1_collections() {
  const events = await prisma.event.findMany({
    where: { rekognitionCollectionId: null },
    select: { id: true, title: true },
  });
  console.log(`[STEP 1] ${events.length} event(s) need a Rekognition collection`);
  for (const e of events) {
    const collectionId = rekognitionService.buildCollectionId(e.id);
    try {
      await rekognitionService.createCollection(collectionId);
      await prisma.event.update({
        where: { id: e.id },
        data: { rekognitionCollectionId: collectionId },
      });
      console.log(`  ✓ event=${e.id} (${e.title}) -> ${collectionId}`);
    } catch (err) {
      console.error(`  ✗ event=${e.id}: ${err.message}`);
    }
  }
}

async function step2_photos() {
  const photos = await prisma.photo.findMany({
    where: { processingStatus: 'PROCESSED' },
    select: { id: true, eventId: true, originalS3Key: true },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`[STEP 2] ${photos.length} processed photo(s) to re-index`);
  let ok = 0, fail = 0;
  for (const p of photos) {
    try {
      const n = await faceProcessingService.detectAndPersistFaces(p.id);
      console.log(`  ✓ photo=${p.id} faces=${n}`);
      ok++;
    } catch (err) {
      console.error(`  ✗ photo=${p.id}: ${err.message}`);
      fail++;
    }
  }
  console.log(`[STEP 2] done ok=${ok} fail=${fail}`);
}

async function step3_selfies() {
  const profiles = await prisma.customerFaceProfile.findMany({
    where: { processingStatus: 'PROCESSED' },
    select: { id: true, customerId: true, selfieS3Key: true },
  });
  console.log(`[STEP 3] ${profiles.length} processed selfie profile(s) to re-enqueue`);
  for (const prof of profiles) {
    if (!prof.selfieS3Key) {
      console.log(`  - profile=${prof.id} has no selfieS3Key, skipping`);
      continue;
    }
    await prisma.customerFaceProfile.update({
      where: { id: prof.id },
      data: {
        processingStatus: 'PENDING',
        processingError: null,
        embeddingRef: null,
        embeddingVector: null,
        confidence: null,
        processedAt: null,
      },
    });
    await addSelfieToProcessingQueue({
      profileId: prof.id,
      customerId: prof.customerId,
    });
    console.log(`  ✓ profile=${prof.id} customer=${prof.customerId} re-queued`);
  }
}

(async () => {
  try {
    await step1_collections();
    await step2_photos();
    await step3_selfies();
    console.log('\n[BACKFILL] complete');
  } catch (err) {
    console.error('[BACKFILL] fatal:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
