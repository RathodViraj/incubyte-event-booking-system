import { z } from 'zod';

const uuidField = z.string().uuid('Must be a valid UUID');

export const ticketIdParamSchema = z.object({
  ticketId: uuidField,
});

export const splitTicketsSchema = z.object({
  ticketIds: z
    .array(uuidField)
    .min(1, 'Select at least one ticket to share')
    .max(10, 'Cannot split more than 10 tickets at once'),
  recipientEmail: z
    .string('Recipient email is required')
    .trim()
    .email('Invalid recipient email format')
    .max(255, 'Email must be at most 255 characters')
    .transform((value) => value.toLowerCase()),
});

export const recipientSearchQuerySchema = z.object({
  q: z
    .string('Search query is required')
    .trim()
    .min(1, 'Search query must not be empty')
    .max(100, 'Search query is too long'),
  limit: z.coerce.number().int().min(1).max(15).default(8),
});

export type SplitTicketsBodyInput = z.infer<typeof splitTicketsSchema>;
export type RecipientSearchQuery = z.infer<typeof recipientSearchQuerySchema>;
