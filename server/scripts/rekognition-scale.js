// Rekognition backfill — counts scale of work.
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

(async () => {
  const events = await prisma.event.count();
  const eventsWithoutCollection = await prisma.event.count({
    where: { rekognitionCollectionId: null },
  });
  const photos = await prisma.photo.count();
  const processedPhotos = await prisma.photo.count({
    where: { processingStatus: 'PROCESSED' },
  });
  const faces = await prisma.face.count();
  const processedProfiles = await prisma.customerFaceProfile.count({
    where: { processingStatus: 'PROCESSED' },
  });
  const allProfiles = await prisma.customerFaceProfile.count();

  console.log(JSON.stringify({
    events,
    eventsWithoutCollection,
    photos,
    processedPhotos,
    faces,
    allProfiles,
    processedProfiles,
  }, null, 2));

  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
