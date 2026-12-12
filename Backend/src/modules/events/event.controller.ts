import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../../errors';
import {
  AddSeatsInput,
  CreateEventInput,
  EventIdParam,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
  UserIdParam,
} from './event.schema';
import { EventService } from './event.service';
import { DEFAULT_EVENTS_LIMIT, DEFAULT_EVENTS_PAGE } from './event.types';
import { EventImageService, UploadedImageFile } from './eventImage.service';

export class EventController {
  constructor(
    private readonly eventService: EventService,
    private readonly eventImageService?: EventImageService
  ) {}

  createEvent = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const files = (req.files as UploadedImageFile[] | undefined) ?? [];
      if (files.length > 0 && this.eventImageService) {
        this.eventImageService.validateFiles(files);
      }

      const event = await this.eventService.createEvent(
        req.body as CreateEventInput
      );

      if (files.length > 0 && this.eventImageService) {
        try {
          await this.eventImageService.uploadImages(event.id, files);
        } catch (uploadError) {
          await this.eventService.deleteEvent(event.id).catch(() => undefined);
          throw uploadError;
        }
      }

      res.status(201).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  listUpcomingEvents = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const query = (res.locals.validatedQuery ??
        {}) as Partial<ListEventsQuery>;
      const useCustomSort =
        query.sortBy === 'most_hyped' || query.hypeInterval !== undefined;
      const result = await this.eventService.listUpcomingEvents(
        {
          page: query.page ?? DEFAULT_EVENTS_PAGE,
          limit: query.limit ?? DEFAULT_EVENTS_LIMIT,
        },
        useCustomSort
          ? {
              sortBy: query.sortBy,
              hypeInterval: query.hypeInterval,
            }
          : undefined,
        req.user?.id
      );
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  searchEvents = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const {
        page = DEFAULT_EVENTS_PAGE,
        limit = DEFAULT_EVENTS_LIMIT,
        sortBy,
        hypeInterval,
        ...filters
      } = (res.locals.validatedQuery ?? {}) as Partial<SearchEventsQuery>;

      const searchFilters = {
        ...filters,
        ...(sortBy === 'most_hyped' ? { sortBy } : {}),
        ...(hypeInterval !== undefined ? { hypeInterval } : {}),
      };

      const result = await this.eventService.searchEvents(
        searchFilters,
        {
          page,
          limit,
        },
        req.user?.id
      );
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getEventById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = res.locals.validatedParams as EventIdParam;
      const event = await this.eventService.getEventById(id, req.user?.id);
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  hypeEvent = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { id } = res.locals.validatedParams as EventIdParam;
      const result = await this.eventService.hypeEvent(
        id,
        req.user.id,
        req.user.role
      );
      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getMyHypedEvents = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const events = await this.eventService.getUserHypedEvents(
        req.user.id,
        req.user.id
      );
      res.status(200).json({
        success: true,
        data: { events },
      });
    } catch (error) {
      next(error);
    }
  };

  getUserHypedEvents = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { userId } = res.locals.validatedParams as UserIdParam;
      const events = await this.eventService.getUserHypedEvents(
        req.user.id,
        userId
      );
      res.status(200).json({
        success: true,
        data: { events },
      });
    } catch (error) {
      next(error);
    }
  };

  updateEvent = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = res.locals.validatedParams as EventIdParam;
      const event = await this.eventService.updateEvent(
        id,
        req.body as UpdateEventInput
      );
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  deleteEvent = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = res.locals.validatedParams as EventIdParam;
      const result = await this.eventService.deleteEvent(id);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = res.locals.validatedParams as EventIdParam;
      const { seats, ticketClassId } = req.body as AddSeatsInput;
      const event = await this.eventService.addSeats(id, seats, ticketClassId);
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };
}
