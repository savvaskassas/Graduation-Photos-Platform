const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
p.customerFaceProfile.findMany({
  select: {
    id: true,
    customerId: true,
    selfieS3Key: true,
    processingStatus: true,
    confidence: true,
    processingError: true,
    createdAt: true,
    updatedAt: true,
  }
}).then(r => {
  console.log(JSON.stringify(r, null, 2));
}).finally(() => p.$disconnect());
