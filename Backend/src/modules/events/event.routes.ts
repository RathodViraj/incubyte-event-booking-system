import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize, requireAdmin } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { IImageStorageProvider } from '../storage/imageStorage.types';
import { createImageStorageProvider } from '../storage/storage.factory';
import { EventController } from './event.controller';
import { PrismaEventRepository } from './event.repository';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  eventImageIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
  userIdParamSchema,
} from './event.schema';
import { EventService } from './event.service';
import { EventImageController } from './eventImage.controller';
import { PrismaEventImageRepository } from './eventImage.repository';
import { EventImageService } from './eventImage.service';
import {
  parseOptionalMultipartEventCreate,
  uploadMultipleEventImages,
  uploadSingleEventImage,
} from './eventImage.upload';

export interface CreateEventRouterOptions {
  eventController?: EventController;
  eventImageController?: EventImageController;
  imageStorageProvider?: IImageStorageProvider;
}

export function createEventRouter(
  controllerOrOptions?: EventController | CreateEventRouterOptions
): Router {
  const options: CreateEventRouterOptions =
    controllerOrOptions instanceof EventController
      ? { eventController: controllerOrOptions }
      : (controllerOrOptions ?? {});

  const eventRepository = new PrismaEventRepository();
  const imageRepository = new PrismaEventImageRepository();
  const storageProvider =
    options.imageStorageProvider ?? createImageStorageProvider();

  const eventImageService = new EventImageService(
    eventRepository,
    imageRepository,
    storageProvider
  );

  const eventController =
    options.eventController ??
    new EventController(
      new EventService(
        eventRepository,
        undefined,
        imageRepository,
        storageProvider
      ),
      eventImageService
    );

  const eventImageController =
    options.eventImageController ?? new EventImageController(eventImageService);

  const router = Router();

  router.use(authenticate);

  router.get(
    '/',
    authorize('user', 'admin'),
    validateRequest({ query: listEventsQuerySchema }),
    eventController.listUpcomingEvents
  );

  router.get(
    '/search',
    authorize('user', 'admin'),
    validateRequest({ query: searchEventsQuerySchema }),
    eventController.searchEvents
  );

  router.get('/hyped/me', authorize('user'), eventController.getMyHypedEvents);

  router.get(
    '/users/:userId/hyped',
    authorize('user'),
    validateRequest({ params: userIdParamSchema }),
    eventController.getUserHypedEvents
  );

  router.get(
    '/:id',
    authorize('user', 'admin'),
    validateRequest({ params: eventIdParamSchema }),
    eventController.getEventById
  );

  router.post(
    '/:id/hype',
    authorize('user'),
    validateRequest({ params: eventIdParamSchema }),
    eventController.hypeEvent
  );

  router.post(
    '/',
    requireAdmin,
    parseOptionalMultipartEventCreate,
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

  // Separate Event Image Endpoints
  router.get(
    '/:id/images',
    authorize('user', 'admin'),
    validateRequest({ params: eventIdParamSchema }),
    eventImageController.listImages
  );

  router.get(
    '/:id/images/primary',
    authorize('user', 'admin'),
    validateRequest({ params: eventIdParamSchema }),
    eventImageController.getPrimaryImage
  );

  router.post(
    '/:id/images',
    requireAdmin,
    validateRequest({ params: eventIdParamSchema }),
    uploadMultipleEventImages,
    eventImageController.uploadImages
  );

  router.put(
    '/:id/images/:imageId',
    requireAdmin,
    validateRequest({ params: eventImageIdParamSchema }),
    uploadSingleEventImage,
    eventImageController.replaceImage
  );

  router.patch(
    '/:id/images/:imageId/primary',
    requireAdmin,
    validateRequest({ params: eventImageIdParamSchema }),
    eventImageController.setPrimaryImage
  );

  router.delete(
    '/:id/images/:imageId',
    requireAdmin,
    validateRequest({ params: eventImageIdParamSchema }),
    eventImageController.deleteImage
  );

  return router;
}
