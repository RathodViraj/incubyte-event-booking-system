import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireAdmin, requireStaff } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { BcryptPasswordHasher } from '../auth/password.hasher';
import { TicketQrService } from '../bookings/ticketQr.service';
import { PrismaUserRepository } from '../users/user.repository';
import { TicketCheckInService } from './checkIn.service';
import { StaffController } from './staff.controller';
import { PrismaStaffRepository } from './staff.repository';
import {
  assignStaffEventSchema,
  createStaffSchema,
  qrTicketActionSchema,
  setStaffEventsSchema,
  staffEventIdParamSchema,
  staffEventPairParamSchema,
  staffIdParamSchema,
  updateStaffSchema,
} from './staff.schema';
import { StaffService } from './staff.service';

export function createDefaultStaffController(): StaffController {
  const staffRepository = new PrismaStaffRepository();
  const userRepository = new PrismaUserRepository();
  const passwordHasher = new BcryptPasswordHasher();
  const ticketQrService = new TicketQrService();

  const staffService = new StaffService(
    staffRepository,
    userRepository,
    passwordHasher
  );
  const checkInService = new TicketCheckInService(
    staffRepository,
    ticketQrService
  );

  return new StaffController(staffService, checkInService);
}

export function createStaffRouter(
  controller: StaffController = createDefaultStaffController()
): Router {
  const router = Router();

  router.use(authenticate);

  // Event Staff operational routes (placed before /:staffId parameter routes)
  router.get('/events', requireStaff, controller.getAssignedEvents);

  router.get(
    '/events/:eventId',
    requireStaff,
    validateRequest({ params: staffEventIdParamSchema }),
    controller.getAssignedEventById
  );

  router.post(
    '/tickets/verify',
    requireStaff,
    validateRequest({ body: qrTicketActionSchema }),
    controller.verifyTicket
  );

  router.post(
    '/tickets/check-in',
    requireStaff,
    validateRequest({ body: qrTicketActionSchema }),
    controller.checkInTicket
  );

  // Admin Event Staff management routes
  router.post(
    '/',
    requireAdmin,
    validateRequest({ body: createStaffSchema }),
    controller.createStaff
  );

  router.get('/', requireAdmin, controller.listStaff);

  router.get(
    '/:staffId',
    requireAdmin,
    validateRequest({ params: staffIdParamSchema }),
    controller.getStaffById
  );

  router.patch(
    '/:staffId',
    requireAdmin,
    validateRequest({ params: staffIdParamSchema, body: updateStaffSchema }),
    controller.updateStaff
  );

  router.put(
    '/:staffId/events',
    requireAdmin,
    validateRequest({ params: staffIdParamSchema, body: setStaffEventsSchema }),
    controller.setStaffEvents
  );

  router.post(
    '/:staffId/events',
    requireAdmin,
    validateRequest({
      params: staffIdParamSchema,
      body: assignStaffEventSchema,
    }),
    controller.assignStaffEvent
  );

  router.delete(
    '/:staffId/events/:eventId',
    requireAdmin,
    validateRequest({ params: staffEventPairParamSchema }),
    controller.unassignStaffEvent
  );

  router.delete(
    '/:staffId',
    requireAdmin,
    validateRequest({ params: staffIdParamSchema }),
    controller.deleteStaff
  );

  return router;
}
