import { createApp } from './app.js';
import { env } from './config/environment.js';
import { checkDatabaseConnection, prisma } from './config/prisma.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  logger.info('🚀 Démarrage du serveur SecureBank Lab...');

  // Vérification de la connexion à la base de données PostgreSQL
  const dbConnected = await checkDatabaseConnection();
  if (!dbConnected) {
    logger.error('❌ Échec critique : Impossible d\'établir la connexion à PostgreSQL.');
    if (env.NODE_ENV === 'production') {
      process.exit(1);
    }
  }

  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info(`✅ Serveur backend démarré avec succès sur le port ${env.PORT}`);
    logger.info(`   - Environnement : ${env.NODE_ENV}`);
    logger.info(`   - URL API : http://localhost:${env.PORT}/api/health`);
    logger.info(`   - Client autorisé : ${env.CLIENT_URL}`);
  });

  // Gestion des arrêts gracieux (Graceful Shutdown)
  const shutdown = async (signal: string) => {
    logger.info(`🛑 Signal ${signal} reçu. Arrêt gracieux du serveur...`);
    server.close(async () => {
      logger.info('   - Serveur HTTP arrêté.');
      await prisma.$disconnect();
      logger.info('   - Connexion PostgreSQL fermée proprement.');
      process.exit(0);
    });

    // Forcer l'arrêt après 10s si des connexions persistent
    setTimeout(() => {
      logger.error('⚠️ Arrêt forcé après expiration du délai de grâce.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((error) => {
  logger.error('💥 Erreur fatale au démarrage du serveur', { error: error.message, stack: error.stack });
  process.exit(1);
});
