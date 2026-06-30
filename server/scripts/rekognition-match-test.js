const { PrismaClient } = require('@prisma/client');
const { matchingService } = require('./dist/services/matching/matching.service');

(async () => {
  const p = new PrismaClient();
  const prof = await p.customerFaceProfile.findFirst({
    where: { processingStatus: 'PROCESSED' },
  });
  if (!prof) {
    console.log('no processed profile');
    process.exit(0);
  }
  const ev = await p.event.findFirst({
    where: { photos: { some: { processingStatus: 'PROCESSED' } } },
  });
  console.log('testing profile=', prof.id, 'event=', ev.id);
  const result = await matchingService.runMatching(prof.customerId, {
    eventId: ev.id,
    threshold: 0.80,
    topN: 10,
  });  console.log(JSON.stringify(result, null, 2));
  await p.$disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
