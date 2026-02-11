import { config } from './config.js';
import { create_app } from './server.js';
import { initialize_database, shutdown_database } from './lib/database.js';
import { logger } from './lib/logger.js';

async function main(): Promise<void> {
  logger.info('Initializing Neural Mesh...');

  await initialize_database();

  const app = create_app();

  const server = app.listen(config.PORT, () => {
    logger.info({ port: config.PORT, env: config.NODE_ENV }, 'Neural Mesh is online');
  });

  const shutdown = async (): Promise<void> => {
    logger.info('Shutting down...');
    server.close();
    await shutdown_database();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start Neural Mesh');
  process.exit(1);
});
