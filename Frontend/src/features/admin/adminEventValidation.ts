export const MIN_TICKET_CLASSES = 1;
export const MAX_TICKET_CLASSES = 10;
export const MAX_EVENT_DESCRIPTION_LENGTH = 500;

export interface AdminTicketClassFormValues {
  id?: string;
  name: string;
  price: string;
  availableSeats: string;
}

export interface AdminTicketClassFieldErrors {
  name?: string;
  price?: string;
  availableSeats?: string;
}

export interface AdminEventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description?: string;
  eventStart: string;
  googleMapsUrl: string;
  gstRate: string;
  ticketClasses: AdminTicketClassFormValues[];
}

export interface AdminEventFormErrors {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  description?: string;
  eventStart?: string;
  googleMapsUrl?: string;
  gstRate?: string;
  ticketClassesError?: string;
  ticketClasses?: Record<number, AdminTicketClassFieldErrors>;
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

export function validateAdminEventForm(
  values: AdminEventFormValues,
  nowMs: number = Date.now()
): AdminEventFormErrors {
  const errors: AdminEventFormErrors = {};

  const code = values.eventCode.trim();
  if (!code) {
    errors.eventCode = 'Event code is required';
  } else if (code.length > 50) {
    errors.eventCode = 'Event code must be at most 50 characters';
  }

  const name = values.name.trim();
  if (!name) {
    errors.name = 'Event name is required';
  } else if (name.length > 200) {
    errors.name = 'Event name must be at most 200 characters';
  }

  const venue = values.venue.trim();
  if (!venue) {
    errors.venue = 'Venue is required';
  } else if (venue.length > 255) {
    errors.venue = 'Venue must be at most 255 characters';
  }

  const category = values.category.trim();
  if (!category) {
    errors.category = 'Category is required';
  } else if (category.length > 100) {
    errors.category = 'Category must be at most 100 characters';
  }

  const description = (values.description ?? '').trim();
  if (description.length > MAX_EVENT_DESCRIPTION_LENGTH) {
    errors.description = `Description must be at most ${MAX_EVENT_DESCRIPTION_LENGTH} characters`;
  }

  const startRaw = values.eventStart.trim();
  if (!startRaw) {
    errors.eventStart = 'Event date and time is required';
  } else {
    const parsedDate = new Date(startRaw);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.eventStart = 'Please enter a valid date and time';
    } else if (parsedDate.getTime() <= nowMs) {
      errors.eventStart = 'Event date and time must be in the future';
    }
  }

  const mapUrl = values.googleMapsUrl.trim();
  if (mapUrl) {
    if (mapUrl.length > 1000) {
      errors.googleMapsUrl = 'Google Maps URL must be at most 1000 characters';
    } else if (!isValidGoogleMapsUrl(mapUrl)) {
      errors.googleMapsUrl = 'Please enter a valid Google Maps URL';
    }
  }

  const gstRaw = values.gstRate.trim();
  if (gstRaw) {
    const gst = Number(gstRaw);
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
      errors.gstRate = 'GST rate must be between 0 and 100';
    }
  }

  if (values.ticketClasses.length < MIN_TICKET_CLASSES) {
    errors.ticketClassesError = `At least ${MIN_TICKET_CLASSES} ticket class is required`;
  } else if (values.ticketClasses.length > MAX_TICKET_CLASSES) {
    errors.ticketClassesError = `At most ${MAX_TICKET_CLASSES} ticket classes are allowed`;
  } else {
    const classErrors: Record<number, AdminTicketClassFieldErrors> = {};
    const seenNames = new Set<string>();

    values.ticketClasses.forEach((tc, index) => {
      const itemErrors: AdminTicketClassFieldErrors = {};
      const className = tc.name.trim();
      if (!className) {
        itemErrors.name = 'Class name is required';
      } else if (className.length > 100) {
        itemErrors.name = 'Class name must be at most 100 characters';
      } else {
        const normalized = className.toLowerCase();
        if (seenNames.has(normalized)) {
          itemErrors.name = 'Class names must be unique per event';
        }
        seenNames.add(normalized);
      }

      const priceRaw = tc.price.trim();
      if (!priceRaw) {
        itemErrors.price = 'Price is required';
      } else {
        const price = Number(priceRaw);
        if (!Number.isFinite(price)) {
          itemErrors.price = 'Price must be a valid number';
        } else if (price < 0) {
          itemErrors.price = 'Price cannot be negative';
        }
      }

      const seatsRaw = tc.availableSeats.trim();
      if (!seatsRaw) {
        itemErrors.availableSeats = 'Seats are required';
      } else {
        const seats = Number(seatsRaw);
        if (!Number.isFinite(seats) || !Number.isInteger(seats)) {
          itemErrors.availableSeats = 'Seats must be a whole number';
        } else if (seats < 0) {
          itemErrors.availableSeats = 'Seats cannot be negative';
        }
      }

      if (Object.keys(itemErrors).length > 0) {
        classErrors[index] = itemErrors;
      }
    });

    if (Object.keys(classErrors).length > 0) {
      errors.ticketClasses = classErrors;
    }
  }

  return errors;
}

export function validateAddSeats(rawValue: string | number): string | null {
  const str = String(rawValue).trim();
  if (!str) {
    return 'Seats must be a positive whole number';
  }

  const parsed = Number(str);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return 'Seats must be a positive whole number';
  }

  if (parsed < 1) {
    return 'Seats must be at least 1';
  }

  return null;
}

export function toLocalDateTimeInputValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
