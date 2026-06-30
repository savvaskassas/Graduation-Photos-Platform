const { PrismaClient } = require('@prisma/client');
(async () => {
  const p = new PrismaClient();
  const ev = await p.event.findMany({
    select: { id: true, title: true, rekognitionCollectionId: true },
  });
  const f = await p.face.findMany({
    select: { photoId: true, embeddingRef: true, confidence: true },
  });
  const prof = await p.customerFaceProfile.findMany({
    select: {
      id: true,
      processingStatus: true,
      embeddingRef: true,
      confidence: true,
      processingError: true,
    },
  });
  console.log('events', JSON.stringify(ev, null, 2));
  console.log('faces', JSON.stringify(f, null, 2));
  console.log('profiles', JSON.stringify(prof, null, 2));
  await p.$disconnect();
})();
