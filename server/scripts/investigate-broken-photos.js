const { PrismaClient } = require('@prisma/client');
const { S3Client, HeadObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');

(async () => {
  const p = new PrismaClient();
  const ids = ['cmo8soamx000pgc3ubzx6cqcy', 'cmo8sonkt000rgc3u6kp82h6d'];
  const photos = await p.photo.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      fileSize: true,
      width: true,
      height: true,
      originalS3Key: true,
      previewS3Key: true,
      watermarkS3Key: true,
      eventId: true,
    },
  });
  const s3 = new S3Client({ region: 'eu-central-1' });
  for (const ph of photos) {
    console.log('\n===', ph.id, ph.fileName, '===');
    console.log('DB mime:', ph.mimeType, 'size:', ph.fileSize, 'dim:', ph.width, 'x', ph.height);
    console.log('originalS3Key:', ph.originalS3Key);
    for (const [label, key] of [['original', ph.originalS3Key], ['preview', ph.previewS3Key], ['watermark', ph.watermarkS3Key]]) {
      if (!key) { console.log(`  ${label}: (null)`); continue; }
      try {
        const h = await s3.send(new HeadObjectCommand({
          Bucket: label === 'original' ? 'graduation-photos-originals-production' : (label === 'preview' ? 'graduation-photos-previews-production' : 'graduation-photos-watermarks-production'),
          Key: key,
        }));
        console.log(`  ${label}: ${h.ContentLength}B ${h.ContentType}`);
      } catch (e) {
        console.log(`  ${label}: ERROR ${e.name} ${e.message}`);
      }
    }
    // Fetch first 16 bytes of original to see magic number
    try {
      const o = await s3.send(new GetObjectCommand({
        Bucket: 'graduation-photos-originals-production',
        Key: ph.originalS3Key,
        Range: 'bytes=0-15',
      }));
      const chunks = [];
      for await (const c of o.Body) chunks.push(c);
      const buf = Buffer.concat(chunks);
      console.log('  original magic:', buf.toString('hex'));
    } catch (e) {
      console.log('  magic fetch error:', e.message);
    }
  }
  await p.$disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
