import path from 'path';
import dotenv from 'dotenv';
import { createApp } from './app';
import { validateEnv } from './config/env';
import { closeDefaultRedisClient } from './config/redis';

dotenv.config();
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
}

function startServer(): void {
  const env = validateEnv(process.env);
  const app = createApp({ corsOrigin: env.CORS_ORIGIN });

  const server = app.listen(env.PORT, () => {
    console.log(`Server running on http://localhost:${env.PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      void closeDefaultRedisClient().finally(() => {
        process.exit(0);
      });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
