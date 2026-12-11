import { NextFunction, Request, Response } from 'express';
import {
  AddSeatsInput,
  CreateEventInput,
  EventIdParam,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventInput,
} from './event.schema';
import { EventService } from './event.service';
import { DEFAULT_EVENTS_LIMIT, DEFAULT_EVENTS_PAGE } from './event.types';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  createEvent = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(
        req.body as CreateEventInput
      );
      res.status(201).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  listUpcomingEvents = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const query = (res.locals.validatedQuery ??
        {}) as Partial<ListEventsQuery>;
      const result = await this.eventService.listUpcomingEvents({
        page: query.page ?? DEFAULT_EVENTS_PAGE,
        limit: query.limit ?? DEFAULT_EVENTS_LIMIT,
      });
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  searchEvents = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const {
        page = DEFAULT_EVENTS_PAGE,
        limit = DEFAULT_EVENTS_LIMIT,
        ...filters
      } = (res.locals.validatedQuery ?? {}) as Partial<SearchEventsQuery>;
      const result = await this.eventService.searchEvents(filters, {
        page,
        limit,
      });
      res.status(200).json({
        success: true,
        data: result,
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
