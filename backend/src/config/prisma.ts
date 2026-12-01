import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger.js';

declare global {
  var prisma: PrismaClient | undefined;
}

export const prisma = global.prisma || new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'info' },
    { emit: 'event', level: 'warn' },
  ],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

// Log database events without leaking sensitive parameters
prisma.$on('error' as never, (e: any) => {
  logger.error('[PRISMA] Erreur de base de données', { message: e.message });
});

prisma.$on('warn' as never, (e: any) => {
  logger.warn('[PRISMA] Avertissement base de données', { message: e.message });
});

export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    logger.info('[PRISMA] Connexion à la base de données PostgreSQL établie avec succès');
    return true;
  } catch (error: any) {
    logger.error('[PRISMA] Échec de connexion à PostgreSQL', { error: error.message });
    return false;
  }
}
