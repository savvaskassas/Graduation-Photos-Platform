const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
p.photo.findMany({
  orderBy: { createdAt: "desc" },
  take: 10,
  select: {
    id: true,
    processingStatus: true,
    previewS3Key: true,
    watermarkS3Key: true,
    processedAt: true,
    processingError: true,
    createdAt: true,
  }
}).then(r => {
  console.log(JSON.stringify(r, null, 2));
}).finally(() => p.$disconnect());
