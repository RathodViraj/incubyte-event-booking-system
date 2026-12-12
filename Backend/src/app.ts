import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';
import { createAuthRouter } from './modules/auth/auth.routes';
import { BookingController } from './modules/bookings/booking.controller';
import {
  createBookingRouter,
  createEventBookingRouter,
} from './modules/bookings/booking.routes';
import { EventController } from './modules/events/event.controller';
import { createEventRouter } from './modules/events/event.routes';
import { StaffController } from './modules/staff/staff.controller';
import { createStaffRouter } from './modules/staff/staff.routes';
import { IImageStorageProvider } from './modules/storage/imageStorage.types';
import { createImageStorageProvider } from './modules/storage/storage.factory';
import { TicketSplitController } from './modules/tickets/ticketSplit.controller';
import { createTicketsRouter } from './modules/tickets/ticketSplit.routes';

export interface CreateAppOptions {
  corsOrigin?: string;
  eventController?: EventController;
  bookingController?: BookingController;
  staffController?: StaffController;
  ticketSplitController?: TicketSplitController;
  imageStorageProvider?: IImageStorageProvider;
  mountRoutes?: (app: Express) => void;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const corsOrigin =
    options.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const imageStorageProvider =
    options.imageStorageProvider ?? createImageStorageProvider();

  app.use(
    cors({
      origin: corsOrigin,
    })
  );
  app.use(express.json());

  const staticMount = imageStorageProvider.getStaticMountConfig?.();
  if (staticMount) {
    app.use(
      staticMount.routePath,
      express.static(staticMount.directoryPath, {
        maxAge: '1h',
      })
    );
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'event-booking-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter());
  app.use(
    '/api/events',
    createEventRouter({
      eventController: options.eventController,
      imageStorageProvider,
    })
  );
  app.use('/api/events', createEventBookingRouter(options.bookingController));
  app.use(
    '/api/bookings',
    createBookingRouter({
      bookingController: options.bookingController,
      ticketSplitController: options.ticketSplitController,
      imageStorageProvider,
    })
  );
  app.use('/api/tickets', createTicketsRouter(options.ticketSplitController));
  app.use('/api/staff', createStaffRouter(options.staffController));

  if (options.mountRoutes) {
    options.mountRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
