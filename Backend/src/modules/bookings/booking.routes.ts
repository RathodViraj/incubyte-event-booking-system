import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { eventIdParamSchema } from '../events/event.schema';
import { PrismaEventImageRepository } from '../events/eventImage.repository';
import { IImageStorageProvider } from '../storage/imageStorage.types';
import { createImageStorageProvider } from '../storage/storage.factory';
import { TicketSplitController } from '../tickets/ticketSplit.controller';
import { PrismaTicketSplitRepository } from '../tickets/ticketSplit.repository';
import { splitTicketsSchema } from '../tickets/ticketSplit.schema';
import { TicketSplitService } from '../tickets/ticketSplit.service';
import { BookingController } from './booking.controller';
import { PrismaBookingRepository } from './booking.repository';
import { bookingIdParamSchema, bookTicketsSchema } from './booking.schema';
import { BookingService } from './booking.service';
import { TicketService } from './ticket.service';
import { TicketQrService } from './ticketQr.service';

export interface CreateBookingRouterOptions {
  bookingController?: BookingController;
  ticketSplitController?: TicketSplitController;
  imageStorageProvider?: IImageStorageProvider;
}

export function createDefaultBookingController(
  imageStorageProvider: IImageStorageProvider = createImageStorageProvider()
): BookingController {
  const bookingRepository = new PrismaBookingRepository();
  const eventImageRepository = new PrismaEventImageRepository();
  const ticketQrService = new TicketQrService();
  const ticketSplitRepository = new PrismaTicketSplitRepository();
  const ticketSplitService = new TicketSplitService(
    ticketSplitRepository,
    ticketQrService
  );
  const bookingService = new BookingService(bookingRepository);
  const ticketService = new TicketService(
    bookingRepository,
    eventImageRepository,
    imageStorageProvider,
    ticketQrService
  );

  return new BookingController(
    bookingService,
    ticketService,
    ticketQrService,
    ticketSplitService,
    ticketSplitRepository
  );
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

  const splitController =
    !(controllerOrOptions instanceof BookingController) &&
    controllerOrOptions?.ticketSplitController
      ? controllerOrOptions.ticketSplitController
      : new TicketSplitController(
          new TicketSplitService(
            new PrismaTicketSplitRepository(),
            new TicketQrService()
          )
        );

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
  router.post(
    '/:id/split',
    authorize('user'),
    validateRequest({
      params: bookingIdParamSchema,
      body: splitTicketsSchema,
    }),
    splitController.splitBookingTickets
  );

  return router;
}
