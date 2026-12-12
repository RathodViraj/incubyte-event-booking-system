import { z } from 'zod';
import {
  DEFAULT_EVENTS_LIMIT,
  DEFAULT_EVENTS_PAGE,
  MAX_DESCRIPTION_LENGTH,
  MAX_EVENTS_LIMIT,
  MAX_TICKET_CLASSES_PER_EVENT,
  MIN_TICKET_CLASSES_PER_EVENT,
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

export function isValidGoogleMapsUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl') {
    return parsed.pathname.length > 1;
  }
  if (host === 'goo.gl') {
    return parsed.pathname.startsWith('/maps');
  }
  if (/^maps\.google\.[a-z.]+$/.test(host)) {
    return true;
  }
  if (/^(www\.)?google\.[a-z.]+$/.test(host)) {
    return parsed.pathname.startsWith('/maps');
  }

  return false;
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

const gstRateField = z
  .number('GST rate must be a number')
  .finite('GST rate must be a finite number')
  .min(0, 'GST rate cannot be negative')
  .max(100, 'GST rate cannot exceed 100');

const optionalGoogleMapsUrlField = z
  .union([z.string('Google Maps URL must be a string'), z.null()])
  .optional()
  .transform((value, ctx) => {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (trimmed.length > 1000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Google Maps URL must be at most 1000 characters',
      });
      return z.NEVER;
    }
    if (!isValidGoogleMapsUrl(trimmed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Google Maps URL must be a valid Google Maps link',
      });
      return z.NEVER;
    }
    return trimmed;
  });

const optionalDescriptionField = z
  .union([z.string('Description must be a string'), z.null()])
  .optional()
  .transform((value, ctx) => {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`,
      });
      return z.NEVER;
    }
    return trimmed;
  });

const createTicketClassItemSchema = z.object({
  name: requiredTextField('Ticket class name', 100),
  price: ticketPriceField,
  availableSeats: availableSeatsField,
});

const updateTicketClassItemSchema = createTicketClassItemSchema.extend({
  id: z.string().uuid('Invalid ticket class ID').optional(),
});

function validateUniqueTicketClassNames(
  classes: Array<{ name: string }>,
  ctx: z.RefinementCtx
): void {
  const seen = new Set<string>();
  classes.forEach((item, index) => {
    const normalized = item.name.trim().toLowerCase();
    if (seen.has(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ticketClasses', index, 'name'],
        message: 'Ticket class names must be unique per event',
      });
    }
    seen.add(normalized);
  });
}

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

export const userIdParamSchema = z.object({
  userId: z.string('User ID is required').uuid('Invalid user ID'),
});

export const eventImageIdParamSchema = z.object({
  id: z.string('Event ID is required').uuid('Invalid event ID'),
  imageId: z.string('Image ID is required').uuid('Invalid image ID'),
});

export const createEventSchema = z
  .object({
    eventCode: eventCodeField,
    name: nameField,
    venue: venueField,
    category: categoryField,
    description: optionalDescriptionField,
    eventStart: eventStartField,
    googleMapsUrl: optionalGoogleMapsUrlField,
    gstRate: gstRateField.optional(),
    ticketPrice: ticketPriceField.optional(),
    availableSeats: availableSeatsField.optional(),
    ticketClasses: z
      .array(createTicketClassItemSchema)
      .min(
        MIN_TICKET_CLASSES_PER_EVENT,
        `At least ${MIN_TICKET_CLASSES_PER_EVENT} ticket class is required`
      )
      .max(
        MAX_TICKET_CLASSES_PER_EVENT,
        `At most ${MAX_TICKET_CLASSES_PER_EVENT} ticket classes are allowed`
      )
      .optional(),
  })
  .transform((data, ctx) => {
    if (data.ticketClasses !== undefined) {
      validateUniqueTicketClassNames(data.ticketClasses, ctx);
      const minPrice = Math.min(...data.ticketClasses.map((c) => c.price));
      const totalSeats = data.ticketClasses.reduce(
        (sum, c) => sum + c.availableSeats,
        0
      );
      return {
        eventCode: data.eventCode,
        name: data.name,
        venue: data.venue,
        category: data.category,
        description: data.description ?? null,
        eventStart: data.eventStart,
        googleMapsUrl: data.googleMapsUrl ?? null,
        gstRate: data.gstRate ?? 0,
        ticketPrice: minPrice,
        availableSeats: totalSeats,
        ticketClasses: data.ticketClasses,
      };
    }

    if (data.ticketPrice === undefined || data.availableSeats === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ticketClasses'],
        message:
          'Provide either ticketClasses (1 to 10) or ticketPrice and availableSeats',
      });
      return z.NEVER;
    }

    return {
      eventCode: data.eventCode,
      name: data.name,
      venue: data.venue,
      category: data.category,
      description: data.description ?? null,
      eventStart: data.eventStart,
      googleMapsUrl: data.googleMapsUrl ?? null,
      gstRate: data.gstRate ?? 0,
      ticketPrice: data.ticketPrice,
      availableSeats: data.availableSeats,
      ticketClasses: [
        {
          name: 'General',
          price: data.ticketPrice,
          availableSeats: data.availableSeats,
        },
      ],
    };
  });

export const updateEventSchema = z
  .object({
    eventCode: eventCodeField.optional(),
    name: nameField.optional(),
    venue: venueField.optional(),
    category: categoryField.optional(),
    description: optionalDescriptionField,
    eventStart: eventStartField.optional(),
    googleMapsUrl: optionalGoogleMapsUrlField,
    gstRate: gstRateField.optional(),
    ticketPrice: ticketPriceField.optional(),
    availableSeats: availableSeatsField.optional(),
    ticketClasses: z
      .array(updateTicketClassItemSchema)
      .min(
        MIN_TICKET_CLASSES_PER_EVENT,
        `At least ${MIN_TICKET_CLASSES_PER_EVENT} ticket class is required`
      )
      .max(
        MAX_TICKET_CLASSES_PER_EVENT,
        `At most ${MAX_TICKET_CLASSES_PER_EVENT} ticket classes are allowed`
      )
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.ticketClasses !== undefined) {
      validateUniqueTicketClassNames(data.ticketClasses, ctx);
    }
    if (!Object.values(data).some((value) => value !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one field must be provided for update',
      });
    }
  });

export const addSeatsSchema = z.object({
  seats: z
    .number('Seats must be a number')
    .int('Seats must be a whole number')
    .min(1, 'Seats must be at least 1'),
  ticketClassId: z.string().uuid('Invalid ticket class ID').optional(),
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
  sortBy: z.enum(['date', 'most_hyped']).default('date'),
  hypeInterval: z.enum(['24h', '3d', '7d']).optional(),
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
export type UserIdParam = z.infer<typeof userIdParamSchema>;
export type EventImageIdParam = z.infer<typeof eventImageIdParamSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
