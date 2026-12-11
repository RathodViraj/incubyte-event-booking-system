import { z } from 'zod';
import {
  DEFAULT_EVENTS_LIMIT,
  DEFAULT_EVENTS_PAGE,
  MAX_EVENTS_LIMIT,
} from './event.types';

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(?:Z|[+-]\d{2}:\d{2})?$/;

function isValidCalendarDate(
  year: number,
  month: number,
  day: number
): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function parseIsoDateTime(value: string): Date | null {
  const match = ISO_DATETIME_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  if (!isValidCalendarDate(year, month, day)) {
    return null;
  }
  if (
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseSearchDateBoundary(
  value: string,
  boundary: 'start' | 'end'
): Date | null {
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(value);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return null;
    }

    return boundary === 'start'
      ? new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
      : new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  }

  return parseIsoDateTime(value);
}

function requiredTextField(label: string, maxLength: number) {
  return z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .max(maxLength, `${label} must be at most ${maxLength} characters`);
}

const eventCodeField = requiredTextField('Event code', 50);
const nameField = requiredTextField('Event name', 200);
const venueField = requiredTextField('Venue', 255);
const categoryField = requiredTextField('Category', 100);

const eventStartField = z
  .string('Event date and time is required')
  .trim()
  .transform((value, ctx) => {
    const parsed = parseIsoDateTime(value);
    if (!parsed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Event date and time must be a valid ISO 8601 datetime',
      });
      return z.NEVER;
    }
    return parsed;
  });

const ticketPriceField = z
  .number('Ticket price must be a number')
  .finite('Ticket price must be a finite number')
  .min(0, 'Ticket price cannot be negative');

const availableSeatsField = z
  .number('Available seats must be a number')
  .int('Available seats must be a whole number')
  .min(0, 'Available seats cannot be negative');

function optionalSearchText(label: string, maxLength: number) {
  return z
    .string(`${label} must be a string`)
    .trim()
    .max(maxLength, `${label} must be at most ${maxLength} characters`)
    .transform((value) => (value.length > 0 ? value : undefined))
    .optional();
}

function optionalSearchPrice(label: string) {
  return z
    .string(`${label} must be a number`)
    .trim()
    .transform((value, ctx) => {
      if (value.length === 0) {
        return undefined;
      }
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} must be a non-negative number`,
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional();
}

function optionalSearchDate(label: string, boundary: 'start' | 'end') {
  return z
    .string(`${label} must be a valid date`)
    .trim()
    .transform((value, ctx) => {
      if (value.length === 0) {
        return undefined;
      }
      const parsed = parseSearchDateBoundary(value, boundary);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} must be a valid ISO date or datetime`,
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional();
}

export const eventIdParamSchema = z.object({
  id: z.string('Event ID is required').uuid('Invalid event ID'),
});

export const createEventSchema = z.object({
  eventCode: eventCodeField,
  name: nameField,
  venue: venueField,
  category: categoryField,
  eventStart: eventStartField,
  ticketPrice: ticketPriceField,
  availableSeats: availableSeatsField,
});

export const updateEventSchema = z
  .object({
    eventCode: eventCodeField.optional(),
    name: nameField.optional(),
    venue: venueField.optional(),
    category: categoryField.optional(),
    eventStart: eventStartField.optional(),
    ticketPrice: ticketPriceField.optional(),
    availableSeats: availableSeatsField.optional(),
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'At least one field must be provided for update'
  );

export const addSeatsSchema = z.object({
  seats: z
    .number('Seats must be a number')
    .int('Seats must be a whole number')
    .min(1, 'Seats must be at least 1'),
});

function optionalPaginationInt(
  label: string,
  defaultValue: number,
  minValue: number,
  maxValue?: number
) {
  return z
    .string(`${label} must be a whole number`)
    .trim()
    .transform((value, ctx) => {
      if (value.length === 0) {
        return defaultValue;
      }
      if (!/^\d+$/.test(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} must be a positive whole number`,
        });
        return z.NEVER;
      }
      const parsed = Number(value);
      if (
        !Number.isInteger(parsed) ||
        parsed < minValue ||
        (maxValue !== undefined && parsed > maxValue)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            maxValue !== undefined
              ? `${label} must be between ${minValue} and ${maxValue}`
              : `${label} must be at least ${minValue}`,
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional()
    .transform((value) => value ?? defaultValue);
}

const paginationQueryShape = {
  page: optionalPaginationInt('page', DEFAULT_EVENTS_PAGE, 1),
  limit: optionalPaginationInt(
    'limit',
    DEFAULT_EVENTS_LIMIT,
    1,
    MAX_EVENTS_LIMIT
  ),
};

export const listEventsQuerySchema = z.object(paginationQueryShape);

export const searchEventsQuerySchema = z
  .object({
    name: optionalSearchText('name', 200),
    venue: optionalSearchText('venue', 255),
    category: optionalSearchText('category', 100),
    startDate: optionalSearchDate('startDate', 'start'),
    endDate: optionalSearchDate('endDate', 'end'),
    minPrice: optionalSearchPrice('minPrice'),
    maxPrice: optionalSearchPrice('maxPrice'),
    ...paginationQueryShape,
  })
  .superRefine((data, ctx) => {
    if (
      data.startDate !== undefined &&
      data.endDate !== undefined &&
      data.startDate.getTime() > data.endDate.getTime()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be after endDate',
      });
    }

    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
  });

export type EventIdParam = z.infer<typeof eventIdParamSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
