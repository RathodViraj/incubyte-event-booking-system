export interface AdminEventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: string;
  ticketPrice: string;
  availableSeats: string;
}

export interface AdminEventFormErrors {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  eventStart?: string;
  ticketPrice?: string;
  availableSeats?: string;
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

  const priceRaw = values.ticketPrice.trim();
  if (!priceRaw) {
    errors.ticketPrice = 'Ticket price is required';
  } else {
    const price = Number(priceRaw);
    if (!Number.isFinite(price)) {
      errors.ticketPrice = 'Ticket price must be a valid number';
    } else if (price < 0) {
      errors.ticketPrice = 'Ticket price cannot be negative';
    }
  }

  const seatsRaw = values.availableSeats.trim();
  if (!seatsRaw) {
    errors.availableSeats = 'Available seats is required';
  } else {
    const seats = Number(seatsRaw);
    if (!Number.isFinite(seats) || !Number.isInteger(seats)) {
      errors.availableSeats = 'Available seats must be a whole number';
    } else if (seats < 0) {
      errors.availableSeats = 'Available seats cannot be negative';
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
