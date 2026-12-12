import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { eventIdParamSchema } from '../events/event.schema';
import { PrismaEventImageRepository } from '../events/eventImage.repository';
import { IImageStorageProvider } from '../storage/imageStorage.types';
import { createImageStorageProvider } from '../storage/storage.factory';
import { BookingController } from './booking.controller';
import { PrismaBookingRepository } from './booking.repository';
import { bookingIdParamSchema, bookTicketsSchema } from './booking.schema';
import { BookingService } from './booking.service';
import { TicketService } from './ticket.service';
import { TicketQrService } from './ticketQr.service';

export interface CreateBookingRouterOptions {
  bookingController?: BookingController;
  imageStorageProvider?: IImageStorageProvider;
}

export function createDefaultBookingController(
  imageStorageProvider: IImageStorageProvider = createImageStorageProvider()
): BookingController {
  const bookingRepository = new PrismaBookingRepository();
  const eventImageRepository = new PrismaEventImageRepository();
  const ticketQrService = new TicketQrService();
  const bookingService = new BookingService(bookingRepository);
  const ticketService = new TicketService(
    bookingRepository,
    eventImageRepository,
    imageStorageProvider,
    ticketQrService
  );

  return new BookingController(bookingService, ticketService, ticketQrService);
}

export function createEventBookingRouter(
  controller: BookingController = createDefaultBookingController()
): Router {
  const router = Router();

  router.post(
    '/:id/book',
    authenticate,
    authorize('user'),
    validateRequest({ params: eventIdParamSchema, body: bookTicketsSchema }),
    controller.bookTickets
  );

  return router;
}

export function createBookingRouter(
  controllerOrOptions?: BookingController | CreateBookingRouterOptions
): Router {
  const controller =
    controllerOrOptions instanceof BookingController
      ? controllerOrOptions
      : (controllerOrOptions?.bookingController ??
        createDefaultBookingController(
          controllerOrOptions?.imageStorageProvider
        ));

  const router = Router();

  router.use(authenticate, authorize('user', 'admin'));
  router.get('/me', controller.getMyBookings);
  router.get(
    '/:id/ticket',
    validateRequest({ params: bookingIdParamSchema }),
    controller.getBookingTicket
  );
  router.post(
    '/:id/cancel',
    validateRequest({ params: bookingIdParamSchema }),
    controller.cancelBooking
  );

  return router;
}
