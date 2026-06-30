const { matchingService } = require('./dist/services/matching/matching.service');
(async () => {
  const r = await matchingService.runMatching('cmnj3vpex0000mt3bdoohjh2x', {
    eventId: 'cmnj67dbp0002g907caz31bmh',
    threshold: 0.5,
    topN: 10,
  });
  console.log(JSON.stringify(r, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
