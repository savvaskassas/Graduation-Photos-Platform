// Fix 2 WebP-masquerading-as-JPEG photos by converting their S3 originals
// to real JPEG, then re-running face detection.

const { PrismaClient } = require('@prisma/client');
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const sharp = require('sharp');

const { faceProcessingService } = require('./dist/modules/face-processing/face-processing.service');

const BUCKET = 'graduation-photos-originals-production';
const IDS = ['cmo8soamx000pgc3ubzx6cqcy', 'cmo8sonkt000rgc3u6kp82h6d'];

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

(async () => {
  const p = new PrismaClient();
  const s3 = new S3Client({ region: 'eu-central-1' });
  const photos = await p.photo.findMany({
    where: { id: { in: IDS } },
    select: { id: true, originalS3Key: true, fileName: true },
  });

  for (const ph of photos) {
    console.log(`\n=== ${ph.id} ${ph.fileName} ===`);

    // 1. download original
    const obj = await s3.send(new GetObjectCommand({
      Bucket: BUCKET,
      Key: ph.originalS3Key,
    }));
    const webpBuf = await streamToBuffer(obj.Body);
    console.log(`  downloaded ${webpBuf.length}B`);

    // 2. convert to real JPEG
    const jpegBuf = await sharp(webpBuf).jpeg({ quality: 95 }).toBuffer();
    const meta = await sharp(jpegBuf).metadata();
    console.log(`  converted -> ${jpegBuf.length}B jpeg ${meta.width}x${meta.height}`);

    // 3. overwrite S3 object with real JPEG + correct content type
    await s3.send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: ph.originalS3Key,
      Body: jpegBuf,
      ContentType: 'image/jpeg',
    }));
    console.log(`  s3 re-uploaded`);

    // 4. update DB metadata (size + dimensions may have changed)
    await p.photo.update({
      where: { id: ph.id },
      data: {
        fileSize: jpegBuf.length,
        width: meta.width ?? null,
        height: meta.height ?? null,
        mimeType: 'image/jpeg',
      },
    });

    // 5. re-index faces
    try {
      const n = await faceProcessingService.detectAndPersistFaces(ph.id);
      console.log(`  ✓ re-indexed faces=${n}`);
    } catch (err) {
      console.error(`  ✗ re-index failed: ${err.message}`);
    }
  }

  await p.$disconnect();
  console.log('\ndone');
})().catch((e) => { console.error(e); process.exit(1); });
