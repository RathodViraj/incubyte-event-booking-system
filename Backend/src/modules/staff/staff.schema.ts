import { z } from 'zod';

const uuidField = z.string().uuid('Must be a valid UUID');

export const staffIdParamSchema = z.object({
  staffId: uuidField,
});

export const staffEventIdParamSchema = z.object({
  eventId: uuidField,
});

export const staffEventPairParamSchema = z.object({
  staffId: uuidField,
  eventId: uuidField,
});

export const createStaffSchema = z.object({
  name: z
    .string('Name is required')
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
  email: z
    .string('Email is required')
    .trim()
    .email('Invalid email format')
    .max(255, 'Email must be at most 255 characters')
    .transform((value) => value.toLowerCase()),
  password: z
    .string('Password is required')
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must be at most 128 characters')
    .refine(
      (value) => value.trim().length > 0,
      'Password cannot be whitespace only'
    ),
  eventIds: z.array(uuidField).max(100).optional(),
});

export const updateStaffSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name cannot be empty')
      .max(100, 'Name must be at most 100 characters')
      .optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password must be at most 128 characters')
      .refine(
        (value) => value.trim().length > 0,
        'Password cannot be whitespace only'
      )
      .optional(),
    eventIds: z.array(uuidField).max(100).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.password !== undefined ||
      data.eventIds !== undefined,
    {
      message:
        'At least one field (name, password, or eventIds) must be provided',
    }
  );

export const setStaffEventsSchema = z.object({
  eventIds: z.array(uuidField).max(100),
});

export const assignStaffEventSchema = z.object({
  eventId: uuidField,
});

export const qrTicketActionSchema = z.object({
  qrData: z
    .union([
      z.string().trim().min(1, 'QR code data is required').max(4096),
      z.record(z.string(), z.unknown()),
    ])
    .transform((val) => (typeof val === 'string' ? val : JSON.stringify(val))),
  eventId: uuidField.optional(),
});

export type CreateStaffSchemaInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffSchemaInput = z.infer<typeof updateStaffSchema>;
export type SetStaffEventsInput = z.infer<typeof setStaffEventsSchema>;
export type AssignStaffEventInput = z.infer<typeof assignStaffEventSchema>;
export type QrTicketActionInput = z.infer<typeof qrTicketActionSchema>;
