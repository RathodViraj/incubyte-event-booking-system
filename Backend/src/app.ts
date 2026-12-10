import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';

export interface CreateAppOptions {
  corsOrigin?: string;
  mountRoutes?: (app: Express) => void;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const corsOrigin =
    options.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';

  app.use(
    cors({
      origin: corsOrigin,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'event-booking-api',
      timestamp: new Date().toISOString(),
    });
  });

  if (options.mountRoutes) {
    options.mountRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
