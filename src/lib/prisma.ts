import { PrismaClient } from '@prisma/client';

// Extend PrismaClient to add custom functionality
const prismaClientSingleton = () => {
  return new PrismaClient({
    // Log queries in development, errors always
    log:
      process.env.NODE_ENV === 'production'
        ? ['error']
        : ['query', 'error', 'warn'],
  });
};

// Declare global namespace for TypeScript
declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

// Use singleton pattern to prevent multiple PrismaClient instances
// This is especially important in development with hot module reloading
const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

// Handle graceful disconnection
process.on('SIGTERM', async () => {
  await prisma.$disconnect();
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
});

export default prisma;
