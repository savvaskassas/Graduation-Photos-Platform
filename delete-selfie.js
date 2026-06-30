const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
p.customerFaceProfile.delete({ where: { id: "cmnnlj1fp0005rkkmrem42i7h" } })
  .then(r => console.log("deleted", r.id))
  .catch(e => console.error("err", e.message))
  .finally(() => p.$disconnect());
