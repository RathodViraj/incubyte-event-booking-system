import { NextFunction, Request, Response } from 'express';
import {
  AddSeatsInput,
  CreateEventInput,
  EventIdParam,
  SearchEventsQuery,
  UpdateEventInput,
} from './event.schema';
import { EventService } from './event.service';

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
      const events = await this.eventService.listUpcomingEvents();
      res.status(200).json({
        success: true,
        data: { events },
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
      const filters = (res.locals.validatedQuery ?? {}) as SearchEventsQuery;
      const events = await this.eventService.searchEvents(filters);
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
      const { seats } = req.body as AddSeatsInput;
      const event = await this.eventService.addSeats(id, seats);
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };
}
