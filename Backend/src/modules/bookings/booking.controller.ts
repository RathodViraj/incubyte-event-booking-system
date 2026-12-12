import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../../errors';
import { PrismaEventImageRepository } from '../events/eventImage.repository';
import { EventIdParam } from '../events/event.schema';
import { createImageStorageProvider } from '../storage/storage.factory';
import { ITicketSplitRepository } from '../tickets/ticketSplit.repository';
import { TicketSplitService } from '../tickets/ticketSplit.service';
import {
  BookingSharedTransferSummary,
  OwnedTicketItem,
  ReceivedTicketGroup,
} from '../tickets/ticketSplit.types';
import { PrismaBookingRepository } from './booking.repository';
import { BookingIdParam, BookTicketsInput } from './booking.schema';
import { BookingService } from './booking.service';
import { TicketService } from './ticket.service';
import { TicketQrService } from './ticketQr.service';

export class BookingController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly ticketService?: TicketService,
    private readonly ticketQrService: TicketQrService = new TicketQrService(),
    private readonly ticketSplitService?: TicketSplitService,
    private readonly ticketSplitRepository?: ITicketSplitRepository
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
      const bookingIds = rawBookings.map((b) => b.id);

      const [ownedTicketsMap, sharedTransfersMap, receivedTicketGroups] =
        await Promise.all([
          this.ticketSplitService
            ? this.ticketSplitService.getOwnedTicketsMapForBookings(
                req.user.id,
                bookingIds
              )
            : Promise.resolve(new Map<string, OwnedTicketItem[]>()),
          this.ticketSplitRepository
            ? this.ticketSplitRepository.findTransfersByBookingIds(bookingIds)
            : Promise.resolve(
                new Map<string, BookingSharedTransferSummary[]>()
              ),
          this.ticketSplitService
            ? this.ticketSplitService.getReceivedTicketGroups(req.user.id)
            : Promise.resolve([] as ReceivedTicketGroup[]),
        ]);

      const bookings = await Promise.all(
        rawBookings.map(async (booking) => {
          const ownedTickets = ownedTicketsMap.get(booking.id) ?? [];
          const sharedTransfers = sharedTransfersMap.get(booking.id) ?? [];
          const hasTicketRows =
            this.ticketSplitService !== undefined &&
            (ownedTickets.length > 0 || sharedTransfers.length > 0);
          const ownedTicketsCount = hasTicketRows
            ? ownedTickets.length
            : booking.tickets;
          const sharedTicketsCount = Math.max(
            0,
            booking.tickets - ownedTicketsCount
          );
          const isSplit = sharedTicketsCount > 0;
          const hasCheckedInTicket = ownedTickets.some(
            (t) => t.checkInStatus === 'checked_in'
          );

          if (
            booking.status !== 'confirmed' ||
            isSplit ||
            hasCheckedInTicket ||
            booking.checkInStatus === 'checked_in'
          ) {
            return {
              ...booking,
              ownedTicketsCount,
              sharedTicketsCount,
              isSplit,
              ownedTickets,
              sharedTransfers,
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
            ownedTicketsCount,
            sharedTicketsCount,
            isSplit,
            ownedTickets,
            sharedTransfers,
            qrPayload,
            qrCodeDataUrl,
          };
        })
      );

      res.status(200).json({
        success: true,
        data: { bookings, receivedTicketGroups },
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
