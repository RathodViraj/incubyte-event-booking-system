import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../../errors';
import { PrismaEventImageRepository } from '../events/eventImage.repository';
import { EventIdParam } from '../events/event.schema';
import { createImageStorageProvider } from '../storage/storage.factory';
import { PrismaBookingRepository } from './booking.repository';
import { BookingIdParam, BookTicketsInput } from './booking.schema';
import { BookingService } from './booking.service';
import { TicketService } from './ticket.service';
import { TicketQrService } from './ticketQr.service';

export class BookingController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly ticketService?: TicketService,
    private readonly ticketQrService: TicketQrService = new TicketQrService()
  ) {}

  private resolveTicketService(): TicketService {
    return (
      this.ticketService ??
      new TicketService(
        new PrismaBookingRepository(),
        new PrismaEventImageRepository(),
        createImageStorageProvider(),
        this.ticketQrService
      )
    );
  }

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

      const rawBookings = await this.bookingService.getUserBookings(
        req.user.id
      );
      const bookings = await Promise.all(
        rawBookings.map(async (booking) => {
          if (booking.status !== 'confirmed') {
            return {
              ...booking,
              qrPayload: null,
              qrCodeDataUrl: null,
            };
          }

          const { qrPayload, qrCodeDataUrl } =
            await this.ticketQrService.generateBookingQrBundle({
              bookingId: booking.id,
              eventId: booking.eventId,
              eventCode: booking.event.eventCode,
              ticketClassId: booking.ticketClassId,
              ticketClassName: booking.ticketClassName,
              tickets: booking.tickets,
              bookedAt: booking.bookedAt,
            });

          return {
            ...booking,
            qrPayload,
            qrCodeDataUrl,
          };
        })
      );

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

  getBookingTicket = async (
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
      const ticket = await this.resolveTicketService().getDownloadableTicket(
        bookingId,
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { ticket },
      });
    } catch (error) {
      next(error);
    }
  };
}
