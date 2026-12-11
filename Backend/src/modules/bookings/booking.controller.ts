import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../../errors';
import { EventIdParam } from '../events/event.schema';
import { BookingIdParam, BookTicketsInput } from './booking.schema';
import { BookingService } from './booking.service';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  bookTickets = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { id: eventId } = res.locals.validatedParams as EventIdParam;
      const { tickets, ticketClassId } = req.body as BookTicketsInput;

      const booking = await this.bookingService.bookTickets(
        req.user.id,
        eventId,
        tickets,
        ticketClassId,
        req.user.role
      );

      res.status(201).json({
        success: true,
        data: { booking },
      });
    } catch (error) {
      next(error);
    }
  };

  getMyBookings = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const bookings = await this.bookingService.getUserBookings(req.user.id);
      res.status(200).json({
        success: true,
        data: { bookings },
      });
    } catch (error) {
      next(error);
    }
  };

  cancelBooking = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { id: bookingId } = res.locals.validatedParams as BookingIdParam;
      const booking = await this.bookingService.cancelBooking(
        bookingId,
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { booking },
      });
    } catch (error) {
      next(error);
    }
  };
}
