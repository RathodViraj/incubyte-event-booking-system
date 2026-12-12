import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../../errors';
import { TicketCheckInService } from './checkIn.service';
import {
  AssignStaffEventInput,
  CreateStaffSchemaInput,
  QrTicketActionInput,
  SetStaffEventsInput,
  UpdateStaffSchemaInput,
} from './staff.schema';
import { StaffService } from './staff.service';

export class StaffController {
  constructor(
    private readonly staffService: StaffService,
    private readonly checkInService: TicketCheckInService
  ) {}

  createStaff = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const staff = await this.staffService.createStaffAccount(
        req.body as CreateStaffSchemaInput,
        req.user.id
      );

      res.status(201).json({
        success: true,
        data: { staff },
      });
    } catch (error) {
      next(error);
    }
  };

  listStaff = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const staff = await this.staffService.listStaffAccounts();
      res.status(200).json({
        success: true,
        data: { staff },
      });
    } catch (error) {
      next(error);
    }
  };

  getStaffById = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { staffId } = res.locals.validatedParams as { staffId: string };
      const staff = await this.staffService.getStaffAccount(staffId);
      res.status(200).json({
        success: true,
        data: { staff },
      });
    } catch (error) {
      next(error);
    }
  };

  updateStaff = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { staffId } = res.locals.validatedParams as { staffId: string };
      const staff = await this.staffService.updateStaffAccount(
        staffId,
        req.body as UpdateStaffSchemaInput,
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { staff },
      });
    } catch (error) {
      next(error);
    }
  };

  setStaffEvents = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { staffId } = res.locals.validatedParams as { staffId: string };
      const { eventIds } = req.body as SetStaffEventsInput;
      const staff = await this.staffService.setStaffEvents(
        staffId,
        eventIds,
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { staff },
      });
    } catch (error) {
      next(error);
    }
  };

  assignStaffEvent = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { staffId } = res.locals.validatedParams as { staffId: string };
      const { eventId } = req.body as AssignStaffEventInput;
      const staff = await this.staffService.assignStaffToEvent(
        staffId,
        eventId,
        req.user.id
      );

      res.status(200).json({
        success: true,
        data: { staff },
      });
    } catch (error) {
      next(error);
    }
  };

  unassignStaffEvent = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { staffId, eventId } = res.locals.validatedParams as {
        staffId: string;
        eventId: string;
      };
      const staff = await this.staffService.unassignStaffFromEvent(
        staffId,
        eventId
      );

      res.status(200).json({
        success: true,
        data: { staff },
      });
    } catch (error) {
      next(error);
    }
  };

  deleteStaff = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { staffId } = res.locals.validatedParams as { staffId: string };
      const result = await this.staffService.deleteStaffAccount(staffId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getAssignedEvents = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const events = await this.staffService.getAssignedEvents(req.user.id);
      res.status(200).json({
        success: true,
        data: { events },
      });
    } catch (error) {
      next(error);
    }
  };

  getAssignedEventById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { eventId } = res.locals.validatedParams as { eventId: string };
      const event = await this.staffService.getAssignedEventById(
        req.user.id,
        eventId
      );
      res.status(200).json({
        success: true,
        data: { event },
      });
    } catch (error) {
      next(error);
    }
  };

  verifyTicket = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { qrData, eventId } = req.body as QrTicketActionInput;
      const verification = await this.checkInService.verifyTicket(
        qrData,
        req.user.id,
        eventId
      );

      res.status(200).json({
        success: true,
        data: verification,
      });
    } catch (error) {
      next(error);
    }
  };

  checkInTicket = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(ERRORS.UNAUTHORIZED);
        return;
      }

      const { qrData, eventId } = req.body as QrTicketActionInput;
      const result = await this.checkInService.checkInTicket(
        qrData,
        req.user.id,
        eventId
      );

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}
