import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireAdmin } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { EventController } from './event.controller';
import { PrismaEventRepository } from './event.repository';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './event.schema';
import { EventService } from './event.service';

export function createEventRouter(controller?: EventController): Router {
  const eventController =
    controller ??
    new EventController(new EventService(new PrismaEventRepository()));

  const router = Router();

  router.use(authenticate);

  router.get(
    '/',
    validateRequest({ query: listEventsQuerySchema }),
    eventController.listUpcomingEvents
  );

  router.get(
    '/search',
    validateRequest({ query: searchEventsQuerySchema }),
    eventController.searchEvents
  );

  router.post(
    '/',
    requireAdmin,
    validateRequest({ body: createEventSchema }),
    eventController.createEvent
  );

  router.put(
    '/:id',
    requireAdmin,
    validateRequest({ params: eventIdParamSchema, body: updateEventSchema }),
    eventController.updateEvent
  );

  router.delete(
    '/:id',
    requireAdmin,
    validateRequest({ params: eventIdParamSchema }),
    eventController.deleteEvent
  );

  router.post(
    '/:id/add-seats',
    requireAdmin,
    validateRequest({ params: eventIdParamSchema, body: addSeatsSchema }),
    eventController.addSeats
  );

  return router;
}
