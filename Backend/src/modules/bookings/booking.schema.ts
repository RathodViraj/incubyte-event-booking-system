import { z } from 'zod';
import {
  MAX_TICKETS_PER_BOOKING,
  MIN_TICKETS_PER_BOOKING,
} from './booking.types';

export const bookTicketsSchema = z.object({
  tickets: z
    .number('Ticket count must be a number')
    .int('Ticket count must be a whole number')
    .min(
      MIN_TICKETS_PER_BOOKING,
      `Ticket count must be at least ${MIN_TICKETS_PER_BOOKING}`
    )
    .max(
      MAX_TICKETS_PER_BOOKING,
      `Ticket count cannot exceed ${MAX_TICKETS_PER_BOOKING}`
    ),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
