import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validateRequest } from '../../middleware/validateRequest';
import { TicketQrService } from '../bookings/ticketQr.service';
import { TicketSplitController } from './ticketSplit.controller';
import { PrismaTicketSplitRepository } from './ticketSplit.repository';
import {
  recipientSearchQuerySchema,
  ticketIdParamSchema,
} from './ticketSplit.schema';
import { TicketSplitService } from './ticketSplit.service';

export function createDefaultTicketSplitController(): TicketSplitController {
  const repository = new PrismaTicketSplitRepository();
  const qrService = new TicketQrService();
  const service = new TicketSplitService(repository, qrService);
  return new TicketSplitController(service);
}

export function createTicketsRouter(
  controller: TicketSplitController = createDefaultTicketSplitController()
): Router {
  const router = Router();

  router.use(authenticate, authorize('user'));

  router.get(
    '/recipients/search',
    validateRequest({ query: recipientSearchQuerySchema }),
    controller.searchRecipients
  );

  router.get('/recipients/recent', controller.getRecentRecipients);

  router.get('/transfers/sent', controller.getSentTransfers);
  router.get('/transfers/received', controller.getReceivedTransfers);
  router.get('/received', controller.getReceivedTicketGroups);

  router.get(
    '/:ticketId/pass',
    validateRequest({ params: ticketIdParamSchema }),
    controller.getIndividualTicketPass
  );

  return router;
}
