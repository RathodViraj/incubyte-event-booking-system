import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../../errors';
import { BookingIdParam } from '../bookings/booking.schema';
import {
  RecipientSearchQuery,
  SplitTicketsBodyInput,
} from './ticketSplit.schema';
import { TicketSplitService } from './ticketSplit.service';

export class TicketSplitController {
  constructor(private readonly ticketSplitService: TicketSplitService) {}

  splitBookingTickets = async (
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
      const { ticketIds, recipientEmail } = req.body as SplitTicketsBodyInput;

      const result = await this.ticketSplitService.splitTickets(
        bookingId,
        req.user.id,
        req.user.email,
        ticketIds,
        recipientEmail
      );

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  searchRecipients = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { q, limit } = res.locals.validatedQuery as RecipientSearchQuery;
      const recipients = await this.ticketSplitService.searchRecipients(
        q,
        req.user.id,
        limit
      );

      res.status(200).json({
        success: true,
        data: { recipients },
      });
    } catch (error) {
      next(error);
    }
  };

  getRecentRecipients = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const recipients = await this.ticketSplitService.getRecentRecipients(
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { recipients },
      });
    } catch (error) {
      next(error);
    }
  };

  getSentTransfers = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const transfers = await this.ticketSplitService.getSentTransfers(
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { transfers },
      });
    } catch (error) {
      next(error);
    }
  };

  getReceivedTransfers = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const transfers = await this.ticketSplitService.getReceivedTransfers(
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { transfers },
      });
    } catch (error) {
      next(error);
    }
  };

  getReceivedTicketGroups = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const receivedTicketGroups =
        await this.ticketSplitService.getReceivedTicketGroups(req.user.id);

      res.status(200).json({
        success: true,
        data: { receivedTicketGroups },
      });
    } catch (error) {
      next(error);
    }
  };

  getIndividualTicketPass = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { ticketId } = res.locals.validatedParams as { ticketId: string };
      const pass = await this.ticketSplitService.getIndividualTicketPass(
        ticketId,
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { ticketPass: pass },
      });
    } catch (error) {
      next(error);
    }
  };
}
