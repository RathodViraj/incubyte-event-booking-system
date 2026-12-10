import cors from 'cors';
import express, { Request, Response } from 'express';

const app = express();

const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';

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

export default app;
