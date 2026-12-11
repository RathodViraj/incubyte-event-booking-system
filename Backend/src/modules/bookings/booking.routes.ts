import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { eventIdParamSchema } from '../events/event.schema';
import { BookingController } from './booking.controller';
import { PrismaBookingRepository } from './booking.repository';
import { bookingIdParamSchema, bookTicketsSchema } from './booking.schema';
import { BookingService } from './booking.service';

export function createDefaultBookingController(): BookingController {
  return new BookingController(
    new BookingService(new PrismaBookingRepository())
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
  controller: BookingController = createDefaultBookingController()
): Router {
  const router = Router();

  router.use(authenticate);
  router.get('/me', controller.getMyBookings);
  router.post(
    '/:id/cancel',
    validateRequest({ params: bookingIdParamSchema }),
    controller.cancelBooking
  );

  return router;
}
